<template>
  <main class="p5-main p5-detail-page">
    <!-- Top Back Bar -->
    <div class="p5-detail-nav">
      <div class="p5-detail-actions">
        <button type="button" class="p5-btn p5-btn-ghost" @click="goBack">
          ← {{ t('backToDashboard') }}
        </button>
      </div>

      <!-- Permitted History Time Ranges ONLY -->
      <div class="p5-range-bar" role="group" :aria-label="t('historyRange')">
        <button
          v-for="hr in ALLOWED_HISTORY_HOURS"
          :key="hr"
          type="button"
          class="p5-range-btn tabular-nums"
          :class="{ 'is-active': selectedHours === hr }"
          :aria-pressed="selectedHours === hr"
          :disabled="loading || historyLoading"
          @click="selectHours(hr)"
        >
          {{ t(`timeRanges.${hr}`) }}
        </button>
      </div>
    </div>

    <!-- Error Exposure Banner -->
    <section v-if="loadError" class="p5-error-banner" role="alert">
      <div class="p5-error-head">
        <span class="p5-error-code">ERR {{ loadError.status || 'NET' }}</span>
        <strong>{{ t('loadError') }}</strong>
      </div>
      <p class="p5-error-msg">{{ loadError.message }}</p>
      <p v-if="!loadError.status" class="p5-error-hint">{{ t('corsHint') }}</p>
      <button type="button" class="p5-btn p5-btn-primary" @click="initDetail">
        {{ t('retry') }}
      </button>
    </section>

    <P5LoadingState v-else-if="loading && !serverView" />

    <template v-else-if="serverView">
      <section class="p5-dossier">
        <div class="p5-dossier-top">
          <NodePortrait :character="serverCharacter" />
          <div class="p5-dossier-ident">
            <FlagOsIcon
              v-if="serverView.flagUrl || serverView.countryCode"
              :src="serverView.flagUrl"
              :fallback-text="serverView.countryCode || serverView.region"
              :title="serverView.region || serverView.countryCode"
              variant="flag"
            />
            <FlagOsIcon
              v-if="serverView.osIcon || serverView.osName"
              :src="serverView.osIcon"
              :fallback-text="serverView.osName"
              :title="serverView.osName"
              variant="os"
            />
            <div>
              <h2 class="p5-dossier-name"><ServerName :name="serverView.name" /></h2>
              <div class="p5-dossier-tags">
                <span v-if="serverView.region" class="p5-meta-chip">{{ serverView.region }}</span>
                <span v-if="serverView.group" class="p5-meta-chip is-group">{{ serverView.group }}</span>
                <span v-if="priceText" class="p5-meta-chip is-price">{{ priceText }}</span>
                <span v-if="serverView.ipv4" class="p5-micro-badge">IPv4</span>
                <span v-if="serverView.ipv6" class="p5-micro-badge">IPv6</span>
              </div>
            </div>
          </div>

          <div class="p5-status-pill" :class="serverView.online ? 'is-online' : 'is-offline'">
            <span class="p5-status-dot" />
            <span class="p5-status-label">
              {{ serverView.online ? t('statusOnline') : t('statusOffline') }}
            </span>
          </div>
        </div>

        <!-- Live Combat Gauges -->
        <div class="p5-detail-kpis">
          <div class="p5-kpi-box">
            <span class="p5-kpi-label">{{ t('cpu') }}</span>
            <span class="p5-kpi-val tabular-nums">{{ formatPercent(serverView.cpuUsage, 1) }}</span>
            <div class="p5-bar-track">
              <div class="p5-bar-fill is-cpu" :style="{ width: `${clampPct(serverView.cpuUsage)}%` }" />
            </div>
            <span class="p5-kpi-sub tabular-nums">
              {{ serverView.cpuCores ? `${serverView.cpuCores}${t("cores")}` : (serverView.arch || '--') }}
            </span>
          </div>

          <div class="p5-kpi-box">
            <span class="p5-kpi-label">{{ t('ram') }}</span>
            <span class="p5-kpi-val tabular-nums">{{ formatPercent(serverView.ramPercent, 1) }}</span>
            <div class="p5-bar-track">
              <div class="p5-bar-fill is-ram" :style="{ width: `${clampPct(serverView.ramPercent)}%` }" />
            </div>
            <span class="p5-kpi-sub tabular-nums">
              {{ formatMB(serverView.ramUsed) }} / {{ formatMB(serverView.ramTotal) }}
            </span>
          </div>

          <div class="p5-kpi-box">
            <span class="p5-kpi-label">{{ t('swap') }}</span>
            <span class="p5-kpi-val tabular-nums">
              {{ serverView.swapTotal > 0 ? formatPercent(serverView.swapPercent, 1) : '--' }}
            </span>
            <div class="p5-bar-track">
              <div class="p5-bar-fill is-swap" :style="{ width: `${clampPct(serverView.swapPercent)}%` }" />
            </div>
            <span class="p5-kpi-sub tabular-nums">
              {{ serverView.swapTotal > 0 ? `${formatMB(serverView.swapUsed)} / ${formatMB(serverView.swapTotal)}` : 'N/A' }}
            </span>
          </div>

          <div class="p5-kpi-box">
            <span class="p5-kpi-label">{{ t('disk') }}</span>
            <span class="p5-kpi-val tabular-nums">{{ formatPercent(serverView.diskPercent, 1) }}</span>
            <div class="p5-bar-track">
              <div class="p5-bar-fill is-disk" :style="{ width: `${clampPct(serverView.diskPercent)}%` }" />
            </div>
            <span class="p5-kpi-sub tabular-nums">
              {{ formatMB(serverView.diskUsed) }} / {{ formatMB(serverView.diskTotal) }}
            </span>
          </div>
        </div>

        <!-- Monthly traffic quota: probe counters plus the node's limit and reset day -->
        <div v-if="quota" class="p5-quota" :class="quotaLevel(quota.percent)">
          <div class="p5-quota-head">
            <span class="p5-kpi-label">{{ t('quota.title') }}</span>
            <span class="p5-quota-calc">{{ t('quota.calc.' + quota.calcType) }}</span>
            <span class="p5-kpi-val tabular-nums">
              {{ quota.limit ? formatQuotaPercent(quota.percent, 1) : t('quota.unlimited') }}
            </span>
          </div>
          <div v-if="quota.limit" class="p5-bar-track">
            <div class="p5-bar-fill is-quota" :style="{ width: `${clampPct(quota.percent)}%` }" />
          </div>
          <div class="p5-quota-facts">
            <div class="p5-spec-item">
              <span class="p5-spec-k">{{ t('quota.used') }}</span>
              <span class="p5-spec-v tabular-nums">
                {{ formatBytes(quota.used) }}
                <small>/ {{ quota.limit ? formatBytes(quota.limit) : t('quota.unlimited') }}</small>
              </span>
            </div>
            <div class="p5-spec-item">
              <span class="p5-spec-k">{{ t('quota.remaining') }}</span>
              <span class="p5-spec-v tabular-nums p5-quota-left">
                {{ quota.limit ? formatBytes(quota.remaining) : '∞' }}
                <small v-if="quota.overBy" class="p5-quota-over">{{ t('quota.over', { v: formatBytes(quota.overBy) }) }}</small>
              </span>
            </div>
            <div class="p5-spec-item">
              <span class="p5-spec-k">{{ t('quota.direction') }}</span>
              <span class="p5-spec-v tabular-nums">
                <span class="p5-rate">↑ {{ formatBytes(quota.tx) }}</span>
                <span class="p5-separator"> · </span>
                <span class="p5-rate">↓ {{ formatBytes(quota.rx) }}</span>
              </span>
            </div>
            <div class="p5-spec-item" :title="quota.nextResetMs ? t('quota.resetHint') : ''">
              <span class="p5-spec-k">{{ t('quota.reset') }}</span>
              <span class="p5-spec-v tabular-nums">
                <template v-if="quota.nextResetMs">
                  {{ formatResetDate(quota.nextResetMs) }}
                  <small>{{ t('quota.resetIn', { n: quota.resetInDays }) }}</small>
                </template>
                <template v-else>{{ t(quota.resetDay === 0 ? 'quota.noReset' : 'quota.unknown') }}</template>
              </span>
            </div>
          </div>
        </div>

        <!-- Secondary Spec Strip -->
        <div class="p5-spec-grid">
          <div class="p5-spec-item">
            <span class="p5-spec-k">{{ t('netSpeed') }}</span>
            <span class="p5-spec-v tabular-nums">
              <span class="p5-rate">↑ {{ formatSpeed(serverView.netOut) }}</span>
              <span class="p5-separator"> · </span>
              <span class="p5-rate">↓ {{ formatSpeed(serverView.netIn) }}</span>
            </span>
          </div>
          <div v-if="serverView.showTraffic" class="p5-spec-item">
            <span class="p5-spec-k">{{ t('traffic') }}</span>
            <span class="p5-spec-v tabular-nums">
              <span class="p5-rate">↑ {{ formatBytes(serverView.totalOut) }}</span>
              <span class="p5-separator"> · </span>
              <span class="p5-rate">↓ {{ formatBytes(serverView.totalIn) }}</span>
            </span>
          </div>
          <div class="p5-spec-item">
            <span class="p5-spec-k">{{ t('load') }}</span>
            <span class="p5-spec-v tabular-nums">{{ loadText }}</span>
          </div>
          <div class="p5-spec-item">
            <span class="p5-spec-k">{{ t('uptime') }}</span>
            <span class="p5-spec-v tabular-nums">{{ formatUptime(serverView.uptime, lang) }}</span>
          </div>
          <div v-if="serverView.osName" class="p5-spec-item">
            <span class="p5-spec-k">{{ t('detail.os') }}</span>
            <span class="p5-spec-v">{{ serverView.osName }} {{ serverView.arch }}</span>
          </div>
          <div v-if="serverView.cpuModel" class="p5-spec-item">
            <span class="p5-spec-k">{{ t('detail.cpuModel') }}</span>
            <span class="p5-spec-v">{{ serverView.cpuModel }}</span>
          </div>
          <div v-if="serverView.processes !== undefined" class="p5-spec-item">
            <span class="p5-spec-k">{{ t('processes') }}</span>
            <span class="p5-spec-v tabular-nums">{{ serverView.processes }}</span>
          </div>
          <div v-if="serverView.tcpConns !== undefined || serverView.udpConns !== undefined" class="p5-spec-item">
            <span class="p5-spec-k">{{ t('connections') }}</span>
            <span class="p5-spec-v tabular-nums">
              TCP {{ serverView.tcpConns ?? '--' }} / UDP {{ serverView.udpConns ?? '--' }}
            </span>
          </div>
          <div v-if="serverView.expireTime" class="p5-spec-item">
            <span class="p5-spec-k">{{ t('detail.expireAt') }}</span>
            <span class="p5-spec-v tabular-nums">
              {{ serverView.expireTime }}
              <template v-if="serverView.autoRenewal"> ({{ t('detail.autoRenew') }})</template>
            </span>
          </div>
          <div v-if="purchaseInfo?.entry?.paidCny != null" class="p5-spec-item">
            <span class="p5-spec-k">{{ t('assets.paidShort') }}</span>
            <span class="p5-spec-v tabular-nums">
              {{ formatMoney(purchaseInfo.entry.paidCny) }}
              <small v-if="purchaseInfo.entry.acquiredAt" class="p5-spec-sub">{{ purchaseInfo.entry.acquiredAt }}</small>
            </span>
          </div>
          <div v-if="purchaseInfo" class="p5-spec-item">
            <span class="p5-spec-k">{{ t('assets.premium') }}</span>
            <span class="p5-spec-v tabular-nums" :class="purchaseInfo.premium > 0 ? 'is-surcharge' : purchaseInfo.premium < 0 ? 'is-discount' : ''">
              {{ signedMoney(purchaseInfo.premium) }}
              <small v-if="purchaseInfo.amortMonths" class="p5-spec-sub">
                {{ t('assets.premiumMonthly') }} {{ signedMoney(purchaseInfo.premiumMonthly) }}
              </small>
            </span>
          </div>
          <div class="p5-spec-item">
            <span class="p5-spec-k">{{ t('detail.lastUpdated') }}</span>
            <span class="p5-spec-v tabular-nums">
              {{ formatTimeShort(serverView.lastUpdatedMs, true) }}
            </span>
          </div>
        </div>
      </section>

      <!-- History Error (if /api/history/all specifically failed) -->
      <section v-if="historyError" class="p5-error-banner" role="alert">
        <div class="p5-error-head">
          <span class="p5-error-code">HISTORY ERR {{ historyError.status || 'NET' }}</span>
          <strong>{{ t('loadError') }}</strong>
        </div>
        <p class="p5-error-msg">{{ historyError.message }}</p>
      </section>

      <!-- History Charts Grid (ALL sourced exclusively from /api/history/all?id=&hours=) -->
      <section class="p5-charts-grid">
        <HistoryChart
          badge="SYS"
          :title="t('charts.computeTitle')"
          :timestamps="historyTimestamps"
          :series="computeSeries"
          :format-value="(v) => formatPercent(v, 1)"
          :fixed-max="100"
          :show-date-on-axis="selectedHours >= 12"
          :empty-text="t('charts.noData')"
          :fill-area="true"
        />

        <HistoryChart
          badge="NET"
          :title="t('charts.networkTitle')"
          :timestamps="historyTimestamps"
          :series="networkSeries"
          :format-value="formatSpeed"
          :min-ceiling="1024"
          :show-date-on-axis="selectedHours >= 12"
          :empty-text="t('charts.noData')"
          :fill-area="true"
        />

        <!-- Disk IO chart: rendered ONLY when disk IO object exists (per AGENTS.md IV) -->
        <HistoryChart
          v-if="hasDiskIoData"
          badge="DISK"
          :title="t('charts.diskIoTitle')"
          :timestamps="historyTimestamps"
          :series="diskIoSeries"
          :format-value="formatSpeed"
          :min-ceiling="1024"
          :show-date-on-axis="selectedHours >= 12"
          :empty-text="t('charts.noData')"
        />

        <!-- Ping latency from /api/history/all (strict tri-state false/null/0) -->
        <HistoryChart
          v-if="pingSeries.length > 0"
          badge="PING"
          :title="t('charts.pingTitle')"
          :timestamps="historyTimestamps"
          :series="pingSeries"
          :loss-bands="lossSeries"
          :format-value="(v) => `${v === 0 ? '0' : v.toFixed(1)} ms`"
          :min-ceiling="20"
          :show-date-on-axis="selectedHours >= 12"
          :tri-state-probe="true"
          :timeout-label="t('timeout')"
          :empty-text="t('charts.noData')"
        />

        <!-- Packet loss from /api/history/all (strict tri-state false/null/0) -->
        <HistoryChart
          v-if="lossSeries.length > 0"
          badge="LOSS"
          :title="t('charts.lossTitle')"
          :timestamps="historyTimestamps"
          :series="lossSeries"
          :format-value="(v) => `${v === 0 ? '0' : v.toFixed(1)}%`"
          :fixed-max="100"
          :show-date-on-axis="selectedHours >= 12"
          :tri-state-probe="true"
          :timeout-label="t('timeout')"
          :empty-text="t('charts.noData')"
        />
      </section>

      <!-- GPU Panel (strictly from gpu_info, JSON.parsed from REST history if needed) -->
      <section v-if="activeGpus.length > 0" class="p5-gpu-section">
        <header class="p5-chart-head">
          <div class="p5-chart-title-wrap">
            <span class="p5-chart-tag">GPU</span>
            <h3 class="p5-chart-title">{{ t('charts.gpuTitle') }}</h3>
          </div>
        </header>
        <div class="p5-gpu-grid">
          <div v-for="gpu in activeGpus" :key="gpu.id" class="p5-gpu-card">
            <div class="p5-gpu-head">
              <span class="p5-gpu-id">#{{ gpu.id }}</span>
              <strong class="p5-gpu-name">{{ gpu.name }}</strong>
            </div>
            <div class="p5-gpu-metrics tabular-nums">
              <div v-for="(val, key) in formatGpuEntries(gpu.info)" :key="key" class="p5-gpu-row">
                <span class="p5-gpu-k">{{ key }}</span>
                <span class="p5-gpu-v">{{ val }}</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </template>

  </main>
</template>

<script setup>
import { ref, shallowRef, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import NodePortrait from '../components/NodePortrait.vue';
import FlagOsIcon from '../components/FlagOsIcon.vue';
import ServerName from '../components/ServerName.vue';
import HistoryChart from '../components/HistoryChart.vue';
import { readProbeValue } from '../utils/probes.js';
import P5LoadingState from '../components/P5LoadingState.vue';
import { ALLOWED_HISTORY_HOURS, getHistoryAll, getServer } from '../utils/api.js';
import { getApiBaseByIndex } from '../utils/config.js';
import { getServerCharacter } from '../utils/serverCharacters.js';
import {
  classifyProbeValue,
  formatBytes,
  formatLossValue,
  formatMB,
  formatPercent,
  formatPingValue,
  formatPrice,
  formatSpeed,
  formatTimeShort,
  formatUptime,
  getNetChannelDefs,
  normalizeTimestampMs,
  parseGpuInfo,
} from '../utils/format.js';
import { getDisplayConfig, useConfig } from '../composables/useConfig.js';
import { useTheme } from '../composables/useTheme.js';
import { useI18n } from '../composables/useI18n.js';
import { assetKey, premiumBreakdown, readEntry } from '../utils/assetLedger.js';
import { calendarDay, formatMoney, parseDay, signedMoney } from '../utils/billing.js';
import {
  extractDiskIo,
  extractSampleMetrics,
  mergeIncrementalSample,
  normalizeServerRecord,
  useServerCardData,
} from '../composables/useServerCardData.js';
import { useWebSocket } from '../composables/useWebSocket.js';
import { formatQuotaPercent, formatResetDate, quotaLevel } from '../utils/traffic.js';

const MAX_LIVE_HISTORY_POINTS = 360;

const route = useRoute();
const router = useRouter();
const { lang, t } = useI18n();
const { showBilling } = useConfig();
const { storedOptions } = useTheme();
const { getView } = useServerCardData();

const loading = ref(true);
const historyLoading = ref(false);
const loadError = ref(null);
const historyError = ref(null);

// Default strictly 0.167 (10 minutes) per AGENTS.md III.5
const selectedHours = ref(0.167);

const rawServer = shallowRef(null);
const historyRows = shallowRef([]);

let activeAbortController = null;

const currentServerId = computed(() => String(route.params.id || ''));
const currentBase = computed(() => getApiBaseByIndex(route.query.base || 0));
const serverCharacter = computed(() =>
  getServerCharacter(`${currentBase.value.index}:${currentServerId.value}`, route.query.thief)
);

const displayConfig = computed(() => getDisplayConfig(currentBase.value.index, rawServer.value?.sysConfig));
const serverView = computed(() => {
  if (!rawServer.value) return null;
  return getView(rawServer.value, Date.now(), displayConfig.value, showBilling.value);
});

const quota = computed(() => (serverView.value?.showTraffic ? serverView.value.trafficQuota : null));

const purchaseInfo = computed(() => {
  const v = serverView.value;
  if (!v?.allowPrice) return null;
  const premiums = storedOptions.value.costPremiums;
  const key = assetKey(v);
  const entry = premiums && Object.hasOwn(premiums, key) ? readEntry(premiums[key]) : null;
  if (!entry) return null;
  const expiry = v.allowExpiry ? parseDay(v.expireTime) : null;
  return { entry, ...premiumBreakdown(entry, expiry, calendarDay()) };
});

const priceText = computed(() => {
  if (!serverView.value) return null;
  return formatPrice(
    serverView.value.price,
    serverView.value.billingCycle,
    serverView.value.currency,
    lang.value
  );
});

const loadText = computed(() => {
  const v = serverView.value;
  if (!v || v.load1 === null) return '--';
  const parts = [v.load1.toFixed(2)];
  if (v.load5 !== null) parts.push(v.load5.toFixed(2));
  if (v.load15 !== null) parts.push(v.load15.toFixed(2));
  return parts.join(' / ');
});

function clampPct(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

function goBack() {
  router.push('/');
}

function extractHistoryArray(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.history)) return payload.history;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.records)) return payload.records;
  if (Array.isArray(payload?.rows)) return payload.rows;
  return [];
}

function normalizeHistoryRow(row) {
  if (!row || typeof row !== 'object') return null;
  const ts = normalizeTimestampMs(row.timestamp ?? row.created_at ?? row.time ?? row.ts);
  if (!ts) return null;

  const ramTotal = Number(row.ram_total ?? row.mem_total ?? rawServer.value?.ram_total ?? 0);
  const ramUsed = Number(row.ram_used ?? row.mem_used ?? 0);
  const ramPct =
    row.ram_percent !== undefined
      ? Number(row.ram_percent)
      : ramTotal > 0
        ? (ramUsed / ramTotal) * 100
        : Number(row.ram ?? row.mem ?? 0);

  const swapTotal = Number(row.swap_total ?? rawServer.value?.swap_total ?? 0);
  const swapUsed = Number(row.swap_used ?? 0);
  const swapPct =
    row.swap_percent !== undefined
      ? Number(row.swap_percent)
      : swapTotal > 0
        ? (swapUsed / swapTotal) * 100
        : null;

  const cpu = Number(row.cpu ?? row.cpu_usage ?? row.cpu_percent ?? 0);
  const netIn = Number(row.net_in_speed ?? row.net_in ?? row.network_rx ?? row.speed_in ?? 0);
  const netOut = Number(row.net_out_speed ?? row.net_out ?? row.network_tx ?? row.speed_out ?? 0);

  // Disk IO strictly from `disk` object
  let diskObj = row.disk;
  if (typeof diskObj === 'string' && diskObj.trim().startsWith('{')) {
    try {
      diskObj = JSON.parse(diskObj);
    } catch {
      diskObj = null;
    }
  }
  const diskIo = extractDiskIo({ disk: diskObj });

  // GPU from REST history is JSON string -> parse via parseGpuInfo
  const gpus = row.gpu_info ? parseGpuInfo(row.gpu_info) : [];

  return {
    ...row,
    _ts: ts,
    _cpu: Number.isFinite(cpu) ? cpu : null,
    _ramPct: Number.isFinite(ramPct) ? ramPct : null,
    _swapPct: swapPct !== null && Number.isFinite(swapPct) ? swapPct : null,
    _netIn: Number.isFinite(netIn) ? netIn : null,
    _netOut: Number.isFinite(netOut) ? netOut : null,
    _diskIo: diskIo,
    _gpus: gpus,
  };
}

const historyTimestamps = computed(() => historyRows.value.map((r) => r._ts));

const computeSeries = computed(() => {
  const rows = historyRows.value;
  if (rows.length === 0) return [];
  const last = rows[rows.length - 1];
  const list = [
    {
      key: 'cpu',
      label: t('cpu'),
      color: 'var(--cpu)',
      values: rows.map((r) => r._cpu),
      latestDisplay: last?._cpu !== null ? formatPercent(last._cpu, 1) : '--',
    },
    {
      key: 'ram',
      label: t('ram'),
      color: 'var(--ram)',
      values: rows.map((r) => r._ramPct),
      latestDisplay: last?._ramPct !== null ? formatPercent(last._ramPct, 1) : '--',
    },
  ];

  const hasSwap = rows.some((r) => r._swapPct !== null);
  if (hasSwap) {
    list.push({
      key: 'swap',
      label: t('swap'),
      color: 'var(--swap)',
      values: rows.map((r) => r._swapPct),
      latestDisplay: last?._swapPct !== null ? formatPercent(last._swapPct, 1) : '--',
    });
  }
  return list;
});

const networkSeries = computed(() => {
  const rows = historyRows.value;
  if (rows.length === 0) return [];
  const last = rows[rows.length - 1];
  return [
    {
      key: 'net_out',
      label: t('charts.upload'),
      color: 'var(--cpu)',
      values: rows.map((r) => r._netOut),
      latestDisplay: last?._netOut !== null ? formatSpeed(last._netOut) : '--',
    },
    {
      key: 'net_in',
      label: t('charts.download'),
      color: 'var(--ram)',
      values: rows.map((r) => r._netIn),
      latestDisplay: last?._netIn !== null ? formatSpeed(last._netIn) : '--',
    },
  ];
});

const hasDiskIoData = computed(() => {
  if (serverView.value?.diskIo) return true;
  return historyRows.value.some((r) => r._diskIo !== null);
});

const diskIoSeries = computed(() => {
  const rows = historyRows.value;
  if (rows.length === 0 || !hasDiskIoData.value) return [];
  let lastRead = null;
  let lastWrite = null;
  for (let i = rows.length - 1; i >= 0; i--) {
    if (rows[i]._diskIo) {
      lastRead = rows[i]._diskIo.read;
      lastWrite = rows[i]._diskIo.write;
      break;
    }
  }
  return [
    {
      key: 'disk_read',
      label: t('read'),
      color: 'var(--ram)',
      values: rows.map((r) => (r._diskIo ? r._diskIo.read : null)),
      latestDisplay: lastRead !== null ? formatSpeed(lastRead) : '--',
    },
    {
      key: 'disk_write',
      label: t('write'),
      color: 'var(--cpu)',
      values: rows.map((r) => (r._diskIo ? r._diskIo.write : null)),
      latestDisplay: lastWrite !== null ? formatSpeed(lastWrite) : '--',
    },
  ];
});

function buildProbeSeries(mode) {
  const rows = historyRows.value;
  if (rows.length === 0) return [];
  const defs = getNetChannelDefs(displayConfig.value, lang.value);
  const out = [];

  for (const def of defs) {
    const rawValues = rows.map((row) => readProbeValue(row, def, mode));
    const classified = rawValues.map((v) => classifyProbeValue(v));

    // Strictly respect tri-state:
    // If every point is false/undefined (unconfigured), omit series.
    // If any point is null (timeout) or numeric (including 0!), keep series in chart & legend!
    const isConfigured = classified.some((c) => c.state !== 'unconfigured');
    if (!isConfigured) continue;

    let latest = { state: 'timeout', value: null };
    for (let i = classified.length - 1; i >= 0; i--) {
      if (classified[i].state !== 'unconfigured') {
        latest = classified[i];
        break;
      }
    }

    const latestDisplay =
      latest.state === 'timeout'
        ? t('timeout')
        : mode === 'ping'
          ? formatPingValue(latest.value, lang.value)
          : formatLossValue(latest.value, lang.value);

    out.push({
      key: def.key,
      label: def.label,
      color: def.color,
      values: classified.map((c) =>
        c.state === 'ok' ? c.value : c.state === 'timeout' ? null : false
      ),
      latestDisplay,
      latestIsTimeout: latest.state === 'timeout',
    });
  }

  return out;
}

const pingSeries = computed(() => buildProbeSeries('ping'));
const lossSeries = computed(() => buildProbeSeries('loss'));

const activeGpus = computed(() => {
  if (serverView.value?.gpus?.length > 0) {
    return serverView.value.gpus;
  }
  for (let i = historyRows.value.length - 1; i >= 0; i--) {
    if (historyRows.value[i]._gpus?.length > 0) {
      return historyRows.value[i]._gpus;
    }
  }
  return [];
});

function formatGpuEntries(info) {
  if (info == null) return {};
  if (typeof info === 'string') return { Info: info };
  if (typeof info !== 'object') return { Value: String(info) };
  const result = {};
  for (const [k, v] of Object.entries(info)) {
    if (v === null || v === undefined || v === '') continue;
    if (typeof v === 'object') {
      result[k] = JSON.stringify(v);
    } else {
      result[k] = String(v);
    }
  }
  return result;
}

async function fetchServerAndHistory(hours, signal) {
  const id = currentServerId.value;
  const base = currentBase.value;

  const [srvPayload, histPayload] = await Promise.all([
    getServer(id, base, { signal }),
    getHistoryAll(id, hours, base, { signal }).catch((err) => {
      if (signal.aborted || err?.name === 'AbortError') throw err;
      historyError.value = err;
      return null;
    }),
  ]);

  signal.throwIfAborted();
  const srvObj = srvPayload?.server || srvPayload?.data || srvPayload;
  rawServer.value = normalizeServerRecord(srvObj, base.index);

  if (histPayload !== null) {
    historyError.value = null;
    const rows = extractHistoryArray(histPayload)
      .map(normalizeHistoryRow)
      .filter(Boolean)
      .sort((a, b) => a._ts - b._ts);
    historyRows.value = rows;
  }
}

async function selectHours(hr) {
  if (loading.value || historyLoading.value || selectedHours.value === hr) return;
  const { signal } = activeAbortController;
  selectedHours.value = hr;
  historyLoading.value = true;
  historyError.value = null;

  try {
    const histPayload = await getHistoryAll(currentServerId.value, hr, currentBase.value, { signal });
    signal.throwIfAborted();
    const rows = extractHistoryArray(histPayload)
      .map(normalizeHistoryRow)
      .filter(Boolean)
      .sort((a, b) => a._ts - b._ts);
    historyRows.value = rows;
  } catch (err) {
    if (!signal.aborted && err?.name !== 'AbortError') {
      historyError.value = err;
    }
  } finally {
    if (!signal.aborted) historyLoading.value = false;
  }
}

function handleWsBatchFlush(batch) {
  if (!rawServer.value || !Array.isArray(batch)) return;

  let updated = rawServer.value;
  const appendedRows = [];

  for (const item of batch) {
    if (String(item.id) !== currentServerId.value) continue;
    for (const sample of item.samples) {
      updated = mergeIncrementalSample(updated, sample);
      if (selectedHours.value === 0.167) {
        const extracted = extractSampleMetrics(sample);
        if (extracted) {
          const synthetic = normalizeHistoryRow({
            ...updated,
            ...extracted.metrics,
            timestamp: extracted.timestampMs,
          });
          if (synthetic) appendedRows.push(synthetic);
        }
      }
    }
  }

  rawServer.value = updated;

  if (appendedRows.length > 0 && selectedHours.value === 0.167) {
    const merged = [...historyRows.value, ...appendedRows];
    historyRows.value =
      merged.length > MAX_LIVE_HISTORY_POINTS
        ? merged.slice(merged.length - MAX_LIVE_HISTORY_POINTS)
        : merged;
  }
}

const { connect: connectWs, disconnect: disconnectWs } = useWebSocket({
  onBatchFlush: handleWsBatchFlush,
  onVisibilityResume: async signal => {
    // Visibility restored: refresh /api/server once, then reconnect subscribe=<id>
    try {
      loadError.value = null;
      const response = await getServer(currentServerId.value, currentBase.value, { signal });
      signal.throwIfAborted();
      rawServer.value = normalizeServerRecord(response?.server || response?.data || response, currentBase.value.index);
      return [
        {
          base: currentBase.value,
          subscribeParam: currentServerId.value,
          scope: 'single',
          ids: [currentServerId.value],
        },
      ];
    } catch (err) {
      if (!signal.aborted && err?.name !== 'AbortError') loadError.value = err;
      throw err;
    }
  },
});

async function initDetail() {
  if (!currentServerId.value) return;
  if (activeAbortController) activeAbortController.abort();
  activeAbortController = new AbortController();
  const { signal } = activeAbortController;

  loading.value = true;
  historyLoading.value = false;
  loadError.value = null;
  historyError.value = null;
  disconnectWs();

  try {
    await fetchServerAndHistory(selectedHours.value, signal);
    signal.throwIfAborted();
    // Detail page MUST use subscribe=<id> (never subscribe=all!)
    connectWs([
      {
        base: currentBase.value,
        subscribeParam: currentServerId.value,
        scope: 'single',
        ids: [currentServerId.value],
      },
    ]);
  } catch (err) {
    if (!signal.aborted && err?.name !== 'AbortError') {
      loadError.value = err;
    }
  } finally {
    if (!signal.aborted) loading.value = false;
  }
}

watch(
  [currentServerId, currentBase],
  () => {
    selectedHours.value = 0.167;
    initDetail();
  }
);

onMounted(() => {
  initDetail();
});

onBeforeUnmount(() => {
  activeAbortController?.abort();
});
</script>
