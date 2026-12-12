/**
 * Data formatting and semantic helpers strictly matching CF-Server-Monitor conventions.
 */

export const ONLINE_THRESHOLD_MS = 5 * 60 * 1000;

export function parseBoolFlag(val) {
  if (val === '1' || val === 1 || val === true) return true;
  return false;
}

export function normalizeTimestampMs(ts) {
  if (ts === null || ts === undefined || ts === '') return 0;
  if (typeof ts === 'number') {
    if (!Number.isFinite(ts) || ts <= 0) return 0;
    return ts < 1e12 ? ts * 1000 : ts;
  }
  const asNum = Number(ts);
  if (Number.isFinite(asNum) && asNum > 0) {
    return asNum < 1e12 ? asNum * 1000 : asNum;
  }
  const parsed = Date.parse(String(ts));
  return Number.isFinite(parsed) ? parsed : 0;
}

export function isServerOnline(lastUpdated, nowMs = Date.now()) {
  const ts = normalizeTimestampMs(lastUpdated);
  if (!ts) return false;
  return nowMs - ts < ONLINE_THRESHOLD_MS;
}

export function formatBytes(bytes, decimals = 2) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num < 0) return '--';
  if (num === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const i = Math.min(Math.max(0, Math.floor(Math.log(num) / Math.log(1024))), units.length - 1);
  const val = num / Math.pow(1024, i);
  return `${val.toFixed(i === 0 ? 0 : decimals)} ${units[i]}`;
}

export function formatSpeed(bytesPerSec) {
  const num = Number(bytesPerSec);
  if (!Number.isFinite(num) || num < 0) return '--';
  if (num === 0) return '0 B/s';
  const units = ['B/s', 'KB/s', 'MB/s', 'GB/s', 'TB/s'];
  const i = Math.min(Math.max(0, Math.floor(Math.log(num) / Math.log(1024))), units.length - 1);
  const val = num / Math.pow(1024, i);
  return `${val.toFixed(i === 0 ? 0 : val >= 100 ? 0 : 1)} ${units[i]}`;
}

/**
 * RAM / Swap / Disk sizes in CF-Server-Monitor are in MB.
 */
export function formatMB(mb) {
  const num = Number(mb);
  if (!Number.isFinite(num) || num < 0) return '--';
  if (num === 0) return '0 MB';
  if (num < 1024) {
    return `${num >= 100 ? Math.round(num) : num.toFixed(1)} MB`;
  }
  const gb = num / 1024;
  if (gb < 1024) {
    return `${gb >= 100 ? gb.toFixed(0) : gb.toFixed(1)} GB`;
  }
  const tb = gb / 1024;
  return `${tb.toFixed(2)} TB`;
}

export function formatPercent(val, decimals = 1) {
  const num = Number(val);
  if (!Number.isFinite(num)) return '--';
  const clamped = Math.max(0, Math.min(100, num));
  return `${clamped.toFixed(decimals)}%`;
}

export function formatUptime(seconds, lang = 'zh') {
  const sec = Number(seconds);
  if (!Number.isFinite(sec) || sec < 0) return '--';
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  if (lang.startsWith('zh')) {
    if (days > 0) return `${days}天 ${hours}时`;
    if (hours > 0) return `${hours}时 ${mins}分`;
    return `${mins}分`;
  }
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

/**
 * Price semantic:
 * - "0" or "-1" => Free
 * - blank / null / undefined => not set (returns null)
 */
export function formatPrice(price, cycle = '', currency = '', lang = 'zh') {
  if (price === null || price === undefined) return null;
  const str = String(price).trim();
  if (!str) return null;
  if (str === '0' || str === '-1') {
    return lang.startsWith('zh') ? '免费' : 'FREE';
  }
  const suffix = cycle ? `/${cycle}` : '';
  return `${currency || ''}${str}${suffix}`;
}

/**
 * Ping / Loss tri-state:
 * - false or undefined => unconfigured (do NOT render)
 * - null => timeout (render as Timeout / 超时, keep in legend)
 * - 0 or positive number => valid measurement (MUST display 0 properly)
 */
export function classifyProbeValue(val) {
  if (val === false || val === undefined) {
    return { state: 'unconfigured', value: null };
  }
  if (val === null) {
    return { state: 'timeout', value: null };
  }
  const num = Number(val);
  if (!Number.isFinite(num)) {
    return { state: 'timeout', value: null };
  }
  return { state: 'ok', value: num };
}

export function formatPingValue(val, lang = 'zh') {
  const c = classifyProbeValue(val);
  if (c.state === 'unconfigured') return null;
  if (c.state === 'timeout') return lang.startsWith('zh') ? '超时' : 'Timeout';
  return `${c.value >= 100 ? Math.round(c.value) : c.value.toFixed(c.value === 0 ? 0 : 1)} ms`;
}

export function formatLossValue(val, lang = 'zh') {
  const c = classifyProbeValue(val);
  if (c.state === 'unconfigured') return null;
  if (c.state === 'timeout') return lang.startsWith('zh') ? '超时' : 'Timeout';
  return `${c.value === 0 ? '0' : c.value.toFixed(1)}%`;
}

/**
 * GPU info parser:
 * REST history stores gpu_info as JSON string; live payload may already be array [{id, name, info}].
 */
export function parseGpuInfo(raw) {
  if (!raw) return [];
  let list = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed || trimmed === 'null' || trimmed === '[]') return [];
    try {
      list = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && typeof item === 'object')
    .map((item, idx) => ({
      id: item.id ?? idx,
      name: item.name || `GPU ${idx}`,
      info: item.info ?? {},
    }));
}

export function getNetChannelDefs(sysConfig = {}, lang = 'zh') {
  const isZh = lang.startsWith('zh');
  return [
    {
      key: 'ct',
      pingField: 'ping_ct',
      lossField: 'loss_ct',
      label: sysConfig.custom_ct_name || (isZh ? '电信' : 'CT'),
      color: '#E60012',
    },
    {
      key: 'cu',
      pingField: 'ping_cu',
      lossField: 'loss_cu',
      label: sysConfig.custom_cu_name || (isZh ? '联通' : 'CU'),
      color: '#2282e2',
    },
    {
      key: 'cm',
      pingField: 'ping_cm',
      lossField: 'loss_cm',
      label: sysConfig.custom_cm_name || (isZh ? '移动' : 'CM'),
      color: '#0ba47c',
    },
    {
      key: 'bd',
      pingField: 'ping_bd',
      lossField: 'loss_bd',
      altPingFields: ['ping_bgp', 'bgp'],
      altLossFields: ['loss_bgp', 'bgp'],
      label: sysConfig.custom_bgp_name || 'BGP',
      color: '#C084FC',
    },
    {
      key: 'node1',
      pingField: 'ping_node_1',
      lossField: 'loss_node_1',
      altPingFields: ['ping_1', 'node_1_ping'],
      altLossFields: ['loss_1', 'node_1_loss'],
      label: sysConfig.node_1_name || 'Node 1',
      color: '#34D399',
    },
    {
      key: 'node2',
      pingField: 'ping_node_2',
      lossField: 'loss_node_2',
      altPingFields: ['ping_2', 'node_2_ping'],
      altLossFields: ['loss_2', 'node_2_loss'],
      label: sysConfig.node_2_name || 'Node 2',
      color: '#FB923C',
    },
    {
      key: 'node3',
      pingField: 'ping_node_3',
      lossField: 'loss_node_3',
      altPingFields: ['ping_3', 'node_3_ping'],
      altLossFields: ['loss_3', 'node_3_loss'],
      label: sysConfig.node_3_name || 'Node 3',
      color: '#F472B6',
    },
    {
      key: 'node4',
      pingField: 'ping_node_4',
      lossField: 'loss_node_4',
      altPingFields: ['ping_4', 'node_4_ping'],
      altLossFields: ['loss_4', 'node_4_loss'],
      label: sysConfig.node_4_name || 'Node 4',
      color: '#A3E635',
    },
  ];
}

export function resolveFlagUrl(countryCode) {
  if (!countryCode || typeof countryCode !== 'string') return '';
  const code = countryCode.trim().toLowerCase();
  if (!/^[a-z0-9_-]{2,8}$/.test(code)) return '';
  return `/flags/${code}.svg`;
}

// Match the default skin's case-sensitive filenames, including non-SVG assets.
const OS_ICONS = [
  [/debian/i, 'os-debian.svg'],
  [/ubuntu|elementary/i, 'os-ubuntu.svg'],
  [/cent\s?os/i, 'os-centos.svg'],
  [/rocky/i, 'os-rocky.svg'],
  [/alma/i, 'os-alma.svg'],
  [/fedora/i, 'os-fedora.svg'],
  [/alpine/i, 'os-alpine.webp'],
  [/\barch/i, 'os-arch.svg'],
  [/suse/i, 'os-openSUSE.svg'],
  [/windows|win(32|64|10|11| server)/i, 'os-windows.svg'],
  [/darwin|mac\s?os|os x/i, 'os-macos.svg'],
  [/red\s?hat|rhel/i, 'os-redhat.svg'],
  [/oracle/i, 'os-oracle.svg'],
  [/kali|kail/i, 'os-kail.svg'],
  [/nix\s?os/i, 'os-nix.svg'],
  [/gentoo/i, 'os-gentoo.svg'],
  [/mint/i, 'os-mint.svg'],
  [/manjaro/i, 'os-manjaro-.svg'],
  [/armbian|armbox/i, 'os-armbian.png'],
  [/open[ -]?wrt|immortal|[qk]wrt/i, 'os-openwrt.svg'],
  [/istore/i, 'os-istore.png'],
  [/synology|\bdsm\b/i, 'os-synology.ico'],
  [/proxmox|\bpve\b/i, 'os-proxmox.ico'],
  [/opencloud/i, 'os-opencloud.svg'],
  [/alibaba|aliyun|alinux|anolis|阿里|龙蜥/i, 'os-alibaba.svg'],
];

export function resolveOsIconUrl(osValue) {
  const raw = typeof osValue === 'string' ? osValue.trim() : '';
  if (!raw) return '';
  const file = raw.match(/^\/?(?:os-icons\/)?([\w.-]+\.(?:svg|png|webp|ico))$/i)?.[1];
  const icon = file || OS_ICONS.find(([pattern]) => pattern.test(raw))?.[1] || 'os-unknown.svg';
  return '/os-icons/' + icon;
}

export function formatTimeShort(tsMs, showDate = false) {
  if (!tsMs) return '--';
  const d = new Date(tsMs);
  const pad = (n) => String(n).padStart(2, '0');
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  if (!showDate) return time;
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
