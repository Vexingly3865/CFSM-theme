<template>
  <section v-if="lines.length" class="p5-probes" :aria-label="t('network.title')" @pointerleave="hint = null">
    <div class="p5-probe-head">
      <span>{{ t('network.route') }}</span>
      <span><Activity :size="12" /> {{ t('ping') }}</span>
      <span><Signal :size="12" /> {{ t('loss') }}</span>
    </div>
    <div v-for="line in lines" :key="line.key" class="p5-probe-row">
      <b :title="line.label">{{ line.label }}</b>
      <div v-for="mode in modes" :key="mode" class="p5-probe-metric">
        <template v-if="line[mode]">
          <svg v-if="line[mode].samples.length" :viewBox="'0 0 ' + line[mode].samples.length * 10 + ' 12'"
            preserveAspectRatio="none" aria-hidden="true" :class="'is-' + mode"
            @pointermove="inspect($event, line, mode)" @pointerleave="hint = null">
            <path v-for="(path, tone) in line[mode].paths" :key="tone" :d="path" :fill="'var(--probe-' + tone + ')'" />
          </svg>
          <strong :class="'is-' + line[mode].tone">{{ line[mode].text }}</strong>
        </template>
        <span v-else class="p5-missing">—</span>
      </div>
    </div>
    <span v-if="hint" class="p5-probe-hint" :style="{ top: hint.y + 'px' }">{{ hint.text }}</span>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue';
import { Activity, Signal } from '@lucide/vue';
import { useI18n } from '../composables/useI18n.js';
import { buildProbeLines } from '../utils/probes.js';
import { formatTimeShort } from '../utils/format.js';

const props = defineProps({
  pingWindow: { type: Array, required: true },
  lossWindow: { type: Array, required: true },
  live: { type: Object, required: true },
  sysConfig: { type: Object, required: true },
});
const modes = ['ping', 'loss'];
const { t, lang } = useI18n();
const lines = computed(() => buildProbeLines(props.pingWindow, props.lossWindow, props.live, props.sysConfig, lang.value));
const hint = ref(null);

function inspect(event, line, mode) {
  if (event.pointerType === 'touch') return;
  const chart = event.currentTarget;
  const rect = chart.getBoundingClientRect();
  const points = line[mode].samples;
  const point = points[Math.floor((event.clientX - rect.left) / rect.width * points.length)];
  if (!point?.text) {
    hint.value = null;
    return;
  }
  hint.value = {
    y: rect.top - chart.closest('.p5-probes').getBoundingClientRect().top - 5,
    text: [point.ts && formatTimeShort(point.ts), line.label, t(mode), point.text].filter(Boolean).join(' · '),
  };
}
</script>
