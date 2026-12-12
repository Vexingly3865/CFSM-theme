<template>
  <RouterLink class="p5-server-card" :class="[{ 'is-offline': !view.online, 'with-art': showCharacterArt }, 'is-' + layoutMode]" :to="detail">
    <div class="p5-identity">
      <div v-if="showCharacterArt" class="p5-card-cover" aria-hidden="true">
        <CharacterArt :character="character" />
      </div>
      <div class="p5-identity-text">
        <div class="p5-badges">
          <span class="p5-status-pill" :class="view.online ? 'is-online' : 'is-offline'">
            <i class="p5-dot" />{{ view.online ? t('statusOnline') : t('statusOffline') }}
          </span>
          <span v-if="view.group" class="p5-card-group" :title="view.group">{{ view.group }}</span>
          <span v-if="priceText" class="p5-price" :title="priceText">{{ priceText }}</span>
        </div>
        <div class="p5-card-title">
          <FlagOsIcon v-if="view.flagUrl" :src="view.flagUrl" :fallback-text="view.countryCode"
            :title="view.region || view.countryCode" variant="flag" />
          <h3 :title="view.name" :class="{ 'is-long': view.name.length > 16 }"><ServerName :name="view.name" /></h3>
        </div>
        <div class="p5-platform">
          <FlagOsIcon v-if="view.osIcon" :src="view.osIcon" :fallback-text="view.osName" variant="os" />
          <span v-if="view.osName" :title="view.osName">{{ view.osLabel }}</span>
          <span v-if="view.cpuCores">{{ view.cpuCores }}{{ t('cores') }}</span>
          <span v-if="view.ramTotal > 0">{{ formatMB(view.ramTotal) }}</span>
          <span v-if="showGpuBadges && view.gpus.length" :title="view.gpus.map(g => g.name).join(', ')">GPU ×{{ view.gpus.length }}</span>
        </div>
      </div>
    </div>
    <div class="p5-gauges">
      <div v-for="gauge in gauges" :key="gauge.key" class="p5-gauge-row" :class="'is-' + gauge.key" :title="gauge.hint">
        <component :is="gauge.icon" /><span>{{ t(gauge.key) }}</span>
        <div class="p5-bar-track"><div class="p5-bar-fill" :style="{ width: Math.min(100, Math.max(0, gauge.value)) + '%' }" /></div>
        <strong>{{ formatPercent(gauge.value, 1) }}</strong>
      </div>
    </div>
    <div class="p5-traffic">
      <div class="p5-direction" :title="t('charts.upload')">
        <ArrowUp /><strong>{{ formatSpeed(view.netOut) }}</strong>
        <span v-if="view.showTraffic">{{ formatBytes(view.totalOut, 1) }}</span>
      </div>
      <div class="p5-direction" :title="t('charts.download')">
        <ArrowDown /><strong>{{ formatSpeed(view.netIn) }}</strong>
        <span v-if="view.showTraffic">{{ formatBytes(view.totalIn, 1) }}</span>
      </div>
      <div class="p5-direction" :title="t('uptime')">
        <Clock3 /><strong>{{ formatUptime(view.uptime, lang) }}</strong>
        <span>{{ t('load') }} {{ view.load1 !== null ? view.load1.toFixed(2) : '–' }}</span>
      </div>
    </div>
    <SparklineMini v-if="canRenderSparkline" :ping-window="view.pingWindow" :loss-window="view.lossWindow"
      :sys-config="sysConfig" :lang="lang" />
    <div class="p5-card-meta" v-if="view.ipv4 || view.ipv6 || view.swapTotal || view.region">
      <span v-if="view.region"><MapPin />{{ view.region }}</span>
      <span v-if="view.ipv4">IPv4</span><span v-if="view.ipv6">IPv6</span>
      <span v-if="view.swapTotal">Swap {{ formatPercent(view.swapPercent, 0) }}</span>
      <ArrowUpRight class="p5-open-detail" />
    </div>
  </RouterLink>
</template>

<script setup>
import { computed } from 'vue';
import { ArrowUp, ArrowDown, ArrowUpRight, Clock3, Cpu, HardDrive, MapPin, MemoryStick } from '@lucide/vue';
import FlagOsIcon from './FlagOsIcon.vue';
import ServerName from './ServerName.vue';
import CharacterArt from './CharacterArt.vue';
import SparklineMini from './SparklineMini.vue';
import { useI18n } from '../composables/useI18n.js';
import { getApiBases } from '../utils/config.js';
import { getServerCharacter } from '../utils/serverCharacters.js';
import { formatBytes, formatMB, formatPercent, formatPrice, formatSpeed, formatUptime } from '../utils/format.js';

const props = defineProps({
  view: { type: Object, required: true },
  character: { type: Object, required: true },
  sysConfig: { type: Object, required: true },
  layoutMode: { type: String, default: 'grid' },
  showSparklines: Boolean,
  showGpuBadges: Boolean,
  showCharacterArt: Boolean,
});
const { lang, t } = useI18n();
const detail = computed(() => {
  const query = {};
  if (getApiBases().length > 1) query.base = String(props.view.baseIndex);
  if (props.character.id !== getServerCharacter(props.view.uid).id) query.thief = props.character.id;
  return { name: 'server-detail', params: { id: props.view.id }, query };
});
const priceText = computed(() => formatPrice(props.view.price, props.view.billingCycle, props.view.currency, lang.value));
const gauges = computed(() => {
  const v = props.view;
  return [
    { key: 'cpu', value: v.cpuUsage, icon: Cpu, hint: v.cpuModel },
    { key: 'ram', value: v.ramPercent, icon: MemoryStick, hint: formatMB(v.ramUsed) + ' / ' + formatMB(v.ramTotal) },
    { key: 'disk', value: v.diskPercent, icon: HardDrive, hint: formatMB(v.diskUsed) + ' / ' + formatMB(v.diskTotal) },
  ];
});
const canRenderSparkline = computed(() => props.showSparklines && props.view.showProbes &&
  (props.view.pingWindow.length > 0 || props.view.lossWindow.length > 0));
</script>
