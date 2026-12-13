import assert from 'node:assert/strict';
import test from 'node:test';
import { setImmediate as settle } from 'node:timers/promises';
import { createRenderer, h, ref } from 'vue';
import { useAssetRates } from '../src/composables/useAssetRates.js';
import { createRateFeed, parseFeed, RATE_TTL } from '../src/utils/rateFeed.js';
import { effectiveRates } from '../src/utils/assetRates.js';
import { purchasePreview, summarizeAssets } from '../src/utils/assetLedger.js';

const now = Date.UTC(2026, 11, 13);
function quotes(usd = 7) {
  return [
    { date: '2026-12-12', base: 'USD', quote: 'AAVE', rate: 0.003 },
    { date: '2026-12-13', base: 'USD', quote: 'CNY', rate: usd },
    { date: '2026-12-13', base: 'USD', quote: 'EUR', rate: 0.8 },
    { date: '2026-12-13', base: 'USD', quote: 'JPY', rate: 140 },
  ];
}
function fixture(t) {
  const state = { requests: [], store: new Map(), time: now, result: () => Response.json(quotes()) };
  t.mock.method(Date, 'now', () => state.time);
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    state.requests.push({ url, options });
    return state.result();
  });
  const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => state.store.get(key) ?? null,
    setItem: (key, value) => state.store.set(key, value),
  } });
  t.after(() => {
    if (storage) Object.defineProperty(globalThis, 'localStorage', storage);
    else delete globalThis.localStorage;
  });
  return state;
}

test('uses one anonymous request for parallel loads, keeps no CFSM data in the cache', async t => {
  const state = fixture(t);
  state.store.set('jwt_token', 'fixture-only');
  state.store.set('turnstile_verified', 'test-proof');
  const feed = createRateFeed();
  const [first, second] = await Promise.all([feed.load(), feed.load()]);
  assert.equal(state.requests.length, 1);
  const { url, options } = state.requests[0];
  assert.equal(url, 'https://api.frankfurter.dev/v2/rates?base=USD');
  assert.equal(options.credentials, 'omit');
  assert.equal(options.method, 'GET');
  assert.equal(options.referrerPolicy, 'no-referrer');
  assert.equal(options.cache, 'no-store');
  assert.equal(options.redirect, 'error');
  assert.equal(options.body, undefined);
  assert.equal(options.headers, undefined);
  assert.ok(options.signal instanceof AbortSignal);
  assert.equal(first.source, 'online');
  assert.equal(first.entry.date, '2026-12-13');
  assert.deepEqual(first, second);
  assert.deepEqual(first.entry.rates, { USD: 7, EUR: 8.75, JPY: 0.05 });
  assert.equal(state.store.size, 3);
  assert.deepEqual(JSON.parse([...state.store.values()][2]), first.entry);
});

test('cache survives a reload, expires at one hour and can be bypassed manually', async t => {
  const state = fixture(t);
  const first = createRateFeed();
  await first.load();
  state.time += RATE_TTL - 1;
  const other = createRateFeed();
  assert.equal((await other.load()).source, 'cache');
  assert.equal(state.requests.length, 1);
  state.time += 1;
  state.result = () => Response.json(quotes(8));
  assert.equal((await other.load()).entry.rates.USD, 8);
  assert.equal(state.requests.length, 2);
  state.time += 10;
  state.result = () => Response.json(quotes(6));
  assert.equal((await other.load(true)).entry.rates.USD, 6);
  assert.equal((await first.load()).entry.rates.USD, 6);
  assert.equal(state.requests.length, 3);
});

test('malformed, missing CNY and non-USD responses do not poison fallback data', async t => {
  assert.throws(() => parseFeed({}, now));
  assert.throws(() => parseFeed([{ base: 'USD', quote: 'CNY', rate: -2 }], now));
  assert.throws(() => parseFeed([{ base: 'EUR', quote: 'CNY', rate: 7 }], now));
  const state = fixture(t);
  const feed = createRateFeed();
  state.result = () => new Response('', { status: 503 });
  assert.deepEqual(await feed.load(), { entry: null, source: 'offline' });
  state.result = () => Response.json(quotes());
  const { entry } = await feed.load();
  state.time += RATE_TTL + 1000;
  state.result = () => Response.json([]);
  assert.deepEqual(await feed.load(), { entry, source: 'stale' });
  state.result = () => { throw new DOMException('timeout', 'AbortError'); };
  assert.deepEqual(await createRateFeed().load(true), { entry, source: 'stale' });
  assert.equal([...state.store.values()][0], JSON.stringify(entry));
});

test('invalid storage falls back to memory and corrupt cache is replaced', async t => {
  const state = fixture(t);
  await createRateFeed().load();
  const key = [...state.store.keys()][0];
  state.store.set(key, '{');
  assert.equal((await createRateFeed().load()).source, 'online');
  state.store.set(key, JSON.stringify({ time: now + 1000000, date: '', rates: { USD: 10 } }));
  assert.equal((await createRateFeed().load()).entry.rates.USD, 7);
  state.store.set(key, JSON.stringify({ time: now, date: '', rates: { USD: '10' } }));
  assert.equal((await createRateFeed().load()).entry.rates.USD, 7);
  localStorage.getItem = localStorage.setItem = () => { throw new Error('storage disabled'); };
  const noStorage = createRateFeed();
  await noStorage.load();
  assert.equal((await noStorage.load()).source, 'cache');
});

test('online rates affect converted bills and acquisition basis, but not a locked premium', () => {
  const automatic = parseFeed(quotes(), now).rates;
  const rates = effectiveRates({}, automatic);
  const node = { id: 'a', name: 'Demo', currency: 'USD', price: 10, billingCycle: 'month', expireTime: '2027-01-12' };
  const input = { mode: 'paid', value: 80, date: '2026-12-13' };
  const { entry } = purchasePreview(node, input, null, rates, now);
  assert.equal(entry.amount, 10);
  const config = { costPremiums: { a: entry } };
  assert.equal(summarizeAssets([node], now, config, automatic).summary.effectiveMonthly, 80);
  const next = parseFeed(quotes(6), now).rates;
  assert.equal(summarizeAssets([node], now, config, next).summary.effectiveMonthly, 70);
  const manual = { ...config, p5AssetRates: { USD: 8 } };
  assert.equal(summarizeAssets([node], now, manual, next).summary.effectiveMonthly, 90);
  assert.equal(purchasePreview(node, input, entry, effectiveRates({}, next), now).entry.amount, 10);
  assert.equal(effectiveRates({}, next).CNY, 1);
});

test('dashboard only refreshes visible prices, pauses edits and recovers after reconnect', async t => {
  const state = fixture(t);
  const timers = new Map();
  t.mock.method(globalThis, 'setTimeout', (fn, delay) => {
    timers.set(fn, delay);
    return fn;
  });
  t.mock.method(globalThis, 'clearTimeout', fn => timers.delete(fn));
  globalThis.window = Object.assign(new EventTarget(), { location: { protocol: 'https:' } });
  globalThis.document = Object.assign(new EventTarget(), { hidden: false });
  const enabled = ref(false);
  const editing = ref(false);
  let rates;
  const renderer = createRenderer({ createElement: () => ({}), insert() {}, remove() {} });
  const app = renderer.createApp({
    setup() {
      rates = useAssetRates(enabled, editing);
      return () => h('div');
    },
  });
  t.after(() => {
    app.unmount();
    delete globalThis.window;
    delete globalThis.document;
  });
  app.mount({});
  await settle();
  assert.equal(state.requests.length, 0);
  enabled.value = true;
  await settle();
  assert.equal(rates.source.value, 'online');
  assert.deepEqual([...timers.values()], [RATE_TTL]);
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(timers.size, 0);
  state.time += RATE_TTL;
  editing.value = true;
  document.hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  await settle();
  assert.equal(state.requests.length, 1);
  state.result = () => new Response(null, { status: 503 });
  editing.value = false;
  await settle();
  assert.equal(rates.source.value, 'stale');
  assert.equal(rates.automatic.value.USD, 7);
  await rates.update();
  assert.equal(state.requests.length, 2);
  assert.deepEqual([...timers.values()], [RATE_TTL]);
  state.result = () => Response.json(quotes(6));
  window.dispatchEvent(new Event('online'));
  await settle();
  assert.equal(rates.automatic.value.USD, 6);
  assert.equal(state.requests.length, 3);
  state.time += RATE_TTL;
  await [...timers.keys()][0]();
  assert.equal(state.requests.length, 4);
  enabled.value = false;
  await settle();
  assert.equal(timers.size, 0);
});
