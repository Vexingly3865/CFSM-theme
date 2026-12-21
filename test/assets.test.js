import test from 'node:test';
import assert from 'node:assert/strict';
import { DAY, cycleDays, dateString, describeExpiry, formatPrice, parseDay } from '../src/utils/billing.js';
import { effectiveRates, importRates, currencyCode } from '../src/utils/assetRates.js';
import { premiumBreakdown, purchasePreview, readEntry, sortAssets, summarizeAssets } from '../src/utils/assetLedger.js';

const now = Date.UTC(2026, 11, 10);
const at = offset => dateString(now + offset * DAY);
const node = { id: 'a', name: 'Osaka', price: 600, currency: '¥', billingCycle: 360, expireTime: at(60) };
const purchase = { paidCny: 720, amount: 120, acquiredAt: at(-300) };
const rates = effectiveRates({ USD: 7 });
const summarize = (nodes = [node], opts = {}) => summarizeAssets(nodes, now, { costPremiums: { a: purchase }, ...opts });

test('360-day contract with a premium keeps the original cost separate', () => {
  const { rows, summary } = summarize();
  assert.deepEqual(summary, {
    monthly: 50, yearly: 600, remaining: 100, premium: 120, premiumMonthly: 10,
    unamortized: 20, effectiveMonthly: 60, actualRemaining: 120,
  });
  assert.equal(rows[0].amortMonths, 12);
});

test('purchase price locks basis, moving date deliberately recalculates, clear removes', () => {
  const calc = (value, offset, previous = null, n = node) =>
    purchasePreview(n, { value, date: at(offset), mode: 'paid' }, previous, rates, now);
  assert.deepEqual(calc(720, -300).entry, purchase);
  const renewed = { ...node, price: 1200, expireTime: at(420), currency: 'USD' };
  assert.equal(calc(700, -300, purchase, renewed).entry.amount, 100);
  assert.equal(calc(450, -240, purchase).entry.amount, -50);
  assert.equal(calc(0, -300).entry.amount, -600);
  assert.equal(calc('', -300, purchase).entry, null);
  assert.equal(calc(-1, -300).error, 'invalidMoney');
  assert.equal(calc(10, 1).error, 'invalidDate');
  assert.equal(calc(10, -300, null, { ...node, currency: 'XYZ' }).error, 'noBasis');
  assert.equal(calc(10, -300, null, { ...node, allowExpiry: false }).error, 'noBasis');
  assert.equal(calc(720, -300, null, { ...node, price: 100, currency: '$' }).entry.amount, 20);
  assert.equal(purchasePreview(node, { mode: 'premium', value: -36, date: at(-30) }, null, rates, now).entry.amount, -36);
});

test('under a month, open-ended terms, expired nodes and missing dates', () => {
  const premium = (start, end) => premiumBreakdown({ amount: -90, acquiredAt: start == null ? null : at(start) },
    end == null ? null : parseDay(at(end)), now);
  assert.equal(premium(-5, 10).premiumMonthly, -90);
  assert.equal(premium(-5, 10).unamortized, -60);
  assert.equal(premium(-90, null).premiumMonthly, -30);
  assert.equal(premium(-90, 38000).unamortized, -90);
  assert.equal(premium(-30, -1).unamortized, 0);
  assert.equal(premium(null, 100).amortMonths, null);
  assert.equal(premium(1, 100).premiumMonthly, 0);
  assert.equal(premium(null, -1).unamortized, 0);
});

test('legacy data, free, unknown currencies, ignored, hidden and cross-site records', () => {
  assert.deepEqual(readEntry(-12), { amount: -12 });
  assert.deepEqual(readEntry({ amount: 0, paidCny: 0, acquiredAt: '2026-02-30' }), { amount: 0, paidCny: 0 });
  assert.equal(readEntry(''), null);
  const { summary, rows, missing } = summarize([
    { ...node, price: '-1' }, { ...node, id: 'b', currency: 'XYZ' },
    { ...node, id: 'c', name: 'Stockholm' }, { ...node, id: 'd', isHidden: true },
    { ...node, baseIndex: 2, price: '0' }, { ...node, allowPrice: false },
  ], { costIgnoredNodes: 'stockholm', costPremiums: { a: purchase, b: -20, c: 90, d: 200, 'site2:a': 3 } });
  assert.deepEqual(rows.map(r => r.kind), ['free', 'missingRate', 'ignored', 'free', 'unset']);
  assert.equal(missing, 1);
  assert.equal(summary.premium, 103);
  assert.equal(summary.monthly, 0);
  assert.equal(summary.effectiveMonthly, 10);
  assert.equal(summary.actualRemaining, 3);
  assert.equal(summarize([{ ...node, allowExpiry: false }]).rows[0].remaining, null);
  assert.equal(summarize([{ ...node, allowPrice: false, allowExpiry: false }]).rows.length, 0);
});

test('honours prepaid periods, fixed days, one-off charges and multi-year cycles', () => {
  assert.equal(cycleDays('half_year'), 180);
  assert.equal(cycleDays('五年付'), 1825);
  assert.equal(cycleDays('3 years'), 1095);
  assert.equal(cycleDays('2y'), 730);
  assert.equal(cycleDays('once'), -1);
  assert.equal(formatPrice('0'), '免费');
  assert.equal(formatPrice(''), null);
  const { rows } = summarize([{ ...node, price: 40, billingCycle: 'month', expireTime: at(180) },
    { ...node, price: 25, billingCycle: 'lifetime', expireTime: '' },
    { ...node, price: 360, billingCycle: 'three_years' }]);
  assert.equal(rows[0].remaining, 240);
  assert.equal(rows[1].remaining, 25);
  assert.equal(rows[1].monthly, 0);
  assert.equal(rows[2].monthly, 10);
});

test('exchange quotes import as CNY per unit and malformed imports are rejected', () => {
  assert.equal(currencyCode('美金'), 'USD');
  assert.equal(currencyCode('HK$'), 'HKD');
  assert.equal(currencyCode('円'), 'JPY');
  assert.equal(currencyCode(''), 'CNY');
  assert.equal(effectiveRates({ CNY: 42 }).CNY, 1);
  assert.deepEqual(importRates('{"base":"EUR","rates":{"CNY":8,"USD":1.25}}'), { EUR: 8, USD: 6.4 });
  assert.deepEqual(importRates('[{"base":"USD","quote":"CNY","rate":7}]'), { USD: 7 });
  for (const s of ['null', '[]', '{}', '{"rates":{"CNY":0}}', '{"rates":{"EUR":1}}',
    '[{"base":"USD","quote":"CNY","rate":7},{"base":"GBP","quote":"USD","rate":1}]']) {
    assert.throws(() => importRates(s));
  }
});

test('sort by converted price, acquisition premium and monthly premium', () => {
  const { rows } = summarize([node, { ...node, id: 'b', price: 100, currency: 'USD' }],
    { p5AssetRates: { USD: 7 }, costPremiums: { a: purchase, b: { amount: 50, acquiredAt: at(0) } } });
  assert.equal(sortAssets(rows, 'priceCny', false, 'en')[0].key, 'b');
  assert.equal(sortAssets(rows, 'premium', false, 'en')[0].key, 'a');
  assert.equal(sortAssets(rows, 'premiumMonthly', false, 'en')[0].key, 'b');
});

test('expiry summary classifies overdue, due soon, normal, long-term and empty dates', () => {
  assert.equal(describeExpiry('', now), null);
  assert.deepEqual(describeExpiry(at(-3), now), { date: at(-3), days: -3, tone: 'is-overdue' });
  assert.deepEqual(describeExpiry(at(0), now), { date: at(0), days: 0, tone: 'is-due' });
  assert.deepEqual(describeExpiry(at(5), now), { date: at(5), days: 5, tone: 'is-due' });
  assert.deepEqual(describeExpiry(at(30), now), { date: at(30), days: 30, tone: '' });
  assert.deepEqual(describeExpiry('2199-12-31', now), { date: '2199-12-31', days: null, tone: '' });
  assert.deepEqual(describeExpiry('永久', now), { date: '永久', days: null, tone: '' });
});
