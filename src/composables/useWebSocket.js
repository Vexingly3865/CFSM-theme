import { inject, onBeforeUnmount, provide, ref } from 'vue';
import { buildWsUrl } from '../utils/config.js';
import { getJwtToken } from '../utils/http.js';

const LIVE_MONITOR = Symbol('live-monitor');
const BASE_BACKOFF_MS = 2000;
const MAX_BACKOFF_MS = 30000;
const MAX_RETRIES = 5;
const STABLE_MS = 30000;
const VISIBLE_SETTLE_MS = 350;

// The shell owns the timer and pause decision. Routes own only their current
// subscription and refresh callbacks, including when Dashboard is kept alive.
export function provideLiveMonitor(getTimeoutMinutes) {
  const monitor = createLiveMonitor(getTimeoutMinutes);
  provide(LIVE_MONITOR, monitor);
  onBeforeUnmount(() => monitor.disconnect());
  return monitor;
}

export function useWebSocket(view) {
  const monitor = inject(LIVE_MONITOR);
  const disconnect = () => monitor.disconnect(view);
  onBeforeUnmount(disconnect);
  return { connect: specs => monitor.connect(view, specs), disconnect };
}

export function createLiveMonitor(getTimeoutMinutes) {
  const connectionState = ref('disconnected');
  const timeoutPrompt = ref(false);
  const timeoutMinutesValue = ref(0);
  const hasSubscription = ref(false);
  const sockets = new Map();
  let view = null;
  let currentSpecs = [];
  let paused = false;
  let hidden = false;
  let needsSync = false;
  let refreshController = null;
  let visibleTimer = null;
  let sessionTimer = null;
  let startedAt = null;
  let elapsedMs = 0;
  let flushTimer = null;
  let pendingByKey = new Map();

  function scheduleFlush() {
    if (flushTimer !== null) return;
    flushTimer = setTimeout(() => {
      flushTimer = null;
      flushPending();
    }, 1000);
  }

  function flushPending() {
    if (pendingByKey.size === 0) return;
    const batch = Array.from(pendingByKey.values());
    pendingByKey = new Map();
    view?.onBatchFlush(batch);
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

  function stopTimer() {
    clearTimeout(sessionTimer);
    sessionTimer = null;
    if (startedAt !== null) {
      elapsedMs += Math.max(0, Date.now() - startedAt);
      startedAt = null;
    }
  }

  function updateAggregateState() {
    if (hidden || paused) {
      connectionState.value = 'paused';
    } else if ([...sockets.values()].some(entry => entry.ws?.readyState === WebSocket.OPEN)) {
      connectionState.value = 'live';
    } else if (sockets.size || refreshController || visibleTimer !== null) {
      connectionState.value = 'connecting';
    } else {
      stopTimer();
      connectionState.value = 'disconnected';
    }
  }

  function openSocket(spec, retries = 0) {
    const key = spec.base.index;
    if (!view || hidden || paused || sockets.has(key)) return;

    const entry = { ws: null, retryTimer: null };
    sockets.set(key, entry);
    let openedAt = null;

    function retry() {
      if (sockets.get(key) !== entry) return;
      entry.ws = null;
      // An accept followed immediately by a close must not reset the cap.
      if (openedAt !== null && Date.now() - openedAt >= STABLE_MS) retries = 0;
      if (retries >= MAX_RETRIES) {
        sockets.delete(key);
      } else {
        const delay = Math.min(BASE_BACKOFF_MS * 2 ** retries, MAX_BACKOFF_MS);
        const jitter = Math.floor(Math.random() * 400);
        entry.retryTimer = setTimeout(() => {
          sockets.delete(key);
          openSocket(spec, retries + 1);
        }, delay + jitter);
      }
      updateAggregateState();
    }

    let ws;
    try {
      ws = new WebSocket(buildWsUrl(spec.base, spec.subscribeParam, getJwtToken()));
    } catch {
      retry();
      return;
    }
    entry.ws = ws;
    updateAggregateState();

    ws.onopen = () => {
      openedAt = Date.now();
      updateAggregateState();
      if (spec.scope === 'all') {
        ws.send(JSON.stringify({ type: 'subscribe', scope: 'all', ids: spec.ids }));
      }
    };
    ws.onmessage = event => {
      try {
        enqueueUpdates(key, JSON.parse(event.data));
      } catch {
        // Ignore non-JSON heartbeat frames.
      }
    };
    ws.onclose = retry;
  }

  function stopWork() {
    stopTimer();
    clearTimeout(visibleTimer);
    visibleTimer = null;
    refreshController?.abort();
    refreshController = null;
    clearTimeout(flushTimer);
    flushTimer = null;
    pendingByKey.clear();
    for (const { ws, retryTimer } of sockets.values()) {
      clearTimeout(retryTimer);
      if (!ws) continue;
      ws.onopen = ws.onmessage = ws.onclose = null;
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        ws.close(1000, 'client_pause');
      }
    }
    sockets.clear();
  }

  function pause(showPrompt = false) {
    paused = true;
    timeoutPrompt.value = showPrompt;
    stopWork();
    // Expiry consumes the full allowance. Only explicit consent starts a new one.
    if (showPrompt) elapsedMs = 0;
    updateAggregateState();
  }

  function setSpecs(specs) {
    currentSpecs = specs.filter(spec => spec?.ids?.length);
    hasSubscription.value = currentSpecs.length > 0;
  }

  async function start() {
    if (!view || hidden || paused || refreshController || sockets.size) return;
    const minutes = getTimeoutMinutes();
    timeoutMinutesValue.value = minutes;
    const remaining = minutes * 60000 - elapsedMs;
    if (minutes > 0 && remaining <= 0) {
      pause(true);
      return;
    }

    // Only visibility recovery needs a REST snapshot. A manual pause/resume
    // in the same visible tab reuses the data and the existing subscription.
    if (needsSync) {
      const controller = new AbortController();
      refreshController = controller;
      updateAggregateState();
      try {
        const refreshed = await view.onVisibilityResume(controller.signal);
        if (controller.signal.aborted) return;
        setSpecs(refreshed);
        needsSync = false;
      } catch {
        // The route exposes the error and its manual retry button.
        return;
      } finally {
        if (refreshController === controller) {
          refreshController = null;
          updateAggregateState();
        }
      }
    }
    if (!currentSpecs.length) return;
    startedAt = Date.now();
    if (minutes > 0) sessionTimer = setTimeout(() => pause(true), remaining);
    for (const spec of currentSpecs) openSocket(spec);
  }

  function onVisibilityChange() {
    const nowHidden = document.visibilityState === 'hidden';
    if (nowHidden === hidden) return;
    hidden = nowHidden;
    if (hidden) {
      needsSync = true;
      stopWork();
    } else if (!paused) {
      // Rapid tab switches collapse to one snapshot when the user returns.
      visibleTimer = setTimeout(() => {
        visibleTimer = null;
        start();
      }, VISIBLE_SETTLE_MS);
    }
    updateAggregateState();
  }

  function connect(nextView, specs) {
    disconnect();
    setSpecs(specs);
    if (!hasSubscription.value) return;
    view = nextView;
    hidden = document.visibilityState === 'hidden';
    needsSync = hidden;
    document.addEventListener('visibilitychange', onVisibilityChange);
    updateAggregateState();
    start();
  }

  function disconnect(owner) {
    // Cleanup from an old route must never close a newer subscription.
    if (owner && owner !== view) return;
    document.removeEventListener('visibilitychange', onVisibilityChange);
    stopWork();
    view = null;
    hidden = false;
    setSpecs([]);
    updateAggregateState();
  }

  function resume() {
    if (!paused && connectionState.value !== 'disconnected') return;
    paused = false;
    timeoutPrompt.value = false;
    start();
  }

  function toggle() {
    if (paused || connectionState.value === 'disconnected') resume();
    else pause();
  }

  return {
    connectionState, hasSubscription, timeoutPrompt, timeoutMinutesValue,
    connect, disconnect, toggle, resume, stayPaused: () => pause(),
  };
}
