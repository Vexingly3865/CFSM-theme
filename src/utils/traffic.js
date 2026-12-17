// Monthly traffic quota. Mirrors the CFSM backend, built-in theme and probes:
// traffic_limit is in GB (1024^3, parsed with parseFloat), traffic_calc_type is
// total / ul / dl / max, and reset_day 1-31 starts a period at UTC 00:00 on that
// day, clamped to the last day of shorter months. reset_day 0 never resets.

export const GIB = 1024 ** 3;
const MIB = 1024 ** 2;
const DAY = 86400000;
const CALC_TYPES = new Set(['total', 'ul', 'dl', 'max']);

function toNumber(value) {
  if (value === null || value === undefined || value === '' || value === false) return undefined;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

// CFSM admin stores traffic_limit as GB (e.g. "1000"), while docs/custom data may include units like "1TB".
export function parseTrafficLimitBytes(value) {
  if (value === null || value === undefined || value === '' || value === false) return 0;
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value * GIB : 0;
  const text = String(value).trim();
  if (!text) return 0;
  const match = /^([+-]?\d+(?:\.\d+)?)\s*([a-zA-Z]*)$/.exec(text);
  if (match) {
    const n = Number(match[1]);
    if (!Number.isFinite(n) || n <= 0) return 0;
    const unit = match[2].toLowerCase();
    if (unit === 'tb' || unit === 'tib' || unit === 't') return n * 1024 * GIB;
    if (unit === 'mb' || unit === 'mib' || unit === 'm') return n * MIB;
    if (unit === 'pb' || unit === 'pib' || unit === 'p') return n * 1024 * 1024 * GIB;
    return n * GIB;
  }
  const gb = Number.parseFloat(text);
  return Number.isFinite(gb) && gb > 0 ? gb * GIB : 0;
}

export function trafficUsedBytes(rx, tx, calcType = 'total') {
  if (calcType === 'dl') return rx;
  if (calcType === 'ul') return tx;
  if (calcType === 'max') return Math.max(rx, tx);
  return rx + tx;
}

function resetDayIn(year, month, day) {
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return Date.UTC(year, month, Math.min(day, last));
}

// Timestamp of the next reset at UTC 00:00, or null when the day is invalid or 0.
export function nextTrafficReset(resetDay, nowMs = Date.now()) {
  const day = Number(resetDay);
  if (!Number.isInteger(day) || day < 1 || day > 31) return null;
  const now = new Date(nowMs);
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const current = resetDayIn(year, month, day);
  return nowMs < current ? current : resetDayIn(year, month + 1, day);
}

// The reset happens on the configured UTC date, so show that date as is.
export function formatResetDate(ms) {
  return Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 10) : '';
}

export function formatResetShort(ms) {
  return Number.isFinite(ms) ? new Date(ms).toISOString().slice(5, 10) : '';
}

/**
 * Returns null when the probe never reported monthly counters (older agents),
 * so the theme does not show a fabricated 0 B.
 */
export function summarizeTraffic(server, nowMs = Date.now()) {
  if (!server) return null;
  const rx = toNumber(server.net_rx_monthly);
  const tx = toNumber(server.net_tx_monthly);
  if (rx === undefined && tx === undefined) return null;

  const calcType = CALC_TYPES.has(server.traffic_calc_type) ? server.traffic_calc_type : 'total';
  const used = trafficUsedBytes(rx ?? 0, tx ?? 0, calcType);
  const limit = parseTrafficLimitBytes(server.traffic_limit);

  const day = Number(server.reset_day);
  const resetDay = server.reset_day !== '' && server.reset_day != null
    && Number.isInteger(day) && day >= 0 && day <= 31 ? day : null;
  const nextResetMs = resetDay ? nextTrafficReset(resetDay, nowMs) : null;

  return {
    rx: rx ?? 0,
    tx: tx ?? 0,
    used,
    limit,
    remaining: limit ? Math.max(0, limit - used) : null,
    overBy: limit && used > limit ? used - limit : 0,
    percent: limit ? (used / limit) * 100 : null,
    calcType,
    resetDay,
    nextResetMs,
    resetInDays: nextResetMs ? Math.max(1, Math.ceil((nextResetMs - nowMs) / DAY)) : null,
  };
}

// Shared warning thresholds for the monthly traffic bar.
export function quotaLevel(percent) {
  if (!Number.isFinite(percent)) return '';
  if (percent >= 100) return 'is-over';
  return percent >= 80 ? 'is-warn' : '';
}

// Keep over-quota percentages uncapped (e.g. 118.2%) while the visual bar clamps at 100%.
export function formatQuotaPercent(percent, decimals = 1) {
  const n = Number(percent);
  if (!Number.isFinite(n)) return '--';
  return `${Math.max(0, n).toFixed(decimals)}%`;
}
