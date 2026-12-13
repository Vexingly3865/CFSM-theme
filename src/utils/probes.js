import { classifyProbeValue, formatLossValue, formatPingValue, getNetChannelDefs, normalizeTimestampMs } from './format.js';

// Window points use "node_1" while history rows and WS samples use
// "ping_node_1" / "loss_node_1". Never use ?? to skip a timeout.
export function readProbeValue(point, def, mode, windowPoint = false) {
  if (!point || typeof point !== 'object') return undefined;
  const primary = mode === 'ping' ? def.pingField : def.lossField;
  if (primary in point) return point[primary];
  const short = primary.slice(5);
  if (windowPoint && short in point) return point[short];
  if (windowPoint && def.key in point) return point[def.key];
  const aliases = mode === 'ping' ? def.altPingFields : def.altLossFields;
  for (const key of aliases || []) {
    if ((windowPoint || key !== 'bgp') && key in point) return point[key];
  }
  const nested = point[mode];
  if (!windowPoint && nested && typeof nested === 'object' && !Array.isArray(nested)) {
    return readProbeValue(nested, def, mode, true);
  }
  return undefined;
}

export function probeTone(value, mode) {
  if (value === false || value === undefined) return 'empty';
  if (value === null) return 'bad';
  if (mode === 'loss') return value >= 100 ? 'bad' : value > 0 ? 'warn' : 'good';
  return value >= 250 ? 'bad' : value >= 150 ? 'warn' : value >= 80 ? 'fair' : 'good';
}

function buildMetric(points, def, mode, live, lang) {
  let latest;
  const format = mode === 'ping' ? formatPingValue : formatLossValue;
  const samples = points.map(pt => {
    const raw = readProbeValue(pt, def, mode, true);
    const { state, value } = classifyProbeValue(raw);
    const v = state === 'timeout' ? null : state === 'unconfigured' ? false : value;
    if (v !== false) latest = v;
    return { value: v, ts: normalizeTimestampMs(pt?.ts ?? pt?.timestamp), text: format(v, lang) };
  });
  const hasHistory = latest !== undefined;
  const current = readProbeValue(live, def, mode);
  if (current !== undefined) latest = current;
  if (latest === undefined || latest === false) return null;

  // Batch like-coloured bars into SVG paths to keep the DOM small on busy sites.
  const paths = {};
  samples.forEach(({ value }, i) => {
    if (value === false) return;
    const tone = probeTone(value, mode);
    const height = mode === 'loss' || value === null ? 12 : Math.max(2, Math.min(12, 12 * Math.sqrt(Math.max(0, value) / 250)));
    const gap = samples.length > 28 ? 1 : 2;
    const d = 'M' + (i * 10 + gap / 2) + ' 12v-' + height.toFixed(1) + 'h' + (10 - gap) + 'V12Z';
    paths[tone] = (paths[tone] || '') + d;
  });
  return { samples: hasHistory ? samples : [], paths, tone: probeTone(latest, mode), text: format(latest, lang) };
}

export function buildProbeLines(ping, loss, live, config, lang) {
  const lines = [];
  for (const def of getNetChannelDefs(config, lang)) {
    const latency = buildMetric(ping, def, 'ping', live, lang);
    const dropped = buildMetric(loss, def, 'loss', live, lang);
    if (latency || dropped) lines.push({ key: def.key, label: def.label, ping: latency, loss: dropped });
  }
  return lines;
}

// Each span covers half the distance to the adjacent samples, so the first
// and last colours align with the endpoints of the history plot.
export function lossGradient(values) {
  if (!values.length) return 'none';
  const stops = [];
  let start = 0;
  let tone = probeTone(values[0], 'loss');
  for (let i = 1; i <= values.length; i++) {
    const next = probeTone(values[i], 'loss');
    if (i < values.length && next === tone) continue;
    const end = i === values.length ? 100 : 100 * (i - 0.5) / (values.length - 1);
    stops.push(`var(--probe-${tone}) ${start.toFixed(3)}% ${end.toFixed(3)}%`);
    start = end;
    tone = next;
  }
  return `linear-gradient(to right, ${stops.join(',')})`;
}
