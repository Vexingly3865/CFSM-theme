<template>
  <section v-if="admin" class="p5-assets" :aria-label="a('title')">
    <button v-if="storedOptions.showAssetOverview !== false" type="button"
      class="p5-asset-strip" aria-haspopup="dialog" @click="showDetails">
      <span class="p5-asset-identity">
        <span class="p5-wallet"><Wallet :size="21" /></span>
        <span><b>{{ a('title') }}</b><small>{{ a('count', { n: nodes.length }) }} {{ rating }}</small></span>
      </span>
      <span v-if="report.hasPrice && (report.totals.length || report.hasPremium)" class="p5-asset-totals">
        <span v-for="metric in headline" :key="metric" class="p5-balance">
          <small>{{ a(metric) }}</small><strong>{{ formatMoney(report.summary[metric]) }}</strong>
        </span>
      </span>
      <span v-else class="p5-asset-empty">{{ emptyMessage }}</span>
      <span v-if="upcoming || expired || report.missing" class="p5-renewals">
        <span v-if="expired" class="is-overdue">{{ a('past', { n: expired }) }}</span>
        <span v-if="upcoming">{{ a('upcoming', { n: upcoming, days: noticeDays }) }}</span>
        <span v-if="report.missing">{{ a('missing', { n: report.missing }) }}</span>
      </span>
      <span class="p5-asset-open">{{ a('details') }} <ArrowUpRight :size="16" /></span>
    </button>
    <button v-else type="button" class="p5-asset-compact" aria-haspopup="dialog" @click="showDetails">
      <Wallet :size="18" /> {{ a('details') }}
    </button>

    <dialog ref="panel" class="p5-picker p5-ledger" :class="{ 'is-editing': editing }" aria-labelledby="ledger-title"
      @cancel.prevent="back" @click.self="!editing && back()">
      <div v-if="expanded" class="p5-ledger-body">
        <header>
          <div>
            <div class="p5-drawer-kicker">PHANTOM LEDGER</div>
            <h2 id="ledger-title">{{ a(editing ? 'edit' : 'details') }}</h2>
          </div>
          <div class="p5-ledger-actions">
            <button v-if="!editing && admin" type="button" class="p5-ledger-edit" :disabled="loading" @click="edit()">
              <PencilLine :size="15" />{{ a('edit') }}
            </button>
            <button v-if="!editing && report.hasPrice" type="button" class="p5-icon-btn p5-rate-refresh" :disabled="loading"
              :aria-busy="loading" :aria-label="a('refresh')" :title="a('refresh')" @click="recalculate">
              <RefreshCw :size="15" />
            </button>
            <button type="button" class="p5-icon-btn" :aria-label="editing ? a('cancel') : t('drawer.close')" :disabled="saving" @click="back">
              <X :size="18" />
            </button>
          </div>
        </header>

        <AssetEditor v-if="editing && admin" :nodes="nodes" :report="report" :today="today" :start="startKey"
          :automatic-rates="automatic" :rate-label="rateLabel"
          @back="back" @saving="saving = $event" @saved="saved" />
        <template v-else>
          <p v-if="status" class="p5-asset-status" role="status">{{ status }}</p>
          <div v-if="report.hasPrice" class="p5-ledger-totals">
            <div class="p5-ledger-summary">
              <div v-if="report.hasBalance" class="p5-total-lead">
                <small>{{ a('remaining') }} · CNY</small><strong>{{ formatMoney(report.summary.remaining) }}</strong>
              </div>
              <div v-for="field in summaryKeys" :key="field" :class="tone(field, report.summary[field])">
                <small>{{ a(field === 'premium' ? 'premiumTotal' : field) }}</small><strong>{{ money(field, report.summary[field]) }}</strong>
              </div>
            </div>
            <p v-if="report.missing" class="p5-field-hint">{{ a('partial', { n: report.missing }) }}</p>
          </div>

          <details v-if="report.hasPrice" class="p5-ledger-fx">
            <summary>{{ a('rates') }} · <b :class="{ 'is-overdue': rateWarning }">{{ rateLabel }}</b> <span>{{ a('original') }}</span></summary>
            <p v-if="storedOptions.p5AssetRateDate" class="p5-field-hint">{{ a('updated', { date: storedOptions.p5AssetRateDate }) }}</p>
            <div class="p5-rate-quotes">
              <span v-for="code in codes" :key="code">1 {{ code }} = {{ report.rates[code] ? '¥' + Number(report.rates[code].toPrecision(6)) : a('missingRate') }}
                <b v-if="storedOptions.p5AssetRates?.[code]">{{ a('manual') }}</b>
              </span>
            </div>
            <div v-for="sum in report.totals" :key="sum.code" class="p5-native-totals">
              <b>{{ sum.code }}</b>
              <span v-for="field in baseKeys" :key="field"><small>{{ a(field) }}</small>{{ formatMoney(sum[field], sum.unit) }}</span>
            </div>
            <p class="p5-field-hint">{{ a('note') }} {{ a('rateNote', { date: RATE_DATE }) }}</p>
          </details>

          <div class="p5-ledger-order">
            <label><Search :size="14" /><input v-model="query" type="search" :aria-label="a('search')" :placeholder="a('search')" /></label>
            <button v-if="due.length" type="button" :aria-pressed="dueOnly" @click="dueOnly = !dueOnly">
              <CalendarClock :size="14" />{{ a('due', { n: due.length }) }}
            </button>
            <div class="p5-order-fields">
              <select v-model="order" :aria-label="a('order')" @change="ascending = ['weight','node','expiry'].includes(order)">
                <option v-for="key in sortKeys" :key="key" :value="key">{{ a(key === 'priceCny' ? 'price' : key) }}</option>
              </select>
              <button type="button" :aria-label="a(ascending ? 'descending' : 'ascending')" @click="ascending = !ascending">
                <ArrowUpNarrowWide v-if="ascending" :size="16" /><ArrowDownWideNarrow v-else :size="16" />
              </button>
            </div>
          </div>
          <ul class="p5-ledger-list">
            <li v-for="row in sortedRows" :key="row.node.uid">
              <div class="p5-row-title">
                <div class="p5-ledger-node">
                  <FlagOsIcon v-if="row.node.flagUrl" :src="row.node.flagUrl" :fallback-text="row.node.countryCode" variant="flag" />
                  <div>
                    <b><ServerName :name="row.node.name" /></b>
                    <small>{{ [row.node.group, row.node.region].filter(Boolean).join(' · ') }}</small>
                  </div>
                  <button v-if="admin && row.node.allowPrice" type="button" class="p5-edit-row" :disabled="loading"
                    :aria-label="a('editNode', { name: row.node.name })" @click="edit(row.key)"><PencilLine :size="14" /></button>
                </div>
                <div v-if="row.node.allowExpiry" class="p5-ledger-expiry">
                  <small>
                    <RefreshCw v-if="row.node.autoRenewal" :size="11" :aria-label="a('auto')" :title="a('auto')" />
                    {{ row.expiry == null ? a('noExpiry') : dateString(row.expiry) }}
                  </small>
                  <b v-if="row.days != null" :class="{ 'is-overdue': row.days < 0, 'is-due': row.days >= 0 && row.days <= 7 }">
                    {{ row.days < 0 ? a('overdue', { n: -row.days }) : row.days === 0 ? a('today') : a('days', { n: row.days }) }}
                  </b>
                </div>
              </div>
              <div v-if="row.node.allowPrice" class="p5-row-values">
                <div>
                  <small>{{ a('price') }}</small>
                  <b>{{ formatPrice(row.price, row.node.billingCycle, row.code, lang) || a('unset') }}</b>
                  <small v-if="row.kind === 'ignored' || row.kind === 'missingRate'" class="is-overdue">{{ a(row.kind) }}</small>
                  <small v-else-if="row.priceCny && row.code !== 'CNY'">≈ {{ formatMoney(row.priceCny) }}</small>
                </div>
                <div v-if="row.entry?.paidCny != null">
                  <small>{{ a('paidShort') }}</small>
                  <b>{{ formatMoney(row.entry.paidCny) }}</b>
                  <small v-if="row.entry.acquiredAt">{{ row.entry.acquiredAt }}</small>
                </div>
                <div v-for="field in rowFields(row)" :key="field" :class="tone(field, row[field])">
                  <small>{{ a(field) }}</small><b>{{ field === 'premiumMonthly' && !row.amortMonths ? '—' : money(field, row[field]) }}</b>
                  <small v-if="field === 'premiumMonthly' && row.amortMonths">{{ a('months', { n: +row.amortMonths.toFixed(2) }) }}</small>
                </div>
              </div>
              <div v-if="active.includes(row)" class="p5-row-alert">
                <span>{{ row.node.autoRenewal ? a('auto') : a('notice') }}</span>
                <button type="button" @click="mute(row, false)">{{ a('snooze') }}</button>
                <button type="button" @click="mute(row, true)">{{ a('dismiss') }}</button>
              </div>
            </li>
          </ul>
          <p v-if="!sortedRows.length" class="p5-field-hint">{{ a('empty') }}</p>
          <p v-if="report.hasPremium" class="p5-field-hint">{{ a('premiumNote') }} {{ a('amortNote') }}</p>
          <button v-if="report.hasExpiry && noticeDays" class="p5-book-link" type="button" @click="restore">{{ a('restore') }}</button>
        </template>
      </div>
    </dialog>
  </section>
</template>

<script setup>
import { computed, inject, nextTick, onActivated, onBeforeUnmount, onDeactivated, onMounted, ref, watch, watchEffect } from 'vue';
import { ArrowDownWideNarrow, ArrowUpNarrowWide, ArrowUpRight, CalendarClock, PencilLine, RefreshCw, Search, Wallet, X } from '@lucide/vue';
import { calendarDay, dateString, formatMoney, formatPrice, signedMoney } from '../utils/billing.js';
import { RATE_DATE } from '../utils/assetRates.js';
import { sortAssets, summarizeAssets } from '../utils/assetLedger.js';
import { useI18n } from '../composables/useI18n.js';
import { useConfig } from '../composables/useConfig.js';
import { useTheme } from '../composables/useTheme.js';
import { useRenewals } from '../composables/useRenewals.js';
import { useAssetRates } from '../composables/useAssetRates.js';
import AssetEditor from './AssetEditor.vue';
import FlagOsIcon from './FlagOsIcon.vue';
import ServerName from './ServerName.vue';

const props = defineProps({ nodes: { type: Array, required: true } });
const { lang, t } = useI18n();
const { sysConfig } = useConfig();
const { storedOptions } = useTheme();
const a = (key, params) => t('assets.' + key, params);
const admin = computed(() => sysConfig.authorization === true);
const today = ref(calendarDay());
const panel = ref(null);
const expanded = ref(false);
const editing = ref(false);
const saving = ref(false);
const status = ref('');
const startKey = ref('');
const suspended = inject('turnstileVisible', ref(false));
const ratesEnabled = computed(() => admin.value && props.nodes.some(node => node.allowPrice));
const { automatic, entry, source, loading, update } = useAssetRates(ratesEnabled, editing);
const report = computed(() => summarizeAssets(props.nodes, today.value, storedOptions.value, automatic.value));
const { days: noticeDays, due, active, expired, upcoming, mute, restore, refresh } = useRenewals(report, storedOptions);
const rateWarning = computed(() => !loading.value && ['offline', 'stale'].includes(source.value));
watch(source, value => {
  if (value === 'stale' || value === 'offline') status.value = '';
});
const rateLabel = computed(() => {
  if (loading.value) return a('loadingRates');
  if (!entry.value) return a('offlineRates', { date: RATE_DATE });
  const date = entry.value.date || dateString(calendarDay(new Date(entry.value.time)));
  const key = source.value === 'stale' ? 'staleRates' : source.value === 'cache' ? 'cachedRates' : 'onlineRates';
  return a(key, { date });
});
const codes = computed(() => [...new Set([
  ...report.value.totals.map(sum => sum.code), 'USD', 'HKD', 'EUR', 'GBP', 'JPY',
])].filter(code => code !== 'CNY'));
const rating = computed(() => {
  if (!report.value.hasBalance || !report.value.totals.length || storedOptions.value.showAssetRating === false) return '';
  const value = report.value.summary.remaining;
  const level = [500, 1500, 3000].filter(v => value > v).length;
  const labels = String(storedOptions.value.assetRatingLabels || '').split(',');
  return ' · ' + (labels[level]?.trim() || a('levels').split(',')[level]);
});
const emptyMessage = computed(() => {
  if (report.value.rows.every(row => row.kind === 'free')) return a('free');
  const next = report.value.rows.filter(r => r.days != null && r.days >= 0).sort((a, b) => a.days - b.days)[0];
  return next ? a('next', { date: dateString(next.expiry) }) : a('pending');
});
const baseKeys = computed(() => [...(report.value.hasBalance ? ['remaining'] : []), 'monthly', 'yearly']);
const headline = computed(() => report.value.hasPremium
  ? [...(report.value.hasBalance ? ['actualRemaining'] : []), 'effectiveMonthly', 'yearly'] : baseKeys.value);
const summaryKeys = computed(() => [
  'monthly', 'yearly', ...(report.value.hasPremium ? [
    'premium', 'premiumMonthly', 'effectiveMonthly', ...(report.value.hasBalance ? ['unamortized', 'actualRemaining'] : []),
  ] : []),
]);
const signed = new Set(['premium', 'premiumMonthly', 'unamortized']);
const money = (key, value) => signed.has(key) ? signedMoney(value) : formatMoney(value);
const tone = (key, value) => signed.has(key) && value ? (value > 0 ? 'is-surcharge' : 'is-discount') : '';

function rowFields(row) {
  if (row.kind === 'ignored') return [];
  const fields = ['monthly'];
  if (row.node.allowExpiry) fields.push('remaining');
  if (row.premium) {
    fields.push('premium', 'premiumMonthly', 'effectiveMonthly');
    if (row.node.allowExpiry) fields.push('unamortized', 'actualRemaining');
  } else if (row.entry) {
    fields.push('premium');
  }
  return fields;
}
const query = ref('');
const dueOnly = ref(false);
const order = ref('weight');
const ascending = ref(true);
const sortKeys = computed(() => [
  'weight', 'node', ...(report.value.hasExpiry ? ['expiry'] : []),
  ...(report.value.hasPrice ? ['priceCny', 'monthly'] : []),
  ...(report.value.hasBalance ? ['remaining'] : []),
  ...(report.value.hasPremium ? ['premium', 'premiumMonthly', 'effectiveMonthly'] : []),
]);
const sortedRows = computed(() => {
  const q = query.value.trim().toLowerCase();
  const rows = dueOnly.value ? due.value : report.value.rows;
  const matches = rows.filter(({ node }) => [node.name, node.id, node.region, node.group]
    .some(v => String(v ?? '').toLowerCase().includes(q)));
  return sortAssets(matches, sortKeys.value.includes(order.value) ? order.value : 'weight', ascending.value, lang.value);
});

async function recalculate() {
  today.value = calendarDay();
  refresh();
  status.value = '';
  const result = await update(true);
  if (result === 'online') {
    const time = new Date().toLocaleTimeString(lang.value, { hourCycle: 'h23' });
    status.value = a('recalculated', { time });
  }
}
function showDetails() {
  today.value = calendarDay();
  refresh();
  status.value = '';
  expanded.value = true;
  update();
}
function edit(key = '') {
  startKey.value = key;
  status.value = '';
  editing.value = true;
  nextTick(() => { if (panel.value) panel.value.scrollTop = 0; });
}
function back() {
  if (saving.value) return;
  if (editing.value) editing.value = false;
  else expanded.value = false;
}
function saved() {
  editing.value = false;
  status.value = a('saved');
  if (panel.value) panel.value.scrollTop = 0;
}
// The verification widget must be above native dialogs even during a save.
watchEffect(() => {
  if (!expanded.value || suspended.value) panel.value?.close();
  else if (panel.value && !panel.value.open) panel.value.showModal();
}, { flush: 'post' });

let rollover;
function refreshDate() {
  clearTimeout(rollover);
  const now = new Date();
  today.value = calendarDay(now);
  rollover = setTimeout(refreshDate, new Date(now).setHours(24, 0, 0, 0) - now.getTime());
}
onMounted(refreshDate);
onActivated(refreshDate);
onBeforeUnmount(() => clearTimeout(rollover));
onDeactivated(() => {
  clearTimeout(rollover);
  expanded.value = false;
  editing.value = false;
  panel.value?.close();
});
</script>
