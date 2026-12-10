<template>
  <article
    class="p5-server-card"
    :class="[
      view.online ? 'is-online' : 'is-offline',
      layoutMode === 'compact' ? 'is-compact' : 'is-grid',
    ]"
    role="button"
    tabindex="0"
    @click="openDetail"
    @keydown.enter.prevent="openDetail"
  >
    <!-- Persona 5 Character Battle Cut-in Backdrop (fixed geometry, zero layout shift) -->
    <div
      v-if="showCharacterArt"
      class="p5-card-cutin"
      :style="{ '--char-accent': cardCharacter.color }"
      aria-hidden="true"
    >
      <img
        :src="cardCharacter.image"
        alt=""
        class="p5-card-cutin-img"
        :style="{ objectPosition: cardCharacter.cutinPosition }"
        loading="lazy"
      />
      <span class="p5-card-cutin-code">{{ cardCharacter.codename }}</span>
    </div>

    <!-- Top Identity Strip (fixed height to prevent layout jitter) -->
    <div class="p5-card-top">
      <div class="p5-card-ident">
        <FlagOsIcon
          v-if="view.flagUrl || view.countryCode"
          :src="view.flagUrl"
          :fallback-text="view.countryCode || view.region"
          :title="view.region || view.countryCode"
          variant="flag"
        />
        <FlagOsIcon
          v-if="view.osIcon || view.osName"
          :src="view.osIcon"
          :fallback-text="view.osName"
          :title="view.osName"
          variant="os"
        />
        <div class="p5-card-name-box">
          <h3 class="p5-card-name" :title="view.name">{{ view.name }}</h3>
          <div class="p5-card-meta-line">
            <span v-if="view.region" class="p5-meta-chip">{{ view.region }}</span>
            <span v-if="view.group" class="p5-meta-chip is-group">{{ view.group }}</span>
            <span v-if="priceText" class="p5-meta-chip is-price">{{ priceText }}</span>
          </div>
        </div>
      </div>

      <!-- Fixed-width status pill so ONLINE/OFFLINE transition causes ZERO shift -->
      <div class="p5-status-pill" :class="view.online ? 'is-online' : 'is-offline'">
        <span class="p5-status-dot" />
        <span class="p5-status-label">{{ view.online ? t('statusOnline') : t('statusOffline') }}</span>
      </div>
    </div>

    <!-- Combat Resource Gauges (HP / SP / DISK) -->
    <div class="p5-gauges">
      <div class="p5-gauge-row">
        <span class="p5-gauge-tag">CPU</span>
        <div class="p5-bar-track">
          <div
            class="p5-bar-fill is-cpu"
            :style="{ width: `${clampPct(view.cpuUsage)}%` }"
          />
        </div>
        <span class="p5-gauge-val tabular-nums">{{ formatPercent(view.cpuUsage, 1) }}</span>
      </div>

      <div class="p5-gauge-row">
        <span class="p5-gauge-tag">{{ t('ram') }}</span>
        <div class="p5-bar-track">
          <div
            class="p5-bar-fill is-ram"
            :style="{ width: `${clampPct(view.ramPercent)}%` }"
          />
        </div>
        <span class="p5-gauge-val tabular-nums" :title="`${formatMB(view.ramUsed)} / ${formatMB(view.ramTotal)}`">
          {{ formatPercent(view.ramPercent, 1) }}
        </span>
      </div>

      <div class="p5-gauge-row">
        <span class="p5-gauge-tag">{{ t('disk') }}</span>
        <div class="p5-bar-track">
          <div
            class="p5-bar-fill is-disk"
            :style="{ width: `${clampPct(view.diskPercent)}%` }"
          />
        </div>
        <span class="p5-gauge-val tabular-nums" :title="`${formatMB(view.diskUsed)} / ${formatMB(view.diskTotal)}`">
          {{ formatPercent(view.diskPercent, 1) }}
        </span>
      </div>
    </div>

    <!-- Network & Telemetry Grid (fixed column tracks + tabular-nums) -->
    <div class="p5-telemetry-grid">
      <div class="p5-metric-cell">
        <span class="p5-metric-label">{{ t('netSpeed') }}</span>
        <div class="p5-metric-dual tabular-nums">
          <span class="is-up">↑ {{ formatSpeed(view.netOut) }}</span>
          <span class="is-down">↓ {{ formatSpeed(view.netIn) }}</span>
        </div>
      </div>

      <div class="p5-metric-cell">
        <span class="p5-metric-label">{{ t('traffic') }}</span>
        <div class="p5-metric-dual tabular-nums">
          <span>↑ {{ formatBytes(view.totalOut, 1) }}</span>
          <span>↓ {{ formatBytes(view.totalIn, 1) }}</span>
        </div>
      </div>

      <div class="p5-metric-cell">
        <span class="p5-metric-label">{{ t('uptime') }}</span>
        <span class="p5-metric-single tabular-nums">{{ formatUptime(view.uptime, lang) }}</span>
      </div>

      <div class="p5-metric-cell">
        <span class="p5-metric-label">{{ t('load') }}</span>
        <span class="p5-metric-single tabular-nums">
          {{ view.load1 !== null ? view.load1.toFixed(2) : '--' }}
        </span>
      </div>
    </div>

    <!-- Hardware / Stack / GPU Badges -->
    <div class="p5-card-badges">
      <span v-if="view.ipv4" class="p5-micro-badge">IPv4</span>
      <span v-if="view.ipv6" class="p5-micro-badge">IPv6</span>
      <span v-if="view.ramTotal > 0" class="p5-micro-badge tabular-nums">
        {{ formatMB(view.ramTotal) }}
      </span>
      <span v-if="view.swapTotal > 0" class="p5-micro-badge tabular-nums">
        SWAP {{ formatPercent(view.swapPercent, 0) }}
      </span>
      <span
        v-if="showGpuBadges && view.gpus.length > 0"
        class="p5-micro-badge is-gpu"
        :title="view.gpus.map((g) => g.name).join(', ')"
      >
        GPU ×{{ view.gpus.length }}
      </span>
    </div>

    <!-- 3-Net Mini Sparkline: ONLY uses servers[].ping / servers[].loss & sysConfig.show_three_net_details === true -->
    <SparklineMini
      v-if="canRenderSparkline"
      :ping-window="view.pingWindow"
      :loss-window="view.lossWindow"
      :sys-config="sysConfig"
      :lang="lang"
    />
  </article>
</template>

<script setup>
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import FlagOsIcon from './FlagOsIcon.vue';
import SparklineMini from './SparklineMini.vue';
import { useI18n } from '../composables/useI18n.js';
import { getApiBases } from '../utils/config.js';
import { pickCardCharacter } from '../utils/p5Assets.js';
import {
  formatBytes,
  formatMB,
  formatPercent,
  formatPrice,
  formatSpeed,
  formatUptime,
} from '../utils/format.js';

const props = defineProps({
  view: { type: Object, required: true },
  sysConfig: { type: Object, required: true },
  layoutMode: { type: String, default: 'grid' },
  showSparklines: { type: Boolean, default: true },
  showGpuBadges: { type: Boolean, default: true },
  showCharacterArt: { type: Boolean, default: true },
});

const router = useRouter();
const { lang, t } = useI18n();

const cardCharacter = computed(() => pickCardCharacter(props.view.id));

const priceText = computed(() =>
  formatPrice(props.view.price, props.view.billingCycle, props.view.currency, lang.value)
);
const canRenderSparkline = computed(() => {
  if (props.sysConfig.show_three_net_details !== true) return false;
  if (!props.showSparklines) return false;
  const hasPing = Array.isArray(props.view.pingWindow) && props.view.pingWindow.length > 0;
  const hasLoss = Array.isArray(props.view.lossWindow) && props.view.lossWindow.length > 0;
  return hasPing || hasLoss;
});

function clampPct(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

function openDetail() {
  const bases = getApiBases();
  const query = bases.length > 1 ? { base: String(props.view.baseIndex || 0) } : {};
  router.push({
    path: `/server/${encodeURIComponent(props.view.id)}`,
    query,
  });
}
</script>
