<template>
  <section class="p5-chart-card">
    <header class="p5-chart-head">
      <div class="p5-chart-title-wrap">
        <span class="p5-chart-tag">{{ badge }}</span>
        <h3 class="p5-chart-title">{{ title }}</h3>
      </div>

      <div v-if="series.length > 0" class="p5-chart-legend">
        <button
          v-for="s in series"
          :key="s.key"
          type="button"
          class="p5-legend-btn"
          :class="{ 'is-muted': hiddenKeys.has(s.key) }"
          @click="toggleSeries(s.key)"
        >
          <span class="p5-dot" :style="{ backgroundColor: s.color }" />
          <span class="p5-legend-name">{{ s.label }}</span>
          <span
            v-if="s.latestDisplay !== null && s.latestDisplay !== undefined"
            class="p5-legend-val tabular-nums"
            :class="{ 'is-timeout': s.latestIsTimeout }"
          >
            {{ s.latestDisplay }}
          </span>
        </button>
      </div>
    </header>

    <div
      ref="wrapEl"
      class="p5-chart-body"
      @mousemove="onPointerMove"
      @mouseleave="hoverIndex = -1"
      @touchstart.passive="onTouchMove"
      @touchmove.passive="onTouchMove"
      @touchend="hoverIndex = -1"
      @touchcancel="hoverIndex = -1"
    >
      <div v-if="timestamps.length === 0 || visibleSeries.length === 0" class="p5-chart-empty">
        {{ emptyText }}
      </div>

      <template v-else>
        <svg
          :width="svgWidth"
          :height="svgHeight"
          :viewBox="`0 0 ${svgWidth} ${svgHeight}`"
          class="p5-chart-svg"
        >
          <!-- Horizontal grid & Y labels -->
          <g v-for="(tick, idx) in yTicks" :key="`y-${idx}`">
            <line
              :x1="PAD_L"
              :y1="tick.y"
              :x2="svgWidth - PAD_R"
              :y2="tick.y"
              class="p5-grid-line"
            />
            <text
              :x="PAD_L - 8"
              :y="tick.y + 4"
              text-anchor="end"
              class="p5-axis-text tabular-nums"
            >
              {{ tick.label }}
            </text>
          </g>

          <!-- X axis labels -->
          <g v-for="(tick, idx) in xTicks" :key="`x-${idx}`">
            <text
              :x="tick.x"
              :y="svgHeight - 6"
              :text-anchor="tick.anchor"
              class="p5-axis-text tabular-nums"
            >
              {{ tick.label }}
            </text>
          </g>

          <!-- Series paths & timeout markers -->
          <g v-for="s in renderedSeries" :key="`s-${s.key}`">
            <path
              v-for="(seg, segIdx) in s.areaPaths"
              :key="`area-${segIdx}`"
              :d="seg"
              :fill="s.color"
              fill-opacity="0.11"
            />
            <path
              v-for="(seg, segIdx) in s.linePaths"
              :key="`line-${segIdx}`"
              :d="seg"
              fill="none"
              :stroke="s.color"
              stroke-width="2.2"
              stroke-linejoin="miter"
            />
            <!-- Timeout markers (tri-state null) -->
            <g v-for="(pt, ptIdx) in s.timeoutDots" :key="`to-${ptIdx}`">
              <circle
                :cx="pt.x"
                :cy="plotBottom - 3"
                r="3"
                fill="var(--offline)"
                stroke="var(--card)"
                stroke-width="1"
              />
            </g>
          </g>

          <!-- Hover crosshair -->
          <g v-if="hoverIndex >= 0 && hoverX !== null">
            <line
              :x1="hoverX"
              :y1="PAD_T"
              :x2="hoverX"
              :y2="plotBottom"
              class="p5-crosshair"
            />
            <circle
              v-for="dot in hoverDots"
              :key="`hd-${dot.key}`"
              :cx="hoverX"
              :cy="dot.y"
              r="4"
              :fill="dot.color"
              stroke="var(--card)"
              stroke-width="1.5"
            />
          </g>
        </svg>

        <div v-if="bands.length" class="p5-loss-bands" :style="{ '--pad-start': PAD_L + 'px', '--pad-end': PAD_R + 'px' }">
          <div class="p5-loss-head">
            <b>{{ t('network.strip') }}</b>
            <span v-for="(key, tone) in { good: 'healthy', warn: 'partial', bad: 'lost' }" :key="tone">
              <i :style="{ background: 'var(--probe-' + tone + ')' }" />{{ t('network.' + key) }}
            </span>
          </div>
          <div v-for="band in bands" :key="band.key" class="p5-loss-row">
            <span :title="band.label">{{ band.label }}</span>
            <div :style="{ background: band.background }">
              <i v-if="hoverX !== null" :style="{ left: (hoverX - PAD_L) + 'px' }" />
            </div>
          </div>
        </div>

        <!-- Hover Tooltip -->
        <div
          v-if="hoverIndex >= 0 && hoverItems.length > 0"
          class="p5-chart-tooltip"
          :style="tooltipStyle"
        >
          <div class="p5-tooltip-time tabular-nums">{{ hoverTimeLabel }}</div>
          <div
            v-for="item in hoverItems"
            :key="item.key"
            class="p5-tooltip-row"
          >
            <span class="p5-dot" :style="{ backgroundColor: item.color }" />
            <span class="p5-tooltip-name">{{ item.label }}</span>
            <span
              class="p5-tooltip-val tabular-nums"
              :class="{ 'is-timeout': item.isTimeout }"
            >
              {{ item.text }}
            </span>
          </div>
        </div>
      </template>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { formatLossValue, formatTimeShort } from '../utils/format.js';
import { lossGradient } from '../utils/probes.js';
import { useI18n } from '../composables/useI18n.js';

const { t, lang } = useI18n();

const PAD_L = 56;
const PAD_R = 14;
const PAD_T = 14;
const PAD_B = 26;

const props = defineProps({
  title: { type: String, required: true },
  badge: { type: String, default: 'DATA' },
  timestamps: { type: Array, default: () => [] },
  /**
   * series: Array<{
   *   key: string,
   *   label: string,
   *   color: string,
   *   values: Array<number | null | false | undefined>,
   *   latestDisplay?: string,
   *   latestIsTimeout?: boolean,
   * }>
   */
  series: { type: Array, default: () => [] },
  lossBands: { type: Array, default: () => [] },
  formatValue: { type: Function, default: (v) => String(v) },
  fixedMax: { type: Number, default: null },
  minCeiling: { type: Number, default: 10 },
  showDateOnAxis: { type: Boolean, default: false },
  triStateProbe: { type: Boolean, default: false },
  timeoutLabel: { type: String, default: 'Timeout' },
  emptyText: { type: String, default: 'No data' },
  height: { type: Number, default: 220 },
  fillArea: { type: Boolean, default: false },
});

const wrapEl = ref(null);
const svgWidth = ref(640);
const svgHeight = computed(() => props.height);
const plotBottom = computed(() => svgHeight.value - PAD_B);
const plotHeight = computed(() => Math.max(40, plotBottom.value - PAD_T));
const plotWidth = computed(() => Math.max(80, svgWidth.value - PAD_L - PAD_R));

const hiddenKeys = ref(new Set());
const hoverIndex = ref(-1);

let resizeObserver = null;

function measureWidth() {
  if (!wrapEl.value) return;
  const w = Math.floor(wrapEl.value.clientWidth);
  if (w > 120) svgWidth.value = w;
}

onMounted(() => {
  measureWidth();
  if (typeof ResizeObserver !== 'undefined' && wrapEl.value) {
    resizeObserver = new ResizeObserver(() => measureWidth());
    resizeObserver.observe(wrapEl.value);
  }
});

onBeforeUnmount(() => {
  if (resizeObserver) {
    resizeObserver.disconnect();
    resizeObserver = null;
  }
});

function toggleSeries(key) {
  const next = new Set(hiddenKeys.value);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  hiddenKeys.value = next;
}

const visibleSeries = computed(() =>
  props.series.filter((s) => !hiddenKeys.value.has(s.key))
);

const bands = computed(() => props.lossBands
  .filter(band => !hiddenKeys.value.has(band.key))
  .map(band => ({ ...band, background: lossGradient(band.values) })));

const yMax = computed(() => {
  if (props.fixedMax !== null && props.fixedMax > 0) {
    return props.fixedMax;
  }
  let max = 0;
  for (const s of visibleSeries.value) {
    for (const v of s.values) {
      if (typeof v === 'number' && Number.isFinite(v) && v > max) {
        max = v;
      }
    }
  }
  if (max <= 0) return props.minCeiling;
  return max * 1.12;
});

function indexToX(idx) {
  const n = props.timestamps.length;
  if (n <= 1) return PAD_L + plotWidth.value / 2;
  return PAD_L + (idx / (n - 1)) * plotWidth.value;
}

function valueToY(val) {
  const ratio = Math.max(0, Math.min(1, val / yMax.value));
  return plotBottom.value - ratio * plotHeight.value;
}

const yTicks = computed(() => {
  const steps = 4;
  const arr = [];
  for (let i = 0; i <= steps; i++) {
    const val = (yMax.value / steps) * i;
    arr.push({
      y: valueToY(val),
      label: props.formatValue(val),
    });
  }
  return arr;
});

const xTicks = computed(() => {
  const n = props.timestamps.length;
  if (n === 0) return [];
  // The first and last labels extend into the plot, so leave room on both ends.
  const tickWidth = props.showDateOnAxis ? 100 : 58;
  const tickCount = Math.min(5, n, Math.max(2, Math.floor(plotWidth.value / tickWidth)));
  const out = [];
  for (let i = 0; i < tickCount; i++) {
    const idx = tickCount === 1 ? 0 : Math.round((i / (tickCount - 1)) * (n - 1));
    out.push({
      x: indexToX(idx),
      label: formatTimeShort(props.timestamps[idx], props.showDateOnAxis),
      anchor: i === 0 ? 'start' : i === tickCount - 1 ? 'end' : 'middle',
    });
  }
  return out;
});

const renderedSeries = computed(() => {
  const n = props.timestamps.length;
  return visibleSeries.value.map((s) => {
    const linePaths = [];
    const areaPaths = [];
    const timeoutDots = [];
    let current = [];

    for (let i = 0; i < n; i++) {
      const raw = s.values[i];
      const x = indexToX(i);

      if (typeof raw === 'number' && Number.isFinite(raw)) {
        current.push({ x, y: valueToY(raw) });
      } else {
        if (current.length > 0) {
          linePaths.push(buildLine(current));
          if (props.fillArea) areaPaths.push(buildArea(current, plotBottom.value));
          current = [];
        }
        if (props.triStateProbe && raw === null) {
          timeoutDots.push({ x });
        }
      }
    }

    if (current.length > 0) {
      linePaths.push(buildLine(current));
      if (props.fillArea) areaPaths.push(buildArea(current, plotBottom.value));
    }

    return {
      key: s.key,
      color: s.color,
      linePaths,
      areaPaths,
      timeoutDots,
    };
  });
});

function buildLine(pts) {
  if (pts.length === 1) {
    const p = pts[0];
    return `M ${(p.x - 1).toFixed(1)} ${p.y.toFixed(1)} L ${(p.x + 1).toFixed(1)} ${p.y.toFixed(1)}`;
  }
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
}

function buildArea(pts, bottomY) {
  if (pts.length === 0) return '';
  const top = buildLine(pts);
  const last = pts[pts.length - 1];
  const first = pts[0];
  return `${top} L ${last.x.toFixed(1)} ${bottomY.toFixed(1)} L ${first.x.toFixed(1)} ${bottomY.toFixed(1)} Z`;
}

function updateHoverFromClientX(clientX) {
  if (!wrapEl.value || props.timestamps.length === 0) return;
  const rect = wrapEl.value.getBoundingClientRect();
  const relX = clientX - rect.left;
  if (relX < PAD_L || relX > svgWidth.value - PAD_R) {
    hoverIndex.value = -1;
    return;
  }
  const ratio = (relX - PAD_L) / plotWidth.value;
  const idx = Math.round(ratio * (props.timestamps.length - 1));
  hoverIndex.value = Math.max(0, Math.min(props.timestamps.length - 1, idx));
}

function onPointerMove(e) {
  updateHoverFromClientX(e.clientX);
}

function onTouchMove(e) {
  if (e.touches && e.touches[0]) {
    updateHoverFromClientX(e.touches[0].clientX);
  }
}

const hoverX = computed(() => {
  if (hoverIndex.value < 0 || props.timestamps.length === 0) return null;
  return indexToX(hoverIndex.value);
});

const hoverTimeLabel = computed(() => {
  if (hoverIndex.value < 0) return '';
  return formatTimeShort(props.timestamps[hoverIndex.value], true);
});

const hoverDots = computed(() => {
  if (hoverIndex.value < 0) return [];
  const out = [];
  for (const s of visibleSeries.value) {
    const val = s.values[hoverIndex.value];
    if (typeof val === 'number' && Number.isFinite(val)) {
      out.push({
        key: s.key,
        color: s.color,
        y: valueToY(val),
      });
    }
  }
  return out;
});

const hoverItems = computed(() => {
  if (hoverIndex.value < 0) return [];
  const out = [];
  for (const s of visibleSeries.value) {
    const val = s.values[hoverIndex.value];
    if (props.triStateProbe) {
      const loss = bands.value.find(band => band.key === s.key)?.values[hoverIndex.value];
      const lossLabel = formatLossValue(loss, lang.value);
      const reading = val === null ? props.timeoutLabel : typeof val === 'number' ? props.formatValue(val) : null;
      if (!reading && !lossLabel) continue;
      out.push({
        key: s.key,
        label: s.label,
        color: s.color,
        text: [reading, lossLabel].filter(Boolean).join(' · '),
        isTimeout: val === null || loss === null,
      });
      continue;
    }
    if (typeof val === 'number' && Number.isFinite(val)) {
      out.push({
        key: s.key,
        label: s.label,
        color: s.color,
        text: props.formatValue(val),
        isTimeout: false,
      });
    } else {
      out.push({
        key: s.key,
        label: s.label,
        color: s.color,
        text: '--',
        isTimeout: false,
      });
    }
  }
  return out;
});

const tooltipStyle = computed(() => {
  if (hoverX.value === null) return {};
  if (svgWidth.value < 380) {
    const width = Math.min(180, svgWidth.value);
    const left = hoverX.value > svgWidth.value / 2 ? 0 : svgWidth.value - width;
    return { top: '12px', width: width + 'px', left: left + 'px' };
  }
  const flipLeft = hoverX.value > svgWidth.value * 0.62;
  return flipLeft
    ? { right: `${Math.max(12, svgWidth.value - hoverX.value + 14)}px`, top: '12px' }
    : { left: `${Math.min(svgWidth.value - 180, hoverX.value + 14)}px`, top: '12px' };
});
</script>
