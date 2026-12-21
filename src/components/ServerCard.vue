<template>
  <RouterLink class="p5-server-card" :class="[{ 'is-offline': !view.online }, 'is-' + layoutMode]" :to="detail">
    <div class="p5-card-sheet">
      <div class="p5-identity">
        <NodePortrait :character="character" />
        <div class="p5-identity-text">
          <div class="p5-badges">
            <span class="p5-status-pill" :class="view.online ? 'is-online' : 'is-offline'">
              <i class="p5-dot" />{{ view.online ? t('statusOnline') : t('statusOffline') }}
            </span>
            <span v-if="view.group" class="p5-card-group" :title="view.group">{{ view.group }}</span>
            <span v-if="priceText" class="p5-price" :title="priceHint">{{ priceText }}</span>
          </div>
          <div class="p5-card-title">
            <FlagOsIcon v-if="view.flagUrl" :src="view.flagUrl" :fallback-text="view.countryCode"
              :title="view.region || view.countryCode" variant="flag" />
            <h3 :title="view.name" :class="{ 'is-long': view.name.length > 16 }"><ServerName :name="view.name" /></h3>
          </div>
          <div class="p5-platform">
            <span v-if="view.osIcon || view.osName" class="p5-system" :title="view.osName">
              <FlagOsIcon v-if="view.osIcon" :src="view.osIcon" :fallback-text="view.osName" variant="os" />
              <span v-if="view.osName">{{ view.osLabel }}</span>
            </span>
            <span v-if="view.cpuCores">{{ view.cpuCores }}{{ t('cores') }}</span>
            <span v-if="view.ramTotal > 0">{{ formatMB(view.ramTotal) }}</span>
            <span v-if="view.gpus.length" :title="view.gpus.map(g => g.name).join(', ')">GPU ×{{ view.gpus.length }}</span>
          </div>
          <div v-if="layoutMode === 'compact' && expiryInfo" class="p5-compact-expiry tabular-nums" :class="expiryInfo.tone" :title="expiryHint">
            <CalendarClock />
            <span>{{ expiryInfo.date }}</span>
            <span v-if="expiryDaysText" class="p5-expiry-days">· {{ expiryDaysText }}</span>
            <RefreshCw v-if="view.autoRenewal" class="p5-expiry-auto" :aria-label="t('detail.autoRenew')" />
          </div>
        </div>
      </div>
      <div class="p5-gauges">
        <div v-for="gauge in gauges" :key="gauge.key" class="p5-gauge-row" :class="'is-' + gauge.key" :title="gauge.hint">
          <span><component :is="gauge.icon" />{{ t(gauge.key) }}</span>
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
      <div v-if="quota" class="p5-card-quota" :class="quotaLevel(quota.percent)" :title="quotaHint">
        <span class="p5-card-quota-tag"><Gauge />{{ t('quota.cardTitle') }}</span>
        <span class="p5-card-quota-reset tabular-nums">
          <template v-if="quota.nextResetMs">{{ t('quota.resetShortIn', { date: formatResetShort(quota.nextResetMs), n: quota.resetInDays }) }}</template>
          <template v-else>{{ t(quota.resetDay === 0 ? 'quota.noReset' : 'quota.unknown') }}</template>
        </span>
        <div v-if="quota.limit" class="p5-card-quota-bar">
          <div class="p5-bar-track">
            <div class="p5-bar-fill is-quota" :style="{ width: Math.min(100, Math.max(0, quota.percent)) + '%' }" />
          </div>
          <strong class="tabular-nums">{{ formatQuotaPercent(quota.percent, 0) }}</strong>
        </div>
        <span class="p5-card-quota-used tabular-nums">
          {{ t('quota.used') }} <b>{{ formatBytes(quota.used, 1) }}</b><template v-if="quota.limit"> / {{ formatBytes(quota.limit, 1) }}</template>
        </span>
        <span class="p5-card-quota-left tabular-nums">
          <template v-if="quota.overBy">{{ t('quota.over', { v: formatBytes(quota.overBy, 1) }) }}</template>
          <template v-else-if="quota.limit">{{ t('quota.leftShort') }} <b>{{ formatBytes(quota.remaining, 1) }}</b></template>
          <template v-else>{{ t('quota.unlimited') }}</template>
        </span>
      </div>
      <SparklineMini v-if="view.showProbes" :ping-window="view.pingWindow" :loss-window="view.lossWindow"
        :sys-config="view.probeConfig" :live="view.probes" />
      <div class="p5-card-meta" v-if="layoutMode === 'grid'">
        <span v-if="view.region" :title="view.region"><MapPin />{{ view.region }}</span>
        <span v-if="expiryInfo" class="p5-card-expiry tabular-nums" :class="expiryInfo.tone" :title="expiryHint">
          <CalendarClock />{{ expiryInfo.date }}<template v-if="expiryDaysText"> · {{ expiryDaysText }}</template>
          <RefreshCw v-if="view.autoRenewal" class="p5-expiry-auto" :aria-label="t('detail.autoRenew')" />
        </span>
        <span v-if="!view.region && !expiryInfo && !purchase">{{ t('nodeDetails') }}</span>
        <span v-if="purchase?.paidCny != null" class="p5-card-paid tabular-nums" :title="purchaseHint">{{ t('assets.paidBadge', { v: formatMoney(purchase.paidCny) }) }}</span>
        <span v-if="purchase?.amount" class="p5-card-premium tabular-nums" :class="purchase.amount > 0 ? 'is-surcharge' : 'is-discount'" :title="purchaseHint">
          {{ t(purchase.amount > 0 ? 'assets.premiumBadge' : 'assets.discountBadge', { v: signedMoney(purchase.amount) }) }}
        </span>
      </div>
      <span class="p5-open-detail" aria-hidden="true"><ArrowUpRight /></span>
    </div>
  </RouterLink>
</template>

<script setup>
import { computed } from 'vue';
import { ArrowUp, ArrowDown, ArrowUpRight, CalendarClock, Clock3, Cpu, Gauge, HardDrive, MapPin, MemoryStick, RefreshCw } from '@lucide/vue';
import FlagOsIcon from './FlagOsIcon.vue';
import ServerName from './ServerName.vue';
import NodePortrait from './NodePortrait.vue';
import SparklineMini from './SparklineMini.vue';
import { useI18n } from '../composables/useI18n.js';
import { useTheme } from '../composables/useTheme.js';
import { getApiBases } from '../utils/config.js';
import { getServerCharacter } from '../utils/serverCharacters.js';
import { assetKey, readEntry } from '../utils/assetLedger.js';
import { describeExpiry, formatMoney, signedMoney } from '../utils/billing.js';
import { formatBytes, formatMB, formatPercent, formatPrice, formatSpeed, formatUptime } from '../utils/format.js';
import { formatQuotaPercent, formatResetDate, formatResetShort, quotaLevel } from '../utils/traffic.js';

const props = defineProps({
  view: { type: Object, required: true },
  character: { type: Object, required: true },
  layoutMode: { type: String, default: 'grid' },
});
const { lang, t } = useI18n();
const { storedOptions } = useTheme();
const detail = computed(() => {
  const query = {};
  if (getApiBases().length > 1) query.base = String(props.view.baseIndex);
  if (props.character.id !== getServerCharacter(props.view.uid).id) query.thief = props.character.id;
  return { name: 'server-detail', params: { id: props.view.id }, query };
});
const priceText = computed(() => formatPrice(props.view.price, props.view.billingCycle, props.view.currency, lang.value));
const purchase = computed(() => {
  if (!props.view.allowPrice) return null;
  const premiums = storedOptions.value.costPremiums;
  const key = assetKey(props.view);
  return premiums && Object.hasOwn(premiums, key) ? readEntry(premiums[key]) : null;
});
const purchaseHint = computed(() => {
  const p = purchase.value;
  if (!p) return '';
  const parts = [];
  if (p.paidCny != null) parts.push(`${t('assets.paidShort')} ${formatMoney(p.paidCny)}${p.acquiredAt ? ` (${p.acquiredAt})` : ''}`);
  if (p.amount) parts.push(`${t('assets.premium')} ${signedMoney(p.amount)}`);
  return parts.join(' · ');
});
const priceHint = computed(() => [priceText.value, purchaseHint.value].filter(Boolean).join(' · '));
const expiryInfo = computed(() => describeExpiry(props.view.expireTime));
const expiryDaysText = computed(() => {
  const days = expiryInfo.value?.days;
  if (days == null) return '';
  if (days < 0) return t('assets.overdue', { n: -days });
  if (days === 0) return t('assets.today');
  return t('assets.days', { n: days });
});
const expiryHint = computed(() => {
  const info = expiryInfo.value;
  if (!info) return '';
  const parts = [`${t('detail.expireAt')} ${info.date}`];
  if (expiryDaysText.value) parts.push(expiryDaysText.value);
  if (props.view.autoRenewal) parts.push(t('detail.autoRenew'));
  return parts.join(' · ');
});
const quota = computed(() => (props.view.showTraffic ? props.view.trafficQuota : null));
const quotaHint = computed(() => {
  const q = quota.value;
  if (!q) return '';
  const reset = q.nextResetMs
    ? `${formatResetDate(q.nextResetMs)} (${t('quota.resetHint')})`
    : t(q.resetDay === 0 ? 'quota.noReset' : 'quota.unknown');
  const cap = q.limit
    ? `${formatBytes(q.used)} / ${formatBytes(q.limit)} · ${t('quota.remaining')} ${formatBytes(q.remaining)}`
    : `${formatBytes(q.used)} · ${t('quota.unlimited')}`;
  return `${t('quota.title')} (${t('quota.calc.' + q.calcType)}) · ${cap} · ${t('quota.reset')} ${reset}`;
});
const gauges = computed(() => {
  const v = props.view;
  return [
    { key: 'cpu', value: v.cpuUsage, icon: Cpu, hint: v.cpuModel },
    { key: 'ram', value: v.ramPercent, icon: MemoryStick, hint: formatMB(v.ramUsed) + ' / ' + formatMB(v.ramTotal) },
    { key: 'disk', value: v.diskPercent, icon: HardDrive, hint: formatMB(v.diskUsed) + ' / ' + formatMB(v.diskTotal) },
  ];
});
</script>
