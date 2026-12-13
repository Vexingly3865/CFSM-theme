<template>
  <section class="p5-book" :aria-label="a('edit')">
    <div class="p5-book-tabs" role="group" :aria-label="a('edit')">
      <button v-for="key in sections" :key="key" type="button" :aria-pressed="tab === key" @click="tab = key">
        {{ a(key) }}
      </button>
    </div>
    <fieldset :disabled="saving">
      <template v-if="tab === 'purchases'">
        <div class="p5-book-find">
          <input v-model="query" type="search" :aria-label="a('search')" :placeholder="a('search')" />
          <select v-if="selected" :value="selected.key" :aria-label="a('node')" @change="selectedKey = $event.target.value">
            <option v-for="row in filtered" :key="row.key" :value="row.key">
              {{ row.entry ? '● ' : '' }}{{ row.node.name }} · {{ row.node.id }}
            </option>
          </select>
        </div>
        <p v-if="!selected" class="p5-field-hint">{{ a('empty') }}</p>
        <template v-else>
          <div class="p5-book-node">
            <div>
              <b>{{ selected.node.name }}</b>
              <small>{{ formatPrice(selected.price, selected.node.billingCycle, selected.code, lang) || a('unset') }}
                <template v-if="selected.node.allowExpiry"> · {{ selected.node.expireTime || a('noExpiry') }}</template>
              </small>
            </div>
            <label class="p5-book-check">
              <input type="checkbox" :checked="selected.kind === 'ignored'" @change="toggleIgnore" />
              {{ a('ignore') }}
            </label>
          </div>
          <p v-if="selected.kind === 'ignored'" class="p5-field-hint">{{ a('ignoreNote') }}</p>
          <div class="p5-book-tabs is-mode">
            <button v-for="mode in ['paid', 'premium']" :key="mode" type="button"
              :disabled="mode === 'paid' && !selected.node.allowExpiry && selected.entry?.paidCny == null"
              :aria-pressed="input.mode === mode" @click="switchMode(mode)">
              {{ a(mode === 'paid' ? 'byPrice' : 'byPremium') }}
            </button>
          </div>
          <div class="p5-book-pair" :key="selected.key">
            <label>{{ input.mode === 'paid' ? a('paid') : a('premiumInput') }}
              <input type="text" :inputmode="input.mode === 'premium' ? 'text' : 'decimal'" autocomplete="off" placeholder="0.00"
                :value="input.value" @input="changeInput({ value: $event.target.value })" />
            </label>
            <label>{{ a('acquired') }}
              <input type="date" :value="input.date" :max="dateString(today)" @input="changeInput({ date: $event.target.value })" />
            </label>
          </div>
          <p v-if="problem" class="p5-error-inline" role="alert">{{ a(problem) }}</p>
          <div v-else class="p5-book-preview" aria-live="polite">
            <div v-if="selected.entry?.paidCny != null"><small>{{ a('basis') }}</small>
              <b>{{ formatMoney(selected.entry.paidCny - selected.entry.amount) }}</b>
            </div>
            <div><small>{{ a('premium') }}</small><b>{{ signedMoney(selected.premium) }}</b></div>
            <div><small>{{ a('premiumMonthly') }}</small>
              <b>{{ selected.amortMonths ? signedMoney(selected.premiumMonthly) : '—' }}</b>
            </div>
            <div><small>{{ a('effectiveMonthly') }}</small><b>{{ formatMoney(selected.effectiveMonthly) }}</b></div>
            <div v-if="selected.node.allowExpiry"><small>{{ a('actualRemaining') }}</small><b>{{ formatMoney(selected.actualRemaining) }}</b></div>
          </div>
          <p class="p5-field-hint">{{ a('basisNote') }}</p>
          <p class="p5-field-hint">{{ a('amortNote') }}</p>
          <div class="p5-book-tools">
            <button type="button" class="p5-book-link" :disabled="!input.value && !selected.entry"
              @click="changeInput({ value: '' })">{{ a('clear') }}</button>
            <button v-if="inputs.has(selected.key)" type="button" class="p5-book-link" @click="inputs.delete(selected.key)">
              {{ a('undo') }}
            </button>
          </div>
        </template>
      </template>
      <template v-else-if="tab === 'rates'">
        <b>{{ rateLabel }}</b>
        <p class="p5-field-hint">{{ a('rateNote', { date: RATE_DATE }) }}</p>
        <div class="p5-book-rates">
          <label v-for="code in codes" :key="code">1 {{ code }} = ¥
            <input type="text" inputmode="decimal" :placeholder="defaults[code]?.toFixed(6) || a('missingRate')"
              :value="overrides[code] ?? ''" @input="editRate(code, $event.target.value)" />
          </label>
        </div>
        <details class="p5-book-import">
          <summary>{{ a('import') }}</summary>
          <p class="p5-field-hint">{{ a('importNote') }}</p>
          <textarea v-model="json" :aria-label="a('import')" rows="3" spellcheck="false"
            placeholder='{"base":"USD","rates":{"CNY":7,"EUR":0.9}}' />
          <button class="p5-book-link" type="button" @click="applyImport">{{ a('useRates') }}</button>
          <small v-if="importMessage" role="status">{{ importMessage }}</small>
        </details>
        <button type="button" class="p5-book-link" @click="overrides = {}; ratesTouched = true; importMessage = ''">
          {{ a('resetRates') }}
        </button>
      </template>
      <div v-else class="p5-book-prefs">
        <label class="p5-book-check"><input type="checkbox" v-model="prefs.showCostSummary" />{{ a('publish') }}</label>
        <label class="p5-book-check"><input type="checkbox" v-model="prefs.showAssetOverview" />{{ a('overview') }}</label>
        <label class="p5-book-check" v-if="report.hasPrice"><input type="checkbox" v-model="prefs.showAssetRating" />{{ a('rating') }}</label>
        <label v-if="report.hasExpiry">{{ a('noticeDays') }}
          <input v-model.number="prefs.renewalReminderDays" type="number" min="0" max="60" step="1" />
        </label>
        <label v-if="report.hasPrice">{{ a('ignoredList') }}
          <textarea v-model="ignoredText" rows="3" :placeholder="a('ignoredHint')" />
        </label>
      </div>
    </fieldset>
    <footer>
      <p v-if="error || invalid" role="alert" class="p5-error-inline">{{ error || invalid }}</p>
      <p class="p5-field-hint">{{ a('publicNote') }}</p>
      <div class="p5-book-actions">
        <button class="p5-btn p5-btn-ghost" type="button" :disabled="saving" @click="emit('back')">{{ a('cancel') }}</button>
        <button class="p5-btn p5-btn-primary" type="button" :disabled="saving || !!invalid || !dirty" @click="save">
          <Check :size="16" />{{ saving ? t('drawer.saving') : a('save') }}
        </button>
      </div>
    </footer>
  </section>
</template>

<script setup>
import { computed, reactive, ref } from 'vue';
import { Check } from '@lucide/vue';
import { useTheme } from '../composables/useTheme.js';
import { useI18n } from '../composables/useI18n.js';
import { dateString, formatMoney, formatPrice, signedMoney } from '../utils/billing.js';
import { effectiveRates, importRates, RATE_DATE, validRate } from '../utils/assetRates.js';
import { ignoreList, matchesNode, purchasePreview, summarizeAssets } from '../utils/assetLedger.js';

const props = defineProps({ nodes: Array, report: Object, today: Number, start: String, automaticRates: Object, rateLabel: String });
const emit = defineEmits(['back', 'saved', 'saving']);
const { storedOptions, persistAssetOptions } = useTheme();
const { lang, t } = useI18n();
const a = (key, params) => t('assets.' + key, params);
const original = storedOptions.value;
const sections = props.report.hasPrice ? ['purchases', 'rates', 'preferences'] : ['preferences'];
const tab = ref(sections[0]);
const selectedKey = ref(props.start);
const query = ref('');
const inputs = reactive(new Map());
const modes = reactive(new Map());
const ignoredText = ref(ignoreList(original.costIgnoredNodes).join('\n'));
const ignored = computed(() => ignoreList(ignoredText.value));
const defaults = computed(() => effectiveRates({}, props.automaticRates));
const overrides = ref({ ...original.p5AssetRates });
const rates = computed(() => effectiveRates(overrides.value, props.automaticRates));
const ratesTouched = ref(false);
const json = ref('');
const importMessage = ref('');
const error = ref('');
const saving = ref(false);
const initial = {
  showCostSummary: original.showCostSummary !== false,
  showAssetOverview: original.showAssetOverview !== false,
  showAssetRating: original.showAssetRating !== false,
  renewalReminderDays: original.renewalReminderDays ?? 7,
};
const prefs = reactive({ ...initial });
const codes = computed(() => [...new Set([
  ...props.report.rows.filter(r => r.node.allowPrice).map(r => r.code),
  'USD', 'EUR', 'HKD', 'GBP', 'JPY', ...Object.keys(overrides.value),
])].filter(c => c !== 'CNY' && /^[A-Z]{3}$/.test(c)));

function editRate(code, value) {
  ratesTouched.value = true;
  if (!value.trim()) delete overrides.value[code];
  else overrides.value[code] = value;
}
function applyImport() {
  try {
    const parsed = importRates(json.value);
    overrides.value = { ...overrides.value, ...parsed };
    ratesTouched.value = true;
    json.value = '';
    importMessage.value = a('imported', { n: Object.keys(parsed).length });
  } catch {
    importMessage.value = a('invalidRates');
  }
}

const changes = computed(() => {
  const premiums = new Map(Object.entries(storedOptions.value.costPremiums ?? {}));
  const problems = new Map();
  for (const row of props.report.rows) {
    if (!inputs.has(row.key) || !row.node.allowPrice) continue;
    const preview = purchasePreview(row.node, inputs.get(row.key), row.entry, rates.value, props.today);
    if (preview.error) problems.set(row.key, { name: row.node.name, reason: preview.error });
    else if (preview.entry) premiums.set(row.key, preview.entry);
    else premiums.delete(row.key);
  }
  return { costPremiums: Object.fromEntries(premiums), problems };
});
const previewRows = computed(() => summarizeAssets(props.nodes, props.today, {
  costPremiums: changes.value.costPremiums, costIgnoredNodes: ignored.value, p5AssetRates: overrides.value,
}, props.automaticRates).rows);
const filtered = computed(() => {
  const q = query.value.trim().toLowerCase();
  return previewRows.value.filter(({ node }) => node.allowPrice &&
    [node.name, node.id, node.group, node.region].some(v => String(v ?? '').toLowerCase().includes(q)));
});
const selected = computed(() => filtered.value.find(r => r.key === selectedKey.value) || filtered.value[0]);
const problem = computed(() => changes.value.problems.get(selected.value?.key)?.reason);
const input = computed(() => {
  const row = selected.value;
  if (!row) return {};
  const draft = inputs.get(row.key);
  const manual = row.entry ? row.entry.paidCny == null : row.priceCny == null || !row.node.allowExpiry;
  const mode = modes.get(row.key) ?? draft?.mode ?? (manual ? 'premium' : 'paid');
  if (draft?.mode === mode) return draft;
  return {
    mode,
    value: String((mode === 'paid' ? row.entry?.paidCny : row.entry?.amount) ?? ''),
    date: draft?.date ?? (row.entry ? row.entry.acquiredAt || '' : dateString(props.today)),
  };
});
function changeInput(change) {
  inputs.set(selected.value.key, { ...input.value, ...change });
}
function switchMode(mode) {
  modes.set(selected.value.key, mode);
}
function toggleIgnore() {
  const { node, key, kind } = selected.value;
  const list = kind === 'ignored' ? ignored.value.filter(id => !matchesNode(node, id)) : [...ignored.value, key];
  ignoredText.value = list.join('\n');
}

const patch = computed(() => {
  const result = {};
  if (inputs.size) result.costPremiums = changes.value.costPremiums;
  if (ignoredText.value !== ignoreList(original.costIgnoredNodes).join('\n')) result.costIgnoredNodes = ignored.value;
  if (ratesTouched.value) {
    result.p5AssetRates = Object.fromEntries(Object.entries(overrides.value).map(([k, v]) => [k, Number(v)]));
    result.p5AssetRateDate = Object.keys(result.p5AssetRates).length ? dateString(props.today) : '';
  }
  for (const key in prefs) if (prefs[key] !== initial[key]) result[key] = prefs[key];
  return result;
});
const dirty = computed(() => Object.keys(patch.value).length > 0);
const invalid = computed(() => {
  const days = prefs.renewalReminderDays;
  if (!Number.isInteger(days) || days < 0 || days > 60) return a('invalidDays');
  if (ratesTouched.value && Object.values(overrides.value).some(v => !validRate(v))) return a('invalidRates');
  const issue = changes.value.problems.values().next().value;
  return issue ? issue.name + ' · ' + a(issue.reason) : '';
});
async function save() {
  if (saving.value || invalid.value || !dirty.value) return;
  saving.value = true;
  emit('saving', true);
  error.value = '';
  try {
    await persistAssetOptions(patch.value);
    emit('saved');
  } catch (err) {
    error.value = err?.message || a('saveError');
  } finally {
    saving.value = false;
    emit('saving', false);
  }
}
</script>
