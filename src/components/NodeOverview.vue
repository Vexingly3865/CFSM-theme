<template>
  <section class="p5-overview" :aria-label="t('overview')">
    <h2 :aria-label="t('overview')">
      <ThemeEmblem sticker />
      <span>{{ t('overviewSubject') }}</span><em>{{ t('overviewTitle') }}</em>
    </h2>
    <div class="p5-summary" :class="{ 'has-hundreds': stats.total >= 100 }" role="group" :aria-label="t('statusFilter')">
      <button v-for="metric in metrics" :key="metric.id" type="button"
        :class="['is-' + metric.id, { 'is-selected': selected === metric.id }]"
        :aria-pressed="selected === metric.id" @click="$emit('filter', metric.id === selected ? 'total' : metric.id)">
        <strong>{{ loading ? '–' : String(stats[metric.id]).padStart(2, '0') }}</strong>
        <span><component :is="metric.icon" aria-hidden="true" />{{ t(metric.label) }}</span>
      </button>
    </div>
  </section>
</template>

<script setup>
import { Server, Radio, WifiOff } from '@lucide/vue';
import ThemeEmblem from './ThemeEmblem.vue';
import { useI18n } from '../composables/useI18n.js';

defineProps({
  stats: { type: Object, required: true },
  loading: Boolean,
  selected: { type: String, required: true },
});
defineEmits(['filter']);
const metrics = [
  { id: 'total', label: 'totalNodes', icon: Server },
  { id: 'online', label: 'onlineNodes', icon: Radio },
  { id: 'offline', label: 'offlineNodes', icon: WifiOff },
];
const { t } = useI18n();
</script>
