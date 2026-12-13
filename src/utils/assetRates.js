// Offline ECB reference quotes (one EUR), used only if no online or cached table exists.
// https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html
export const RATE_DATE = '2026-12-11';
const euro = {
  EUR: 1, USD: 1.0820, JPY: 174.42, CZK: 24.495, DKK: 7.4751, GBP: 0.83505, HUF: 368.43,
  PLN: 4.4675, RON: 5.3491, SEK: 11.2785, CHF: 0.9297, ISK: 136.80, NOK: 10.7260,
  TRY: 55.4064, AUD: 1.6561, BRL: 6.2078, CAD: 1.5524, CNY: 7.2284, HKD: 8.4751,
  IDR: 19898.95, ILS: 3.5935, INR: 100.0040, KRW: 1434.19, MXN: 21.5423, MYR: 4.5152,
  NZD: 2.0065, PHP: 69.292, SGD: 1.4024, THB: 36.745, ZAR: 18.9058,
};
const symbols = {
  CNY: ['¥', '￥', 'CN¥', '人民币', 'RMB', '元'], USD: ['$', '美元', '美金', 'US$', '$US', 'USD$', '$USD'],
  HKD: ['HK$', '港元', '港币'], EUR: ['€', '欧元'], GBP: ['£', '英镑'], JPY: ['JP¥', '日元', '円'],
  TWD: ['NT$', '台币', '新台币'], AUD: ['A$', 'AU$', '澳元'], CAD: ['C$', 'CA$', '加元'],
  SGD: ['S$', '新币', '新加坡元'], NZD: ['NZ$', '新西兰元'], KRW: ['₩', '韩元'], INR: ['₹', '卢比'],
};
const aliases = new Map(Object.entries(symbols).flatMap(([code, names]) => names.map(n => [n, code])));
export function currencyCode(currency) {
  const name = String(currency ?? '').trim().toUpperCase().replace(/\s+/g, '').replaceAll('＄', '$');
  return aliases.get(name) || name || 'CNY';
}
export function currencySymbol(currency) {
  const code = currencyCode(currency);
  return Object.hasOwn(symbols, code) ? symbols[code][0] : code;
}

const validCode = code => /^[A-Z]{3}$/.test(code);
export function validRate(value) {
  return (typeof value === 'number' || typeof value === 'string') && Number.isFinite(+value) && +value > 0;
}

// All internal and editable rates are CNY per one unit of the quoted currency.
export function effectiveRates(overrides = {}, automatic = null) {
  const rates = Object.create(null);
  if (automatic) Object.assign(rates, automatic);
  else for (const [key, value] of Object.entries(euro)) rates[key] = euro.CNY / value;
  rates.CNY = 1;
  for (const [key, value] of Object.entries(overrides ?? {})) {
    if (validCode(key) && key !== 'CNY' && validRate(value)) rates[key] = Number(value);
  }
  return rates;
}

// The same conversion is used for pasted data and public Frankfurter quotes.
export function importRates(text) {
  return convertQuotes(JSON.parse(text));
}

export function convertQuotes(source) {
  const quotes = Object.create(null);
  let base;
  function add(symbol, value, unit) {
    const code = String(symbol ?? '').toUpperCase();
    const from = String(unit || 'USD').toUpperCase();
    if (!validCode(code) || !validCode(from) || !validRate(value) || (base && base !== from)) {
      throw new Error('invalidRates');
    }
    base = from;
    quotes[code] = Number(value);
  }
  if (Array.isArray(source)) {
    for (const row of source) {
      if (validCode(String(row?.quote ?? '').toUpperCase())) add(row.quote, row.rate, row.base);
    }
  } else {
    for (const [key, value] of Object.entries(source.rates ?? {})) add(key, value, source.base);
  }
  if (base) quotes[base] = 1;
  if (!quotes.CNY || Object.keys(quotes).length < 2) throw new Error('invalidRates');
  const rates = {};
  for (const [code, value] of Object.entries(quotes)) {
    if (code === 'CNY') continue;
    const rate = quotes.CNY / value;
    if (!validRate(rate)) throw new Error('invalidRates');
    rates[code] = Number(rate.toPrecision(10));
  }
  return rates;
}
