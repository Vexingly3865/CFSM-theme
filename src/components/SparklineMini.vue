<template>
  <div v-if="activeSeries.length > 0" class="p5-sparkline-box" @click.stop>
    <div class="p5-sparkline-header">
      <div class="p5-sparkline-legend">
        <span
          v-for="s in activeSeries"
          :key="s.key"
          class="p5-sparkline-pill"
          :title="`${s.label}: ${s.latestLabel}`"
        >
          <span class="p5-dot" :style="{ backgroundColor: s.color }" />
          <span class="p5-spark-name">{{ s.label }}</span>
          <span
            class="p5-spark-val tabular-nums"
            :class="{ 'is-timeout': s.latestState === 'timeout' }"
          >
            {{ s.latestLabel }}
          </span>
        </span>
      </div>
    </div>

    <svg
      class="p5-sparkline-svg"
      :viewBox="`0 0 ${W} ${H}`"
      preserveAspectRatio="none"
      role="img"
      aria-label="Network latency sparkline"
    >
      <line
        :x1="0"
        :y1="H - 2"
        :x2="W"
        :y2="H - 2"
        class="p5-spark-baseline"
      />
      <g v-for="s in activeSeries" :key="`line-${s.key}`">
        <path
          v-for="(d, segIdx) in s.segments"
          :key="segIdx"
          :d="d"
          fill="none"
          :stroke="s.color"
          stroke-width="1.8"
          stroke-linejoin="miter"
        />
        <circle
          v-for="(pt, ptIdx) in s.timeoutPoints"
          :key="`to-${ptIdx}`"
          :cx="pt.x"
          :cy="H - 4"
          r="2.1"
          fill="#FF172B"
          stroke="#000"
          stroke-width="0.8"
        />
      </g>
    </svg>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import {
  classifyProbeValue,
  formatLossValue,
  formatPingValue,
  getNetChannelDefs,
} from '../utils/format.js';

const W = 240;
const H = 34;
const PAD_Y = 4;

const props = defineProps({
  pingWindow: { type: Array, default: () => [] },
  lossWindow: { type: Array, default: () => [] },
  sysConfig: { type: Object, default: () => ({}) },
  lang: { type: String, default: 'zh' },
});

function readPointValue(point, channelDef, mode) {
  if (!point || typeof point !== 'object') return undefined;
  const primaryField = mode === 'ping' ? channelDef.pingField : channelDef.lossField;
  const shortKey = channelDef.key;
  if (primaryField in point) return point[primaryField];
  if (shortKey in point) return point[shortKey];
  const altList = mode === 'ping' ? channelDef.altPingFields : channelDef.altLossFields;
  if (Array.isArray(altList)) {
    for (const alt of altList) {
      if (alt in point) return point[alt];
    }
  }
  return undefined;
}

const activeSeries = computed(() => {
  const windowArr = Array.isArray(props.pingWindow) && props.pingWindow.length > 0
    ? props.pingWindow
    : Array.isArray(props.lossWindow) && props.lossWindow.length > 0
      ? props.lossWindow
      : [];

  if (windowArr.length === 0) return [];

  const mode = Array.isArray(props.pingWindow) && props.pingWindow.length > 0 ? 'ping' : 'loss';
  const defs = getNetChannelDefs(props.sysConfig, props.lang);

  // Extract configured channels strictly respecting tri-state:
  // false / undefined => unconfigured (skip); null => timeout (keep!); 0 => valid!
  const candidateSeries = [];
  let maxVal = 0;

  for (const def of defs) {
    const classified = windowArr.map((pt) => classifyProbeValue(readPointValue(pt, def, mode)));
    const hasAnyConfigured = classified.some((c) => c.state !== 'unconfigured');
    if (!hasAnyConfigured) continue;

    for (const c of classified) {
      if (c.state === 'ok' && c.value > maxVal) {
        maxVal = c.value;
      }
    }

    // Latest configured point (either ok or timeout)
    let latest = { state: 'timeout', value: null };
    for (let i = classified.length - 1; i >= 0; i--) {
      if (classified[i].state !== 'unconfigured') {
        latest = classified[i];
        break;
      }
    }

    const latestLabel =
      latest.state === 'timeout'
        ? props.lang.startsWith('zh')
          ? '超时'
          : 'Timeout'
        : mode === 'ping'
          ? formatPingValue(latest.value, props.lang)
          : formatLossValue(latest.value, props.lang);

    candidateSeries.push({
      key: def.key,
      label: def.label,
      color: def.color,
      classified,
      latestState: latest.state,
      latestLabel,
    });
  }

  if (candidateSeries.length === 0) return [];

  const yMax = Math.max(maxVal, mode === 'ping' ? 10 : 5);
  const count = windowArr.length;

  return candidateSeries.map((s) => {
    const segments = [];
    const timeoutPoints = [];
    let currentSegment = [];

    for (let i = 0; i < count; i++) {
      const c = s.classified[i];
      const x = count === 1 ? W / 2 : (i / (count - 1)) * W;

      if (c.state === 'ok') {
        const ratio = Math.max(0, Math.min(1, c.value / yMax));
        const y = H - PAD_Y - ratio * (H - PAD_Y * 2);
        currentSegment.push({ x, y });
      } else {
        if (currentSegment.length > 0) {
          segments.push(buildPath(currentSegment));
          currentSegment = [];
        }
        if (c.state === 'timeout') {
          timeoutPoints.push({ x });
        }
      }
    }

    if (currentSegment.length > 0) {
      segments.push(buildPath(currentSegment));
    }

    return {
      key: s.key,
      label: s.label,
      color: s.color,
      latestState: s.latestState,
      latestLabel: s.latestLabel,
      segments,
      timeoutPoints,
    };
  });
});

function buildPath(points) {
  if (points.length === 1) {
    const p = points[0];
    return `M ${Math.max(0, p.x - 1).toFixed(1)} ${p.y.toFixed(1)} L ${Math.min(W, p.x + 1).toFixed(1)} ${p.y.toFixed(1)}`;
  }
  return points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
}
</script>
