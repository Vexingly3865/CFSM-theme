import { ref, onBeforeUnmount } from 'vue';
import { buildWsUrl } from '../utils/config.js';
import { getJwtToken } from '../utils/http.js';

const BASE_BACKOFF_MS = 1500;
const MAX_BACKOFF_MS = 30000;
const MAX_RETRIES = 8;

/**
 * WebSocket controller strictly obeying CF-Server-Monitor rules:
 * - Multi-apiBase aware: each backend WS subscribes ONLY to its own server IDs.
 * - Detail page uses subscribe=<id>; Dashboard uses subscribe=all.
 * - Exponential backoff with cap and max retries (no 1s infinite loop).
 * - document.visibilitychange stop-loss: closes WS on hide, calls onVisibilityResume (1 REST sync) then reconnects.
 * - frontend_ws_timeout_minutes: disconnects at limit and asks user; never silently reconnects if declined.
 * - Optional 1s throttled batchUpdate buffer (Dashboard max 1 render/sec).
 */
export function useWebSocket({
  throttleMs = 1000,
  onBatchFlush,
  onVisibilityResume,
  getTimeoutMinutes,
}) {
  const connectionState = ref('disconnected'); // 'disconnected' | 'connecting' | 'live' | 'paused'
  const wsTimedOut = ref(false);
  const timeoutPrompt = ref(false);
  const timeoutMinutesValue = ref(0);

  // Active subscriptions: Array<{ base, subscribeParam, scope, ids }>
  let currentSpecs = [];
  const sockets = new Map(); // base.index -> { ws, retries, retryTimer, intentionalClose }
  let sessionTimeoutTimer = null;
  let flushTimer = null;
  let pendingByKey = new Map(); // `${baseIndex}:${serverId}` -> { baseIndex, id, samples: [] }
  let active = false;
  let hiddenPaused = false;
  let visibilityHandler = null;

  function scheduleFlush() {
    if (throttleMs <= 0) {
      flushPending();
      return;
    }
    if (flushTimer !== null) return;
    flushTimer = window.setTimeout(() => {
      flushTimer = null;
      flushPending();
    }, throttleMs);
  }

  function flushPending() {
    if (pendingByKey.size === 0) return;
    const batch = Array.from(pendingByKey.values());
    pendingByKey = new Map();
    if (typeof onBatchFlush === 'function') {
      onBatchFlush(batch);
    }
  }

  function enqueueUpdates(baseIndex, rawMsg) {
    if (!rawMsg || typeof rawMsg !== 'object') return;

    // Standard CF-Server-Monitor batchUpdate: { type: 'batchUpdate', updates: [{ id, samples: [...] }] }
    if (rawMsg.type === 'batchUpdate' || Array.isArray(rawMsg.updates)) {
      const updates = Array.isArray(rawMsg.updates) ? rawMsg.updates : [];
      for (const item of updates) {
        if (!item) continue;
        const id = item.serverId ?? item.id ?? item.server_id;
        if (id === undefined || id === null) continue;
        const samples = Array.isArray(item.samples)
          ? item.samples
          : item.data || item.payload || item.metrics
            ? [item]
            : [];
        if (samples.length === 0) continue;

        const key = `${baseIndex}:${id}`;
        const bucket = pendingByKey.get(key) || { baseIndex, id, samples: [] };
        bucket.samples.push(...samples);
        pendingByKey.set(key, bucket);
      }
      if (pendingByKey.size > 0) {
        scheduleFlush();
      }
      return;
    }

    // Fallback single update packet if backend emits direct sample
    if (rawMsg.id !== undefined && (rawMsg.data || rawMsg.payload || rawMsg.metrics)) {
      const key = `${baseIndex}:${rawMsg.id}`;
      const bucket = pendingByKey.get(key) || { baseIndex, id: rawMsg.id, samples: [] };
      bucket.samples.push(rawMsg);
      pendingByKey.set(key, bucket);
      scheduleFlush();
    }
  }

  function clearSessionTimer() {
    if (sessionTimeoutTimer !== null) {
      window.clearTimeout(sessionTimeoutTimer);
      sessionTimeoutTimer = null;
    }
  }

  function armSessionTimer() {
    clearSessionTimer();
    const mins = typeof getTimeoutMinutes === 'function' ? Number(getTimeoutMinutes()) : 0;
    timeoutMinutesValue.value = mins > 0 ? mins : 0;
    if (!mins || mins <= 0) return;

    sessionTimeoutTimer = window.setTimeout(() => {
      sessionTimeoutTimer = null;
      wsTimedOut.value = true;
      timeoutPrompt.value = true;
      closeAllSockets(true);
      connectionState.value = 'paused';
    }, mins * 60 * 1000);
  }

  function updateAggregateState() {
    if (wsTimedOut.value || hiddenPaused) {
      connectionState.value = 'paused';
      return;
    }
    if (!active || sockets.size === 0) {
      connectionState.value = 'disconnected';
      return;
    }
    let anyOpen = false;
    let anyConnecting = false;
    for (const entry of sockets.values()) {
      if (entry.ws?.readyState === WebSocket.OPEN) anyOpen = true;
      else if (entry.ws?.readyState === WebSocket.CONNECTING || entry.retryTimer !== null) anyConnecting = true;
    }
    if (anyOpen) connectionState.value = 'live';
    else if (anyConnecting) connectionState.value = 'connecting';
    else connectionState.value = 'disconnected';
  }

  function openSocketForSpec(spec) {
    if (!active || hiddenPaused || wsTimedOut.value) return;

    const existing = sockets.get(spec.base.index);
    const retries = existing ? existing.retries : 0;
    if (existing?.retryTimer) {
      window.clearTimeout(existing.retryTimer);
    }

    const jwt = getJwtToken();
    const url = buildWsUrl(spec.base, spec.subscribeParam, jwt);
    let ws;
    try {
      ws = new WebSocket(url);
    } catch {
      scheduleReconnect(spec, retries);
      return;
    }

    const entry = {
      ws,
      retries,
      retryTimer: null,
      intentionalClose: false,
    };
    sockets.set(spec.base.index, entry);
    updateAggregateState();

    ws.onopen = () => {
      entry.retries = 0;
      updateAggregateState();
      // Send subscribe handshake with ONLY this backend's IDs
      if (spec.scope !== 'all') return;
      const payload = { type: 'subscribe', scope: 'all', ids: spec.ids };
      try {
        ws.send(JSON.stringify(payload));
      } catch {
        // ignore send errors on immediate close
      }
    };

    ws.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data);
        enqueueUpdates(spec.base.index, parsed);
      } catch {
        // ignore non-JSON heartbeat/pong frames
      }
    };

    ws.onerror = () => {
      // onclose handles backoff reconnect cleanly
    };

    ws.onclose = () => {
      if (entry.intentionalClose || !active || hiddenPaused || wsTimedOut.value) {
        updateAggregateState();
        return;
      }
      scheduleReconnect(spec, entry.retries);
    };
  }

  function scheduleReconnect(spec, currentRetries) {
    if (!active || hiddenPaused || wsTimedOut.value) return;
    if (currentRetries >= MAX_RETRIES) {
      updateAggregateState();
      return;
    }
    const nextRetries = currentRetries + 1;
    const expDelay = Math.min(BASE_BACKOFF_MS * Math.pow(2, currentRetries), MAX_BACKOFF_MS);
    const jitter = Math.floor(Math.random() * 400);
    const entry = sockets.get(spec.base.index) || { ws: null, retries: nextRetries, retryTimer: null, intentionalClose: false };
    entry.retries = nextRetries;
    entry.retryTimer = window.setTimeout(() => {
      entry.retryTimer = null;
      openSocketForSpec(spec);
    }, expDelay + jitter);
    sockets.set(spec.base.index, entry);
    updateAggregateState();
  }

  function closeAllSockets(keepPending = false) {
    if (flushTimer !== null) {
      window.clearTimeout(flushTimer);
      flushTimer = null;
    }
    if (!keepPending) {
      pendingByKey = new Map();
    } else {
      flushPending();
    }
    for (const entry of sockets.values()) {
      entry.intentionalClose = true;
      if (entry.retryTimer !== null) {
        window.clearTimeout(entry.retryTimer);
        entry.retryTimer = null;
      }
      if (entry.ws && (entry.ws.readyState === WebSocket.OPEN || entry.ws.readyState === WebSocket.CONNECTING)) {
        try {
          entry.ws.close(1000, 'client_pause');
        } catch {
          // ignore
        }
      }
    }
    sockets.clear();
  }

  function attachVisibilityListener() {
    if (visibilityHandler || typeof document === 'undefined') return;
    visibilityHandler = async () => {
      if (!active) return;
      if (document.visibilityState === 'hidden') {
        hiddenPaused = true;
        clearSessionTimer();
        closeAllSockets(true);
        connectionState.value = 'paused';
      } else if (document.visibilityState === 'visible') {
        hiddenPaused = false;
        // If paused due to frontend_ws_timeout_minutes, never silently reconnect
        if (wsTimedOut.value) {
          connectionState.value = 'paused';
          return;
        }
        // Per AGENTS.md III.6: perform 1 REST sync matching current page, then reconnect WS
        if (typeof onVisibilityResume === 'function') {
          try {
            const refreshedSpecs = await onVisibilityResume();
            if (Array.isArray(refreshedSpecs)) {
              currentSpecs = refreshedSpecs;
            }
          } catch {
            // REST error is surfaced by view; still respect active state
            return;
          }
        }
        if (active && !hiddenPaused && !wsTimedOut.value) {
          armSessionTimer();
          for (const spec of currentSpecs) {
            openSocketForSpec(spec);
          }
        }
      }
    };
    document.addEventListener('visibilitychange', visibilityHandler);
  }

  function detachVisibilityListener() {
    if (visibilityHandler && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', visibilityHandler);
      visibilityHandler = null;
    }
  }

  function connect(specs) {
    disconnect();
    currentSpecs = Array.isArray(specs) ? specs.filter((s) => s && s.ids && s.ids.length > 0) : [];
    if (currentSpecs.length === 0) return;

    active = true;
    wsTimedOut.value = false;
    hiddenPaused = typeof document !== 'undefined' && document.visibilityState === 'hidden';
    attachVisibilityListener();

    if (hiddenPaused) {
      connectionState.value = 'paused';
      return;
    }

    armSessionTimer();
    for (const spec of currentSpecs) {
      openSocketForSpec(spec);
    }
  }

  function disconnect() {
    active = false;
    hiddenPaused = false;
    clearSessionTimer();
    closeAllSockets(false);
    detachVisibilityListener();
    connectionState.value = 'disconnected';
  }

  async function resumeAfterTimeout() {
    timeoutPrompt.value = false;
    wsTimedOut.value = false;
    if (!active || hiddenPaused) return;
    if (typeof onVisibilityResume === 'function') {
      try {
        const refreshedSpecs = await onVisibilityResume();
        if (Array.isArray(refreshedSpecs)) {
          currentSpecs = refreshedSpecs;
        }
      } catch {
        return;
      }
    }
    if (!active || hiddenPaused || wsTimedOut.value) return;
    armSessionTimer();
    for (const spec of currentSpecs) {
      openSocketForSpec(spec);
    }
  }

  function stayPausedAfterTimeout() {
    timeoutPrompt.value = false;
    wsTimedOut.value = true;
    clearSessionTimer();
    closeAllSockets(true);
    connectionState.value = 'paused';
  }

  onBeforeUnmount(() => {
    disconnect();
  });

  return {
    connectionState,
    wsTimedOut,
    timeoutPrompt,
    timeoutMinutesValue,
    connect,
    disconnect,
    resumeAfterTimeout,
    stayPausedAfterTimeout,
  };
}
