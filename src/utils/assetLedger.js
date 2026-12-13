import { DAY, amount, calendarDay, cycleDays, cycleMonths, dateString, parseDay, priceValue } from './billing.js';
import { currencyCode, currencySymbol, effectiveRates } from './assetRates.js';

const LONG_TERM = 36500;
const rounded = n => Math.round(n * 100) / 100;
const positive = n => n != null && n >= 0;

export function assetKey(node) {
  // LuminaPlus uses the unqualified CFSM server id on the primary site.
  return node.baseIndex ? 'site' + node.baseIndex + ':' + node.id : String(node.id);
}

export function ignoreList(values) {
  const list = Array.isArray(values) ? values : String(values ?? '').split(/[\n,，;；]/);
  return [...new Set(list.map(v => String(v).trim()).filter(Boolean))];
}

export function matchesNode(node, key) {
  const ids = node.baseIndex ? [assetKey(node)] : [node.id, node.name, node.uid];
  return ids.some(id => String(id).trim().toLowerCase() === key.toLowerCase());
}

export function readEntry(value) {
  const object = value !== null && typeof value === 'object';
  const paid = object ? amount(value.paidCny) : null;
  const premium = amount(object ? value.amount : value) ?? 0;
  if (!premium && !positive(paid)) return null;
  const result = { amount: premium };
  if (positive(paid)) result.paidCny = paid;
  if (object && parseDay(value.acquiredAt) != null) result.acquiredAt = dateString(parseDay(value.acquiredAt));
  return result;
}

function residual(price, period, expiry, when) {
  if (price == null) return null;
  const days = expiry == null ? null : (expiry - when) / DAY;
  if (days == null || days > LONG_TERM) return price;
  if (days <= 0) return 0;
  return period > 0 ? price * days / period : price;
}

function priceInCny(node, rates) {
  if (node.allowPrice === false) return null;
  const price = priceValue(node.price);
  if (!price) return price;
  const converted = price * rates[currencyCode(node.currency)];
  return Number.isFinite(converted) ? converted : null;
}

// Repricing a purchase must not use a later renewal or today's exchange rate.
// Only moving the acquisition date explicitly asks for a new historical basis.
export function purchasePreview(node, input, original, rates, today) {
  const date = input.date || '';
  const acquired = parseDay(date);
  if (date && (acquired == null || acquired > today)) return { error: 'invalidDate' };
  if (input.value == null || String(input.value).trim() === '') return { entry: null };
  const value = amount(input.value);
  if (value == null || (input.mode !== 'premium' && value < 0)) return { error: 'invalidMoney' };
  const entry = date ? { acquiredAt: date } : {};
  if (input.mode === 'premium') {
    entry.amount = rounded(value);
  } else {
    const preserve = original?.paidCny != null && (!date || original.acquiredAt === date);
    const basis = preserve ? original.paidCny - original.amount
      : node.allowExpiry === false ? null
        : residual(priceInCny(node, rates), cycleDays(node.billingCycle), parseDay(node.expireTime), acquired ?? today);
    if (basis == null) return { error: 'noBasis' };
    entry.paidCny = rounded(value);
    entry.amount = rounded(entry.paidCny - basis);
  }
  return { entry: readEntry(entry) };
}

export function premiumBreakdown(entry, expiry, today) {
  const premium = entry?.amount || 0;
  const start = parseDay(entry?.acquiredAt);
  const known = start != null && start <= today;
  const fixed = expiry != null && known && expiry > start && expiry - start < LONG_TERM * DAY;
  const amortMonths = known && premium ? Math.max(1, ((fixed ? expiry : today) - start) / (30 * DAY)) : null;
  const premiumMonthly = amortMonths ? premium / amortMonths : 0;
  let unamortized = premium;
  if (expiry != null && expiry <= today) unamortized = 0;
  else if (fixed) unamortized *= (expiry - today) / (expiry - start);
  return { premium, amortMonths, premiumMonthly, unamortized };
}

export function summarizeAssets(nodes, today = calendarDay(), options = {}, automaticRates = null) {
  const ignored = ignoreList(options.costIgnoredNodes);
  const rates = effectiveRates(options.p5AssetRates, automaticRates);
  const groups = new Map();
  const summary = { monthly: 0, remaining: 0, premium: 0, premiumMonthly: 0, unamortized: 0 };
  let missing = 0;
  let upcoming = 0;
  let expired = 0;
  const rows = [];
  for (const node of nodes) {
    if (node.isHidden || (node.allowPrice === false && node.allowExpiry === false)) continue;
    const key = assetKey(node);
    const skip = ignored.some(id => matchesNode(node, id));
    const price = node.allowPrice === false ? null : priceValue(node.price);
    const code = currencyCode(node.currency);
    const unit = currencySymbol(code);
    const priceCny = priceInCny(node, rates);
    const period = cycleDays(node.billingCycle);
    const months = cycleMonths(period);
    const expiry = node.allowExpiry === false ? null : parseDay(node.expireTime);
    const days = expiry == null ? null : (expiry - today) / DAY;
    if (days != null && days < 0) expired++;
    else if (days != null && days <= 7) upcoming++;
    const kind = skip ? 'ignored' : price == null ? 'unset' : price === 0 ? 'free'
      : priceCny == null ? 'missingRate' : 'counted';
    if (kind === 'missingRate') missing++;
    const premiums = options.costPremiums;
    const entry = node.allowPrice !== false && premiums && Object.hasOwn(premiums, key)
      ? readEntry(premiums[key]) : null;
    const amort = premiumBreakdown(skip ? null : entry, expiry, today);
    const monthly = skip || priceCny == null ? null : months ? priceCny / months : 0;
    const remaining = skip || node.allowExpiry === false ? null : residual(priceCny, period, expiry, today);
    const row = {
      node, key, kind, days, expiry, unit, code, price, priceCny, entry, monthly, remaining, ...amort,
      effectiveMonthly: (monthly ?? 0) + amort.premiumMonthly,
      actualRemaining: (remaining ?? 0) + amort.unamortized,
    };
    rows.push(row);
    for (const field of Object.keys(summary)) summary[field] += row[field] ?? 0;

    if (!skip && price > 0) {
      if (!groups.has(code)) groups.set(code, { code, unit, monthly: 0, yearly: 0, remaining: null });
      const group = groups.get(code);
      if (months) {
        group.monthly += price / months;
        group.yearly += price / months * 12;
      }
      if (node.allowExpiry !== false) group.remaining = (group.remaining ?? 0) + residual(price, period, expiry, today);
    }
  }
  summary.yearly = summary.monthly * 12;
  summary.effectiveMonthly = summary.monthly + summary.premiumMonthly;
  summary.actualRemaining = summary.remaining + summary.unamortized;
  const hasPremium = rows.some(row => row.premium !== 0);
  const hasPrice = rows.some(row => row.node.allowPrice !== false);
  const hasExpiry = rows.some(row => row.node.allowExpiry !== false);
  const hasBalance = rows.some(row => row.node.allowPrice !== false && row.node.allowExpiry !== false);
  return { rows, summary, totals: [...groups.values()], missing, upcoming, expired, rates,
    hasPremium, hasPrice, hasExpiry, hasBalance };
}

export function sortAssets(rows, field, ascending, lang) {
  const dir = ascending ? 1 : -1;
  const byName = (a, b) => a.node.name.localeCompare(b.node.name, lang, { numeric: true });
  return [...rows].sort((a, b) => {
    const rank = Number(b.kind === 'counted') - Number(a.kind === 'counted');
    if (rank) return rank;
    if (field === 'node') return dir * byName(a, b);
    const x = field === 'weight' ? a.node.weight : a[field];
    const y = field === 'weight' ? b.node.weight : b[field];
    if (x == null || y == null) return Number(x == null) - Number(y == null) || byName(a, b);
    return dir * (x - y) || byName(a, b);
  });
}
