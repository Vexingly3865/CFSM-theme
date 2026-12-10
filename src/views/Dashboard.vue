<template>
  <main class="p5-main">
    <!-- Top Stats HUD (uses /api/servers stats directly) -->
    <section class="p5-hud-strip" aria-label="Cluster Summary">
      <div class="p5-hud-card is-total">
        <span class="p5-hud-label">{{ t('totalNodes') }}</span>
        <span class="p5-hud-value tabular-nums">{{ stats.total }}</span>
      </div>
      <div class="p5-hud-card is-online">
        <span class="p5-hud-label">{{ t('onlineNodes') }}</span>
        <span class="p5-hud-value tabular-nums">{{ stats.online }}</span>
      </div>
      <div class="p5-hud-card is-offline">
        <span class="p5-hud-label">{{ t('offlineNodes') }}</span>
        <span class="p5-hud-value tabular-nums">{{ stats.offline }}</span>
      </div>
    </section>

    <!-- Filter & Search Bar -->
    <section class="p5-toolbar">
      <div class="p5-group-tabs" role="tablist">
        <button
          type="button"
          class="p5-tab-btn"
          :class="{ 'is-active': selectedGroup === '__ALL__' }"
          @click="selectedGroup = '__ALL__'"
        >
          {{ t('allGroups') }}
          <span class="p5-tab-count tabular-nums">{{ visibleServerViews.length }}</span>
        </button>
        <button
          v-for="grp in availableGroups"
          :key="grp.key"
          type="button"
          class="p5-tab-btn"
          :class="{ 'is-active': selectedGroup === grp.key }"
          @click="selectedGroup = grp.key"
        >
          {{ grp.label }}
          <span class="p5-tab-count tabular-nums">{{ grp.count }}</span>
        </button>
      </div>

      <div class="p5-toolbar-right">
        <div class="p5-search-wrap">
          <input
            v-model="searchQuery"
            type="search"
            class="p5-search-input"
            :placeholder="t('searchPlaceholder')"
          />
        </div>
        <div class="p5-layout-switch" role="group" aria-label="Layout Switch">
          <button
            type="button"
            class="p5-layout-btn"
            :class="{ 'is-active': themeOptions.layoutMode === 'grid' }"
            :title="t('drawer.layoutGrid')"
            @click="updateLocalThemeOptions({ layoutMode: 'grid' })"
          >
            ▦
          </button>
          <button
            type="button"
            class="p5-layout-btn"
            :class="{ 'is-active': themeOptions.layoutMode === 'compact' }"
            :title="t('drawer.layoutCompact')"
            @click="updateLocalThemeOptions({ layoutMode: 'compact' })"
          >
            ☰
          </button>
        </div>
      </div>
    </section>

    <!-- Error Exposure Banner (never silent redirect) -->
    <section v-if="loadError" class="p5-error-banner" role="alert">
      <div class="p5-error-head">
        <span class="p5-error-code">ERR {{ loadError.status || 'NET' }}</span>
        <strong>{{ t('loadError') }}</strong>
      </div>
      <p class="p5-error-msg">{{ loadError.message }}</p>
      <p v-if="!loadError.status" class="p5-error-hint">{{ t('corsHint') }}</p>
      <button type="button" class="p5-btn p5-btn-primary" @click="initDashboard">
        {{ t('retry') }}
      </button>
    </section>

    <!-- Loading Skeleton -->
    <section v-else-if="loading && serverViews.length === 0" class="p5-loading-box">
      <div class="p5-loading-star" aria-hidden="true">★</div>
      <div class="p5-loading-text">{{ t('loading') }}</div>
    </section>

    <!-- Empty State -->
    <section v-else-if="filteredServerViews.length === 0" class="p5-empty-box">
      <p>{{ visibleServerViews.length === 0 ? t('noServers') : t('noMatchingServers') }}</p>
    </section>

    <!-- Server Cards Grid / Compact List -->
    <section
      v-else
      class="p5-server-grid"
      :class="themeOptions.layoutMode === 'compact' ? 'is-compact' : 'is-grid'"
    >
      <ServerCard
        v-for="view in filteredServerViews"
        :key="view.uid"
        :view="view"
        :sys-config="sysConfig"
        :layout-mode="themeOptions.layoutMode"
        :show-sparklines="themeOptions.showSparklines"
        :show-gpu-badges="themeOptions.showGpuBadges"
      />
    </section>

    <!-- WebSocket Timeout Calling Card Modal -->
    <WsTimeoutModal
      :visible="wsTimedOut"
      :minutes="timeoutMinutesValue"
      @continue="resumeAfterTimeout"
      @stay-paused="stayPausedAfterTimeout"
    />
  </main>
</template>

<script setup>
import { ref, reactive, shallowRef, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import ServerCard from '../components/ServerCard.vue';
import WsTimeoutModal from '../components/WsTimeoutModal.vue';
import { getServers } from '../utils/api.js';
import { getApiBases } from '../utils/config.js';
import { isServerOnline } from '../utils/format.js';
import { useConfig } from '../composables/useConfig.js';
import { useTheme } from '../composables/useTheme.js';
import { useI18n } from '../composables/useI18n.js';
import {
  mergeIncrementalSample,
  normalizeServerRecord,
  useServerCardData,
} from '../composables/useServerCardData.js';
import { useWebSocket } from '../composables/useWebSocket.js';

const emit = defineEmits(['ws-state']);

const { sysConfig } = useConfig();
const { themeOptions, updateLocalThemeOptions } = useTheme();
const { t } = useI18n();
const { getView } = useServerCardData();

const loading = ref(true);
const loadError = ref(null);
const selectedGroup = ref('__ALL__');
const searchQuery = ref('');

// Authoritative stats from /api/servers
const stats = reactive({
  total: 0,
  online: 0,
  offline: 0,
});

// Plain storage + shallowRef view array for minimal re-renders (max 1/sec via WS throttle)
let serverMap = new Map(); // uid -> raw normalized server object
let serverOrder = []; // ordered uid list
const serverViews = shallowRef([]);

let activeAbortController = null;

function rebuildViews() {
  const now = Date.now();
  const next = [];
  for (const uid of serverOrder) {
    const srv = serverMap.get(uid);
    if (srv) {
      next.push(getView(srv, now));
    }
  }
  serverViews.value = next;
}

function applyStatsFromApi(results) {
  let total = 0;
  let online = 0;
  let offline = 0;
  let hasApiStats = false;

  for (const res of results) {
    if (res?.stats && typeof res.stats === 'object') {
      hasApiStats = true;
      total += Number(res.stats.total) || 0;
      online += Number(res.stats.online) || 0;
      offline += Number(res.stats.offline) || 0;
    }
  }

  if (hasApiStats) {
    stats.total = total;
    stats.online = online;
    stats.offline = offline;
  } else {
    // Fallback only if backend response omitted stats object
    const now = Date.now();
    let visTotal = 0;
    let visOnline = 0;
    for (const srv of serverMap.values()) {
      if (srv.is_hidden === '1' || srv.is_hidden === true) continue;
      visTotal += 1;
      if (isServerOnline(srv.last_updated_ms, now)) visOnline += 1;
    }
    stats.total = visTotal;
    stats.online = visOnline;
    stats.offline = Math.max(0, visTotal - visOnline);
  }
}

/**
 * Fetches GET /api/servers ONCE per apiBase and returns WS subscribe specs (each base only gets its own IDs).
 */
async function fetchAllServersOnce() {
  if (activeAbortController) {
    activeAbortController.abort();
  }
  activeAbortController = new AbortController();

  const bases = getApiBases();
  const responses = await Promise.all(
    bases.map(async (base) => {
      const data = await getServers(base, { signal: activeAbortController.signal });
      return { base, data };
    })
  );

  const nextMap = new Map();
  const nextOrder = [];
  const wsSpecs = [];
  const rawResults = [];

  for (const { base, data } of responses) {
    rawResults.push(data);
    const list = Array.isArray(data?.servers)
      ? data.servers
      : Array.isArray(data)
        ? data
        : [];
    const baseIds = [];
    for (const raw of list) {
      const normalized = normalizeServerRecord(raw, base.index);
      if (!normalized) continue;
      nextMap.set(normalized._uid, normalized);
      nextOrder.push(normalized._uid);
      baseIds.push(normalized.id);
    }
    if (baseIds.length > 0) {
      wsSpecs.push({
        base,
        subscribeParam: 'all',
        scope: 'all',
        ids: baseIds,
      });
    }
  }

  serverMap = nextMap;
  serverOrder = nextOrder;
  applyStatsFromApi(rawResults);
  rebuildViews();

  return wsSpecs;
}

/**
 * Receives throttled WS batchUpdate (at most once per 1000ms).
 * Incrementally merges all samples in arrival order so report-level fields are preserved.
 */
function handleWsBatchFlush(batch) {
  if (!Array.isArray(batch) || batch.length === 0) return;

  const now = Date.now();
  let changed = false;
  let onlineDelta = 0;

  for (const item of batch) {
    const uid = `${item.baseIndex}:${item.id}`;
    const existing = serverMap.get(uid);
    if (!existing) continue;

    const wasOnline = isServerOnline(existing.last_updated_ms, now);
    let updated = existing;
    for (const sample of item.samples) {
      updated = mergeIncrementalSample(updated, sample);
    }
    const nowOnline = isServerOnline(updated.last_updated_ms, now);
    if (!existing.is_hidden || existing.is_hidden === '0') {
      if (!wasOnline && nowOnline) onlineDelta += 1;
      else if (wasOnline && !nowOnline) onlineDelta -= 1;
    }

    serverMap.set(uid, updated);
    changed = true;
  }

  if (onlineDelta !== 0) {
    stats.online = Math.max(0, Math.min(stats.total, stats.online + onlineDelta));
    stats.offline = Math.max(0, stats.total - stats.online);
  }

  if (changed) {
    rebuildViews();
  }
}

const {
  connectionState,
  wsTimedOut,
  timeoutMinutesValue,
  connect: connectWs,
  disconnect: disconnectWs,
  resumeAfterTimeout,
  stayPausedAfterTimeout,
} = useWebSocket({
  throttleMs: 1000, // Strict max 1 render/sec on Dashboard
  onBatchFlush: handleWsBatchFlush,
  onVisibilityResume: async () => {
    // Visibility restored: single REST sync then reconnect WS
    try {
      loadError.value = null;
      return await fetchAllServersOnce();
    } catch (err) {
      if (err?.name !== 'AbortError') {
        loadError.value = err;
      }
      throw err;
    }
  },
  getTimeoutMinutes: () => sysConfig.frontend_ws_timeout_minutes,
});

watch(
  connectionState,
  (val) => {
    emit('ws-state', val);
  },
  { immediate: true }
);

const visibleServerViews = computed(() =>
  serverViews.value.filter((v) => !v.isHidden)
);

const availableGroups = computed(() => {
  const counts = new Map();
  let hasUngrouped = false;
  let ungroupedCount = 0;

  for (const v of visibleServerViews.value) {
    if (v.group) {
      counts.set(v.group, (counts.get(v.group) || 0) + 1);
    } else {
      hasUngrouped = true;
      ungroupedCount += 1;
    }
  }

  const groups = Array.from(counts.entries()).map(([key, count]) => ({
    key,
    label: key,
    count,
  }));

  if (hasUngrouped && groups.length > 0) {
    groups.push({
      key: '__UNGROUPED__',
      label: t('ungrouped'),
      count: ungroupedCount,
    });
  }

  return groups;
});

const filteredServerViews = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return visibleServerViews.value.filter((v) => {
    if (selectedGroup.value === '__UNGROUPED__' && v.group) return false;
    if (
      selectedGroup.value !== '__ALL__' &&
      selectedGroup.value !== '__UNGROUPED__' &&
      v.group !== selectedGroup.value
    ) {
      return false;
    }
    if (!q) return true;
    const hay = `${v.name} ${v.region} ${v.group} ${v.osName} ${v.cpuModel}`.toLowerCase();
    return hay.includes(q);
  });
});

async function initDashboard() {
  loading.value = true;
  loadError.value = null;
  disconnectWs();

  try {
    const wsSpecs = await fetchAllServersOnce();
    if (wsSpecs.length > 0) {
      connectWs(wsSpecs);
    }
  } catch (err) {
    if (err?.name !== 'AbortError') {
      loadError.value = err;
    }
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  initDashboard();
});

onBeforeUnmount(() => {
  if (activeAbortController) {
    activeAbortController.abort();
  }
  disconnectWs();
  emit('ws-state', 'disconnected');
});
</script>
