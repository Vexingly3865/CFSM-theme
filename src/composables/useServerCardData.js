import {
  classifyProbeValue,
  isServerOnline,
  normalizeTimestampMs,
  parseBoolFlag,
  parseGpuInfo,
  resolveFlagUrl,
  resolveOsIconUrl,
} from '../utils/format.js';

const MAX_SPARKLINE_POINTS = 40;

const PING_FIELDS = [
  'ping_ct',
  'ping_cu',
  'ping_cm',
  'ping_bd',
  'ping_bgp',
  'ping_node_1',
  'ping_node_2',
  'ping_node_3',
  'ping_node_4',
  'ping_1',
  'ping_2',
  'ping_3',
  'ping_4',
];

const LOSS_FIELDS = [
  'loss_ct',
  'loss_cu',
  'loss_cm',
  'loss_bd',
  'loss_bgp',
  'loss_node_1',
  'loss_node_2',
  'loss_node_3',
  'loss_node_4',
  'loss_1',
  'loss_2',
  'loss_3',
  'loss_4',
];

function firstDefined(...vals) {
  for (const v of vals) {
    if (v !== undefined && v !== null) return v;
  }
  return undefined;
}

function toFiniteNumber(val, fallback = 0) {
  if (val === null || val === undefined || val === '') return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Unwrap WebSocket sample payload strictly per AGENTS.md:
 * sample.data || sample.payload || sample.metrics
 */
export function extractSampleMetrics(sample) {
  if (!sample || typeof sample !== 'object') return null;
  const inner = sample.data || sample.payload || sample.metrics || sample;
  if (!inner || typeof inner !== 'object') return null;
  const ts =
    sample.timestamp ??
    sample.ts ??
    sample.time ??
    inner.timestamp ??
    inner.last_updated ??
    inner.updated_at;
  return {
    metrics: inner,
    timestampMs: ts ? normalizeTimestampMs(ts) : Date.now(),
  };
}

/**
 * Check if a disk IO object actually contains usable fields.
 * Per AGENTS.md: disk IO object may be omitted when all 0 or absent; do NOT render chart when absent.
 */
export function extractDiskIo(obj) {
  const d = obj?.disk;
  if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
  const read = firstDefined(d.read_bytes, d.read_speed, d.read, d.r_bytes, d.read_bps);
  const write = firstDefined(d.write_bytes, d.write_speed, d.write, d.w_bytes, d.write_bps);
  const iopsRead = firstDefined(d.read_iops, d.r_iops, d.iops_read);
  const iopsWrite = firstDefined(d.write_iops, d.w_iops, d.iops_write);
  if (read === undefined && write === undefined && iopsRead === undefined && iopsWrite === undefined) {
    return null;
  }
  return {
    read: toFiniteNumber(read, 0),
    write: toFiniteNumber(write, 0),
    iopsRead: iopsRead !== undefined ? toFiniteNumber(iopsRead, 0) : null,
    iopsWrite: iopsWrite !== undefined ? toFiniteNumber(iopsWrite, 0) : null,
  };
}

/**
 * Normalize an initial server record from GET /api/servers or GET /api/server.
 */
export function normalizeServerRecord(raw, baseIndex = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const status = raw.status && typeof raw.status === 'object' ? raw.status : {};
  const merged = {
    ...status,
    ...raw,
  };

  // Preserve status subfields if top-level didn't carry them
  for (const [k, v] of Object.entries(status)) {
    if (merged[k] === undefined) {
      merged[k] = v;
    }
  }

  merged._baseIndex = baseIndex;
  merged._uid = `${baseIndex}:${merged.id}`;
  merged.last_updated_ms = normalizeTimestampMs(
    firstDefined(merged.last_updated, merged.updated_at, merged.timestamp, status.last_updated)
  );

  // Normalize GPU info array
  if (merged.gpu_info !== undefined) {
    merged._gpuList = parseGpuInfo(merged.gpu_info);
  } else {
    merged._gpuList = [];
  }

  // Keep original ping / loss window arrays from /api/servers as-is
  if (!Array.isArray(merged.ping)) {
    merged.ping = Array.isArray(status.ping) ? status.ping : [];
  }
  if (!Array.isArray(merged.loss)) {
    merged.loss = Array.isArray(status.loss) ? status.loss : [];
  }

  return merged;
}

/**
 * Incremental merge for WebSocket batchUpdate samples.
 * Overwrites ONLY present fields (not undefined), strictly preserving report-level fields
 * such as disk, gpu_info, ping/loss, processes, and static metadata.
 */
export function mergeIncrementalSample(target, rawSample) {
  if (!target || !rawSample) return target;
  const extracted = extractSampleMetrics(rawSample);
  if (!extracted) return target;

  const { metrics, timestampMs } = extracted;
  const next = { ...target };

  // Merge flat known fields without wiping missing fields
  for (const [key, val] of Object.entries(metrics)) {
    if (val === undefined) continue;
    // Do not overwrite static server id/name/region with empty values
    if ((key === 'id' || key === 'name' || key === 'region') && (val === null || val === '')) {
      continue;
    }
    if (key === 'disk') {
      // Only update disk IO when provided as a valid object
      if (val && typeof val === 'object' && !Array.isArray(val)) {
        next.disk = { ...(next.disk && typeof next.disk === 'object' ? next.disk : {}), ...val };
      }
      continue;
    }
    if (key === 'gpu_info') {
      next.gpu_info = val;
      next._gpuList = parseGpuInfo(val);
      continue;
    }
    if (key === 'ping' && Array.isArray(val)) {
      next.ping = val;
      continue;
    }
    if (key === 'loss' && Array.isArray(val)) {
      next.loss = val;
      continue;
    }
    next[key] = val;
  }

  if (timestampMs > 0) {
    next.last_updated = timestampMs;
    next.last_updated_ms = timestampMs;
  }

  // If report-level sample carries scalar ping_ct/cu/cm/bgp and card already tracks a rolling window,
  // append a new point to the in-memory sparkline window without calling REST history.
  const hasScalarPing = PING_FIELDS.some((f) => f in metrics && metrics[f] !== undefined);
  if (hasScalarPing && Array.isArray(next.ping) && next.ping.length > 0) {
    const point = { timestamp: timestampMs };
    for (const f of PING_FIELDS) {
      if (f in metrics && metrics[f] !== undefined) {
        const shortKey = f.replace(/^ping_/, '');
        point[shortKey] = metrics[f];
        point[f] = metrics[f];
      }
    }
    const updatedPing = [...next.ping, point];
    next.ping = updatedPing.length > MAX_SPARKLINE_POINTS
      ? updatedPing.slice(updatedPing.length - MAX_SPARKLINE_POINTS)
      : updatedPing;
  }

  const hasScalarLoss = LOSS_FIELDS.some((f) => f in metrics && metrics[f] !== undefined);
  if (hasScalarLoss && Array.isArray(next.loss) && next.loss.length > 0) {
    const point = { timestamp: timestampMs };
    for (const f of LOSS_FIELDS) {
      if (f in metrics && metrics[f] !== undefined) {
        const shortKey = f.replace(/^loss_/, '');
        point[shortKey] = metrics[f];
        point[f] = metrics[f];
      }
    }
    const updatedLoss = [...next.loss, point];
    next.loss = updatedLoss.length > MAX_SPARKLINE_POINTS
      ? updatedLoss.slice(updatedLoss.length - MAX_SPARKLINE_POINTS)
      : updatedLoss;
  }

  return next;
}

/**
 * Compute normalized display metrics for a server card or detail header.
 */
export function useServerCardData(serverRef, nowMsRef) {
  function getView(server, nowMs = Date.now()) {
    if (!server) return null;

    const lastUpdatedMs = server.last_updated_ms || normalizeTimestampMs(server.last_updated);
    const online = isServerOnline(lastUpdatedMs, nowMs);

    // CPU %
    const cpuUsage = toFiniteNumber(
      firstDefined(server.cpu, server.cpu_usage, server.cpu_percent, server.cpu_used),
      0
    );

    // RAM (MB)
    const ramTotal = toFiniteNumber(
      firstDefined(server.ram_total, server.mem_total, server.memory_total),
      0
    );
    const ramUsed = toFiniteNumber(
      firstDefined(server.ram_used, server.mem_used, server.memory_used),
      0
    );
    const ramPercent =
      server.ram_percent !== undefined
        ? toFiniteNumber(server.ram_percent, 0)
        : ramTotal > 0
          ? (ramUsed / ramTotal) * 100
          : toFiniteNumber(firstDefined(server.ram, server.mem, server.memory), 0);

    // SWAP (MB)
    const swapTotal = toFiniteNumber(firstDefined(server.swap_total), 0);
    const swapUsed = toFiniteNumber(firstDefined(server.swap_used), 0);
    const swapPercent =
      server.swap_percent !== undefined
        ? toFiniteNumber(server.swap_percent, 0)
        : swapTotal > 0
          ? (swapUsed / swapTotal) * 100
          : 0;

    // Disk capacity (MB)
    const diskTotal = toFiniteNumber(firstDefined(server.disk_total, server.hdd_total), 0);
    const diskUsed = toFiniteNumber(firstDefined(server.disk_used, server.hdd_used), 0);
    const diskPercent =
      server.disk_percent !== undefined
        ? toFiniteNumber(server.disk_percent, 0)
        : diskTotal > 0
          ? (diskUsed / diskTotal) * 100
          : 0;

    // Network speed (B/s)
    const netIn = toFiniteNumber(
      firstDefined(server.net_in_speed, server.net_in, server.network_rx, server.rx_speed, server.speed_in, server.down_speed),
      0
    );
    const netOut = toFiniteNumber(
      firstDefined(server.net_out_speed, server.net_out, server.network_tx, server.tx_speed, server.speed_out, server.up_speed),
      0
    );

    // Total traffic (Bytes)
    const totalIn = toFiniteNumber(
      firstDefined(server.net_rx, server.net_total_in, server.network_in, server.traffic_in, server.total_rx),
      0
    );
    const totalOut = toFiniteNumber(
      firstDefined(server.net_tx, server.net_total_out, server.network_out, server.traffic_out, server.total_tx),
      0
    );

    // Load
    const averages = String(server.load_avg ?? '').trim().split(/[\s,]+/).filter(Boolean);
    const load1 = firstDefined(averages[0], server.load_1, server.load1, server.load);
    const load5 = firstDefined(averages[1], server.load_5, server.load5);
    const load15 = firstDefined(averages[2], server.load_15, server.load15);
    const bootMs = normalizeTimestampMs(server.boot_time);

    const diskIo = extractDiskIo(server);
    const gpus = Array.isArray(server._gpuList) ? server._gpuList : parseGpuInfo(server.gpu_info);

    const countryCode = server.country_code || server.country || server.flag || (/^[A-Za-z]{2}$/.test(server.region) ? server.region : '');
    const osName = String(server.os || server.os_name || server.platform || '');
    const osIcon = resolveOsIconUrl(server.os_icon || osName);

    // Latest tri-state ping/loss scalars
    const probes = {};
    for (const key of ['ct', 'cu', 'cm', 'bgp']) {
      const pingVal = server[`ping_${key}`];
      const lossVal = server[`loss_${key}`];
      probes[key] = {
        ping: classifyProbeValue(pingVal),
        loss: classifyProbeValue(lossVal),
      };
    }

    return {
      id: server.id,
      uid: server._uid || `0:${server.id}`,
      baseIndex: server._baseIndex || 0,
      name: server.name || server.hostname || `#${server.id}`,
      tags: server.tags || '',
      group: server.server_group || server.group || server.group_name || server.category || '',
      region: server.region || server.location || '',
      countryCode,
      flagUrl: resolveFlagUrl(countryCode),
      osName,
      osLabel: osName.replace(/^Debian GNU\/Linux\s+(\d+(?:\.\d+)*).*$/i, 'Debian $1'),
      osIcon,
      arch: server.arch || server.architecture || '',
      cpuModel: server.cpu_model || server.cpu_info || '',
      cpuCores: firstDefined(server.cpu_cores, server.cores),
      online,
      lastUpdatedMs,
      cpuUsage,
      ramTotal,
      ramUsed,
      ramPercent,
      swapTotal,
      swapUsed,
      swapPercent,
      diskTotal,
      diskUsed,
      diskPercent,
      diskIo,
      netIn,
      netOut,
      totalIn,
      totalOut,
      load1: load1 !== undefined ? toFiniteNumber(load1, 0) : null,
      load5: load5 !== undefined ? toFiniteNumber(load5, 0) : null,
      load15: load15 !== undefined ? toFiniteNumber(load15, 0) : null,
      uptime: server.uptime ?? (bootMs ? Math.max(0, (nowMs - bootMs) / 1000) : undefined),
      processes: firstDefined(server.processes, server.process_count),
      tcpConns: firstDefined(server.tcp_conn, server.tcp_count, server.tcp_connections, server.connections),
      udpConns: firstDefined(server.udp_conn, server.udp_count, server.udp_connections),
      gpus,
      ipv4: parseBoolFlag(server.ip_v4),
      ipv6: parseBoolFlag(server.ip_v6),
      isHidden: parseBoolFlag(server.is_hidden),
      autoRenewal: parseBoolFlag(server.auto_renewal),
      showProbes: server.sysConfig?.show_three_net_details === true,
      showTraffic: server.sysConfig?.show_tf !== false,
      price: server.sysConfig?.show_price === false ? '' : server.price,
      billingCycle: server.billing_cycle || server.cycle || '',
      currency: server.currency || '',
      expireTime: server.sysConfig?.show_expire === false ? '' : server.expire_date || server.expire_time || server.expired_at || server.due_date || '',
      pingWindow: Array.isArray(server.ping) ? server.ping : [],
      lossWindow: Array.isArray(server.loss) ? server.loss : [],
      probes,
    };
  }

  return {
    getView,
  };
}
