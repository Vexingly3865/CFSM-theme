<template>
  <main class="p5-main p5-dashboard">
    <P5HeroBanner :stats="stats"
      :selected="selectedStatus" :loading="loading || !!loadError" @filter="selectedStatus = $event" />
    <div class="p5-wrap">
      <section class="p5-toolbar">
        <nav class="p5-group-tabs" :aria-label="t('groups')">
          <button v-for="grp in groupTabs" :key="grp.key" type="button" class="p5-tab-btn"
            :aria-pressed="selectedGroup === grp.key" @click="selectedGroup = grp.key">
            <span>{{ grp.label }}</span><small>{{ grp.count }}</small>
          </button>
        </nav>
        <div class="p5-toolbar-right">
          <label class="p5-search-wrap">
            <Search :size="17" />
            <input ref="searchInput" v-model="searchQuery" type="search" :aria-label="t('searchPlaceholder')"
              :placeholder="t('searchPlaceholder')" @keydown.esc="searchQuery = ''" />
            <kbd v-if="!searchQuery">/</kbd>
          </label>
          <div class="p5-layout-switch" role="group" :aria-label="t('drawer.layoutMode')">
            <button type="button" :aria-pressed="themeOptions.layoutMode === 'grid'" :title="t('drawer.layoutGrid')"
              @click="setLayoutMode('grid')"><LayoutGrid /></button>
            <button type="button" :aria-pressed="themeOptions.layoutMode === 'compact'" :title="t('drawer.layoutCompact')"
              @click="setLayoutMode('compact')"><List /></button>
          </div>
        </div>
      </section>
      <button v-if="selectedStatus !== 'total'" class="p5-filter" type="button" @click="selectedStatus = 'total'">
        {{ t(selectedStatus === 'online' ? 'onlineNodes' : 'offlineNodes') }} · {{ filteredServerViews.length }} <X :size="14" />
      </button>

      <section v-if="loadError" class="p5-error-banner" role="alert">
        <div class="p5-error-head">
          <span class="p5-error-code">ERR {{ loadError.status || 'NET' }}</span>
          <strong>{{ t('loadError') }}</strong>
        </div>
        <p>{{ loadError.message }}</p>
        <p v-if="!loadError.status">{{ t('corsHint') }}</p>
        <button type="button" class="p5-btn p5-btn-primary" @click="initDashboard">{{ t('retry') }}</button>
      </section>
      <P5LoadingState v-else-if="loading && serverViews.length === 0" />
      <section v-else-if="filteredServerViews.length === 0" class="p5-empty-box">
        <p>{{ visibleServerViews.length === 0 ? t('noServers') : t('noMatchingServers') }}</p>
        <button v-if="visibleServerViews.length" class="p5-btn p5-btn-primary" type="button" @click="clearFilters">{{ t('clearFilters') }}</button>
      </section>
      <section v-else class="p5-server-grid" :class="'is-' + themeOptions.layoutMode">
        <ServerCard v-for="view in filteredServerViews" :key="view.uid" :view="view" :sys-config="sysConfig"
          :character="serverCharacters.get(view.uid)"
          :layout-mode="themeOptions.layoutMode" :show-sparklines="themeOptions.showSparklines"
          :show-gpu-badges="themeOptions.showGpuBadges" :show-character-art="themeOptions.showCharacterArt" />
      </section>
    </div>
    <WsTimeoutModal
      :visible="timeoutPrompt"
      :minutes="timeoutMinutesValue"
      @continue="resumeAfterTimeout"
      @stay-paused="stayPausedAfterTimeout"
    />
  </main>
</template>

<script setup>
import { ref, reactive, shallowRef, computed, watch, onActivated, onDeactivated, onBeforeUnmount } from 'vue';
import { LayoutGrid, List, Search, X } from '@lucide/vue';
import ServerCard from '../components/ServerCard.vue';
import P5HeroBanner from '../components/P5HeroBanner.vue';
import P5LoadingState from '../components/P5LoadingState.vue';
import WsTimeoutModal from '../components/WsTimeoutModal.vue';
import { getServers } from '../utils/api.js';
import { getApiBases } from '../utils/config.js';
import { assignServerCharacters } from '../utils/serverCharacters.js';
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
const { themeOptions, setLayoutMode } = useTheme();
const { t } = useI18n();
const { getView } = useServerCardData();

const loading = ref(true);
const loadError = ref(null);
const selectedGroup = ref('__ALL__');
const searchQuery = ref('');
const selectedStatus = ref('total');
const searchInput = ref(null);

function clearFilters() {
  selectedGroup.value = '__ALL__';
  selectedStatus.value = 'total';
  searchQuery.value = '';
}

function focusSearch(event) {
  if (event.key !== '/' || event.altKey || event.ctrlKey || event.metaKey ||
      event.target?.matches?.('input,textarea,[contenteditable]') || document.querySelector('dialog[open], [role="dialog"]')) return;
  event.preventDefault();
  searchInput.value?.focus();
}

// Authoritative stats from /api/servers
const stats = reactive({
  total: 0,
  online: 0,
  offline: 0,
});

// Plain storage + shallowRef view array for minimal re-renders (max 1/sec via WS throttle)
let serverMap = new Map(); // uid -> raw normalized server object
const serverViews = shallowRef([]);
const serverCharacters = shallowRef(new Map());

let activeAbortController = null;
let active = false;
let initialized = false;
let subscriptions = [];

// Apply only visible status changes to the API totals. A silent node may expire
// while other nodes report, or while the dashboard is kept alive in the background.
function refreshViews(changed = new Set()) {
  const now = Date.now();
  let onlineDelta = 0;
  let visibilityChanged = false;
  serverViews.value = serverViews.value.map(view => {
    if (!changed.has(view.uid) && view.online === isServerOnline(view.lastUpdatedMs, now)) return view;
    const next = getView(serverMap.get(view.uid), now);
    if (next.isHidden !== view.isHidden) visibilityChanged = true;
    if (!next.isHidden && next.online !== view.online) onlineDelta += next.online ? 1 : -1;
    return next;
  });
  if (visibilityChanged) serverCharacters.value = assignServerCharacters(serverViews.value);
  if (onlineDelta) {
    stats.online = Math.max(0, Math.min(stats.total, stats.online + onlineDelta));
    stats.offline = Math.max(0, stats.total - stats.online);
  }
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
      normalized.sysConfig = data.sysConfig ?? {};
      nextMap.set(normalized._uid, normalized);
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
  applyStatsFromApi(rawResults);
  const now = Date.now();
  serverViews.value = Array.from(serverMap.values(), srv => getView(srv, now));
  serverCharacters.value = assignServerCharacters(serverViews.value);

  subscriptions = wsSpecs;
  return wsSpecs;
}

/**
 * Receives throttled WS batchUpdate (at most once per 1000ms).
 * Incrementally merges all samples in arrival order so report-level fields are preserved.
 */
function handleWsBatchFlush(batch) {
  if (!Array.isArray(batch) || batch.length === 0) return;

  const changed = new Set();

  for (const item of batch) {
    const uid = `${item.baseIndex}:${item.id}`;
    const existing = serverMap.get(uid);
    if (!existing) continue;

    let updated = existing;
    for (const sample of item.samples) {
      updated = mergeIncrementalSample(updated, sample);
    }
    serverMap.set(uid, updated);
    changed.add(uid);
  }

  if (changed.size) refreshViews(changed);
}

const {
  connectionState,
  wsTimedOut,
  timeoutPrompt,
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
    if (active) emit('ws-state', val);
  },
  { immediate: true }
);

const visibleServerViews = computed(() =>
  serverViews.value.filter((v) => !v.isHidden)
);

const groupTabs = computed(() => {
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

  return [{ key: '__ALL__', label: t('allGroups'), count: visibleServerViews.value.length }, ...groups];
});

const filteredServerViews = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return visibleServerViews.value.filter((v) => {
    if (selectedStatus.value !== 'total' && v.online !== (selectedStatus.value === 'online')) return false;
    if (selectedGroup.value === '__UNGROUPED__' && v.group) return false;
    if (
      selectedGroup.value !== '__ALL__' &&
      selectedGroup.value !== '__UNGROUPED__' &&
      v.group !== selectedGroup.value
    ) {
      return false;
    }
    if (!q) return true;
    const hay = `${v.name} ${v.region} ${v.group} ${v.osName} ${v.cpuModel} ${v.tags}`.toLowerCase();
    return hay.includes(q);
  });
});

async function initDashboard() {
  loading.value = true;
  loadError.value = null;
  disconnectWs();

  try {
    const wsSpecs = await fetchAllServersOnce();
    initialized = true;
    if (active && wsSpecs.length > 0) {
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

// The list and its filters survive detail navigation. Only the visible route owns sockets.
onActivated(() => {
  active = true;
  document.addEventListener('keydown', focusSearch);
  if (!initialized) {
    if (!activeAbortController) initDashboard();
  } else if (!wsTimedOut.value) {
    refreshViews();
    connectWs(subscriptions);
  }
  emit('ws-state', connectionState.value);
});

onDeactivated(() => {
  active = false;
  document.removeEventListener('keydown', focusSearch);
  disconnectWs();
});

onBeforeUnmount(() => {
  active = false;
  document.removeEventListener('keydown', focusSearch);
  activeAbortController?.abort();
});
</script>
