import test from 'node:test';
import assert from 'node:assert/strict';
import { formatPrice } from '../src/utils/billing.js';
import { summarizeAssets } from '../src/utils/assetLedger.js';
import { getNetChannelDefs } from '../src/utils/format.js';
import { getDisplayConfig, rememberDisplayConfig, useConfig } from '../src/composables/useConfig.js';
import { buildProbeLines, lossGradient, readProbeValue } from '../src/utils/probes.js';
import { mergeIncrementalSample, normalizeServerRecord, useServerCardData } from '../src/composables/useServerCardData.js';

const today = Date.UTC(2026, 8, 15);

test('daily proration and annual costs stay separate for each currency', () => {
  const report = summarizeAssets([
    { price: '30', currency: '¥', billingCycle: 'month', expireTime: '2026-09-30' },
    { price: '90', currency: 'CNY', billingCycle: 'quarter' },
    { price: '24', currency: '$', billingCycle: 'two_years', expireTime: '2029-01-01' },
    { price: '20', currency: 'USD', billingCycle: 'half_year', expireTime: '2026-09-14' },
  ], today);
  assert.deepEqual(report.totals, [
    { code: 'CNY', unit: '¥', monthly: 60, yearly: 720, remaining: 15 + 90 },
    { code: 'USD', unit: '$', monthly: 1 + 20 / 6, yearly: 52, remaining: 24 * 839 / 730 },
  ]);
  assert.equal(report.rows[1].remaining, 90);
  assert.equal(report.expired, 1);
});

test('unpriced, free, long contracts and date-only expiries', () => {
  for (const price of ['0', '0.00', '-1', 0]) assert.equal(formatPrice(price), '免费');
  assert.equal(formatPrice('  '), null);
  const report = summarizeAssets([
    { price: '60', billingCycle: 'five_years', expireTime: '2026-09-15' },
    { price: '0', expireTime: '2026-09-22' },
    { price: '', expireTime: '2026-09-23' },
    { price: '-1', expireTime: '2026-02-30' },
  ], today);
  assert.equal(report.upcoming, 2);
  assert.equal(report.rows[0].monthly, 1);
  assert.equal(report.rows[0].remaining, 0);
  assert.equal(report.rows[2].price, null);
  assert.equal(report.rows[3].days, null);
});

test('all eight probe slots, independent windows, zero, timeout and disabled readings', () => {
  const point = { ct: 0, cu: false, cm: null, bd: 42, node_1: 22, node_2: 33, node_3: 44, node_4: 55 };
  const rows = buildProbeLines([point], [{ ct: 0, cu: false, cm: 100, node_4: null }], {},
    { custom_bd_name: 'Backbone', node_1_name: 'Osaka' }, 'zh');
  assert.deepEqual(rows.map(line => line.label), ['电信', '移动', 'Backbone', 'Osaka', 'Node 2', 'Node 3', 'Node 4']);
  assert.equal(rows[0].ping.text, '0 ms');
  assert.equal(rows[0].loss.text, '0%');
  assert.ok(rows[0].loss.paths.good);
  assert.equal(rows[1].ping.text, '超时');
  assert.equal(rows[1].loss.tone, 'bad');
  assert.equal(rows[2].loss, null);
  assert.equal(rows.at(-1).loss.text, '超时');
  assert.equal(buildProbeLines([], [{ cu: 0 }], {}, {}, 'en')[0].loss.text, '0%');
  assert.deepEqual(buildProbeLines([{ ct: false }], [], { ping_ct: 35 }, {}, 'zh')[0].ping.samples, []);
  assert.deepEqual(buildProbeLines([], [], {}, {}, 'zh'), []);
});

test('rapid updates respect the REST time window and leave reporting gaps empty', () => {
  const step = 360000;
  const base = normalizeServerRecord({
    id: 2, sysConfig: { show_three_net_details: true, latency_window: { points: 20, hours: 2 } },
    ping: Array.from({ length: 20 }, (_, i) => ({ ts: today - (19 - i) * step, ct: i, cu: 17 })),
  });
  const live = mergeIncrementalSample(base, { ts: today + 5000, data: { ping_ct: 0 } });
  assert.equal(live.ping.length, 20);
  assert.deepEqual(live.ping.at(-1), { ts: today, ct: 0, cu: 17 });
  assert.equal(base.ping.at(-1).ct, 19);
  const delayed = mergeIncrementalSample(live, { ts: today + 2 * step, data: { ping_ct: null } });
  assert.equal(delayed.ping.length, 20);
  assert.deepEqual(delayed.ping.slice(-2), [{ ts: today + step }, { ts: today + 2 * step, ct: null }]);
  const later = mergeIncrementalSample(delayed, { ts: today + 40 * step, data: { ping_ct: 10 } });
  assert.equal(later.ping.filter(p => 'ct' in p).length, 1);
  assert.equal(later.ping.length, 20);
});

test('loss band covers both ends and preserves absent samples', () => {
  const fill = lossGradient([0, false, 2, null]);
  assert.match(fill, /--probe-good\) 0\.000%/);
  assert.match(fill, /--probe-empty/);
  assert.match(fill, /--probe-warn/);
  assert.match(fill, /--probe-bad\).*100\.000%/);
  assert.doesNotMatch(lossGradient([0]), /NaN/);
  const custom = getNetChannelDefs()[4];
  assert.equal(readProbeValue({ ping_node_1: null, ping_1: 9 }, custom, 'ping'), null);
  assert.equal(readProbeValue({ loss: { node_1: 0 } }, custom, 'loss'), 0);
});

test('incremental updates preserve sparse fields and never invent missing histories', () => {
  const base = normalizeServerRecord({ id: 1, loss_ct: 0, ping: [{ ct: 3 }], loss: [],
    sysConfig: { show_three_net_details: true } });
  const next = mergeIncrementalSample(base, { metrics: { ping_ct: null, loss_ct: 3 } });
  const cpu = mergeIncrementalSample(next, { data: { cpu: 0 } });
  assert.equal(cpu.ping.at(-1).ct, null);
  assert.equal(cpu._probes.loss_ct, 3);
  assert.equal(base._probes.loss_ct, 0);
  assert.equal(cpu._probes, next._probes);
  assert.equal(cpu.loss.length, 0);
  const lines = buildProbeLines(cpu.ping, cpu.loss, cpu._probes, {}, 'zh');
  assert.equal(lines[0].loss.text, '3.0%');
  assert.equal(lines[0].loss.samples.length, 0);
  const unexpected = mergeIncrementalSample(cpu, { data: {
    loss: [{ ct: 5 }], ping: [], sysConfig: { show_price: true }, _probes: {}
  } });
  assert.equal(unexpected.ping, cpu.ping);
  assert.equal(unexpected.loss, cpu.loss);
  assert.equal(unexpected.sysConfig, cpu.sysConfig);
  assert.equal(unexpected._probes, cpu._probes);
});

test('prices require login while direct detail links still isolate expiry settings per site', () => {
  const { getView } = useServerCardData();
  const raw = normalizeServerRecord({ id: 3, price: '55', auto_renewal: '1', expire_date: '2027-02-01',
    sysConfig: { long_history_points: 100 } });
  const guest = (index, flags = raw.sysConfig) => getView(raw, today, getDisplayConfig(index, flags), false);
  const admin = (index, flags = raw.sysConfig) => getView(raw, today, getDisplayConfig(index, flags), true);
  assert.equal(guest(0).price, '');
  assert.equal(guest(0).allowPrice, false);
  assert.equal(guest(0).expireTime, '');
  assert.equal(guest(0).autoRenewal, false);
  assert.equal(guest(0, { show_price: true }).price, '');
  assert.equal(guest(0, { show_expire: true }).expireTime, '2027-02-01');
  assert.equal(admin(0).price, '55');
  assert.equal(admin(0).allowPrice, true);
  assert.equal(admin(0, { show_price: false }).price, '55');
  assert.equal(admin(0, { show_expire: false }).expireTime, '');
  rememberDisplayConfig(1, { show_price: true, show_expire: false });
  rememberDisplayConfig(2, { show_price: false, show_expire: true });
  assert.equal(guest(1).price, '');
  assert.equal(guest(1).expireTime, '');
  assert.equal(admin(1).price, '55');
  assert.equal(admin(1).expireTime, '');
  assert.equal(guest(2).price, '');
  assert.equal(guest(2).autoRenewal, true);
  assert.equal(guest(3).price, '');
  assert.equal(guest(3).expireTime, '');
});

test('backend visibility and disabled probes take precedence over raw values for guests', () => {
  const { getView } = useServerCardData();
  const raw = normalizeServerRecord({ id: 'a', price: '99', expire_date: '2027-01-05', auto_renewal: '1',
    ping: [{ ct: 42 }], sysConfig: { show_three_net_details: false, show_price: false, show_expire: false } });
  const view = getView(raw);
  assert.equal(view.price, '');
  assert.equal(view.expireTime, '');
  assert.equal(view.autoRenewal, false);
  assert.equal(view.showProbes, false);
  assert.equal(mergeIncrementalSample(raw, { payload: { ping_ct: 44 } }).ping.length, 1);
});

test('admin billing toggle stays off for guests and defaults hidden for admins', () => {
  const { sysConfig, showBilling, toggleAdminBilling } = useConfig();
  const prevAuth = sysConfig.authorization;
  try {
    sysConfig.authorization = false;
    assert.equal(showBilling.value, false);
    toggleAdminBilling();
    assert.equal(showBilling.value, false);
    sysConfig.authorization = true;
    assert.equal(showBilling.value, false);
    toggleAdminBilling();
    assert.equal(showBilling.value, true);
    toggleAdminBilling();
    assert.equal(showBilling.value, false);
  } finally {
    sysConfig.authorization = prevAuth;
  }
});
