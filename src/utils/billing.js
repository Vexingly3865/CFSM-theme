import { currencySymbol } from './assetRates.js';

export const DAY = 86400000;
const years = new Map([
  ['two', 2], ['three', 3], ['four', 4], ['five', 5],
  ['一', 1], ['两', 2], ['二', 2], ['三', 3], ['四', 4], ['五', 5],
]);
const money = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function cycleDays(value) {
  const key = String(value ?? '').trim().toLowerCase().replace(/[-_\s]/g, '');
  if (Number(value) === -1 || /^(once|onetime|lifetime|永久|一次性|买断)$/.test(key)) return -1;
  if (/^(month|monthly|mo|月|月付|每月)$/.test(key)) return 30;
  if (/^(quarter|quarterly|季|每季|季度|季付)$/.test(key)) return 90;
  if (/^(halfyear(ly)?|semiannual(ly)?|半年付?)$/.test(key)) return 180;
  if (/^(year(ly)?|annual(ly)?|yr|每年|年付?)$/.test(key)) return 365;
  const match = /^(\d+|two|three|four|five|[一两二三四五])(?:y|yrs?|years?|年付?)$/.exec(key);
  const days = match ? (years.get(match[1]) || Number(match[1])) * 365 : Number(value);
  return Number.isFinite(days) && days > 0 ? days : 365;
}

export function cycleMonths(days) {
  if (days < 0) return 0;
  return days % 365 === 0 ? days / 365 * 12 : days / 30;
}

function cycleLabel(days, lang) {
  const zh = lang === 'zh';
  if (days < 0) return zh ? '一次性' : 'once';
  if (days === 30) return zh ? '月' : 'mo';
  if (days === 90) return zh ? '季' : 'qtr';
  if (days === 180) return zh ? '半年' : '6mo';
  if (days === 360 || days % 365 === 0) {
    return (days <= 365 ? '' : days / 365) + (zh ? '年' : 'yr');
  }
  return days + (zh ? '天' : 'd');
}

export function amount(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  return String(value).trim() && Number.isFinite(+value) ? Number(value) : null;
}

export function priceValue(price) {
  const n = amount(price);
  if (n === -1) return 0;
  return n != null && n >= 0 ? n : null;
}

export function formatMoney(value, unit = '¥') {
  if (!Number.isFinite(value)) return '—';
  return (value < -0.004999 ? '−' : '') + unit + (/\w$/.test(unit) ? ' ' : '') + money.format(Math.abs(value));
}

export function signedMoney(value) {
  return (value > 0 ? '+' : '') + formatMoney(value);
}

export function formatPrice(price, cycle, currency, lang = 'zh') {
  const n = priceValue(price);
  if (n == null) return null;
  if (n === 0) return lang === 'zh' ? '免费' : 'Free';
  return formatMoney(n, currencySymbol(currency)) + '/' + cycleLabel(cycleDays(cycle), lang);
}

// Arithmetic on local calendar days encoded as UTC midnights avoids DST jumps.
export function calendarDay(date = new Date()) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}

export function parseDay(value) {
  if (value == null || value === '') return null;
  if (/^\d{10}(?:\d{3})?$/.test(String(value))) {
    const ts = Number(value);
    return ts ? calendarDay(new Date(ts < 1e12 ? ts * 1000 : ts)) : null;
  }
  const day = String(value).trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day <= '0001-01-01') return null;
  const ts = Date.parse(day);
  return Number.isFinite(ts) && dateString(ts) === day ? ts : null;
}

export const dateString = day => new Date(day).toISOString().slice(0, 10);

export function describeExpiry(value, today = calendarDay()) {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  const ts = parseDay(raw);
  if (ts == null) return { date: raw, days: null, tone: '' };
  const days = Math.round((ts - today) / DAY);
  return {
    date: dateString(ts),
    days: days > 36500 ? null : days,
    tone: days < 0 ? 'is-overdue' : days <= 7 ? 'is-due' : '',
  };
}
