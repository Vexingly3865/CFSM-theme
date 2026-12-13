import { convertQuotes, validRate } from './assetRates.js';
import { parseDay } from './billing.js';

// Keep external quotes entirely separate from CFSM URLs and authentication.
export const RATE_URL = 'https://api.frankfurter.dev/v2/rates?base=USD';
export const RATE_TTL = 60 * 60 * 1000;
const CACHE_KEY = 'cfsm-p5:frankfurter:usd:v1';

export function parseFeed(payload, time) {
  if (!Array.isArray(payload)) throw new Error('Expected Frankfurter v2 quotes');
  const quotes = payload.filter(row => row?.base === 'USD' && /^[A-Z]{3}$/.test(row.quote) &&
    row.quote !== 'USD' && validRate(row.rate));
  const cny = quotes.find(row => row.quote === 'CNY');
  if (!cny) throw new Error('Missing CNY rate');
  const date = parseDay(cny.date) != null ? String(cny.date).slice(0, 10) : '';
  return { rates: convertQuotes(quotes), date, time };
}

function readCache(now) {
  try {
    const entry = JSON.parse(localStorage.getItem(CACHE_KEY));
    if (!entry || !Number.isFinite(entry.time) || entry.time <= 0 || entry.time > now ||
        !validRate(entry.rates?.USD) || typeof entry.date !== 'string') return null;
    if (!Object.entries(entry.rates).every(([code, value]) =>
      /^[A-Z]{3}$/.test(code) && Number.isFinite(value) && value > 0)) return null;
    return entry;
  } catch {
    return null;
  }
}

async function download() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(RATE_URL, {
      method: 'GET', credentials: 'omit', referrerPolicy: 'no-referrer',
      cache: 'no-store', redirect: 'error', signal: controller.signal,
    });
    if (!response.ok) throw new Error('Exchange rate HTTP ' + response.status);
    return parseFeed(await response.json(), Date.now());
  } finally {
    clearTimeout(timeout);
  }
}

export function createRateFeed() {
  let memory;
  let pending;
  function cached() {
    const now = Date.now();
    const local = readCache(now);
    if (memory?.time > now) memory = null;
    if (local && (!memory || local.time > memory.time)) memory = local;
    return memory || null;
  }
  function load(force = false) {
    if (pending) return pending;
    const previous = cached();
    if (!force && previous && Date.now() - previous.time < RATE_TTL) {
      return Promise.resolve({ entry: previous, source: 'cache' });
    }
    pending = download().then(entry => {
      memory = entry;
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(entry));
      } catch { /* The in-memory snapshot still works when storage is unavailable. */ }
      return { entry, source: 'online' };
    }).catch(() => {
      const entry = cached();
      return { entry, source: entry ? 'stale' : 'offline' };
    }).finally(() => { pending = null; });
    return pending;
  }
  return { cached, load };
}
