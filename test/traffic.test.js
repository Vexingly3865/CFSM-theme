import test from 'node:test';
import assert from 'node:assert/strict';
import { GIB, formatQuotaPercent, formatResetDate, formatResetShort, nextTrafficReset, parseTrafficLimitBytes, summarizeTraffic } from '../src/utils/traffic.js';

const at = s => Date.parse(s);

test('usage follows the calculation type and the limit is in GB', () => {
  const base = { net_rx_monthly: '300', net_tx_monthly: 100, traffic_limit: '1' };
  assert.equal(summarizeTraffic(base).used, 400);
  assert.equal(summarizeTraffic({ ...base, traffic_calc_type: 'dl' }).used, 300);
  assert.equal(summarizeTraffic({ ...base, traffic_calc_type: 'ul' }).used, 100);
  assert.equal(summarizeTraffic({ ...base, traffic_calc_type: 'max' }).used, 300);
  const q = summarizeTraffic({ net_rx_monthly: 60 * GIB, net_tx_monthly: 0, traffic_limit: '100' });
  assert.equal(q.limit, 100 * GIB);
  assert.equal(q.remaining, 40 * GIB);
  assert.equal(q.percent, 60);
  assert.equal(q.overBy, 0);
});

test('no limit means unlimited, overuse clamps remaining, old agents show nothing', () => {
  const open = summarizeTraffic({ net_rx_monthly: 5, net_tx_monthly: 5, traffic_limit: '' });
  assert.equal(open.limit, 0);
  assert.equal(open.remaining, null);
  assert.equal(open.percent, null);
  const over = summarizeTraffic({ net_rx_monthly: 3 * GIB, net_tx_monthly: 0, traffic_limit: 2 });
  assert.equal(over.remaining, 0);
  assert.equal(over.overBy, GIB);
  assert.equal(summarizeTraffic({ net_rx: 10, net_tx: 10, traffic_limit: '1' }), null);
  assert.equal(summarizeTraffic({ net_rx_monthly: 0, net_tx_monthly: 0 }).used, 0);
});

test('reset day matches the probe period in UTC and clamps short months', () => {
  assert.equal(formatResetDate(nextTrafficReset(1, at('2026-12-17T07:00:00Z'))), '2027-01-01');
  assert.equal(formatResetDate(nextTrafficReset(20, at('2026-12-17T07:00:00Z'))), '2026-12-20');
  // The period starts at 00:00 on the reset day itself.
  assert.equal(formatResetDate(nextTrafficReset(17, at('2026-12-17T00:00:00Z'))), '2027-01-17');
  assert.equal(formatResetDate(nextTrafficReset(17, at('2026-12-16T23:59:59Z'))), '2026-12-17');
  assert.equal(formatResetDate(nextTrafficReset(31, at('2027-01-31T08:00:00Z'))), '2027-02-28');
  assert.equal(formatResetDate(nextTrafficReset(31, at('2028-02-10T08:00:00Z'))), '2028-02-29');
  assert.equal(formatResetDate(nextTrafficReset(30, at('2027-03-05T00:00:00Z'))), '2027-03-30');
  assert.equal(nextTrafficReset(0), null);
  assert.equal(nextTrafficReset(32), null);
});

test('summary reports days left, never-reset and missing reset day', () => {
  const now = at('2026-12-17T07:00:00Z');
  const q = summarizeTraffic({ net_rx_monthly: 1, net_tx_monthly: 1, reset_day: '20' }, now);
  assert.equal(q.resetDay, 20);
  assert.equal(formatResetDate(q.nextResetMs), '2026-12-20');
  assert.equal(q.resetInDays, 3);
  const never = summarizeTraffic({ net_rx_monthly: 1, net_tx_monthly: 1, reset_day: 0 }, now);
  assert.equal(never.resetDay, 0);
  assert.equal(never.nextResetMs, null);
  assert.equal(summarizeTraffic({ net_rx_monthly: 1, net_tx_monthly: 1 }, now).resetDay, null);
});

test('limit parser supports plain GB numbers and explicit units, and short reset date', () => {
  assert.equal(parseTrafficLimitBytes('1000'), 1000 * GIB);
  assert.equal(parseTrafficLimitBytes('1TB'), 1024 * GIB);
  assert.equal(parseTrafficLimitBytes('1.5 TiB'), 1.5 * 1024 * GIB);
  assert.equal(parseTrafficLimitBytes('500GB'), 500 * GIB);
  assert.equal(parseTrafficLimitBytes('512MB'), 512 * 1024 * 1024);
  assert.equal(parseTrafficLimitBytes('0'), 0);
  assert.equal(parseTrafficLimitBytes(''), 0);
  assert.equal(formatResetShort(nextTrafficReset(1, at('2026-12-17T07:00:00Z'))), '01-01');
  assert.equal(formatQuotaPercent(118.16, 1), '118.2%');
  assert.equal(formatQuotaPercent(118.16, 0), '118%');
});
