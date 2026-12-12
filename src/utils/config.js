/**
 * Runtime configuration reader for CF-Server-Monitor.
 * Supports single or comma-separated multi-apiBase via HTML meta tags or same-origin fallback.
 */

function readMeta(names) {
  for (const name of names) {
    const el = document.querySelector(`meta[name="${name}"]`);
    const content = el?.getAttribute('content')?.trim();
    if (content) return content;
  }
  return '';
}

function normalizeBaseUrl(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  return trimmed.replace(/\/+$/, '');
}

let cachedBases = null;

export function getApiBases() {
  if (cachedBases) return cachedBases;

  const metaVal = readMeta(['apiBase', 'api-base', 'cfsm-api-base']);
  const globalVal = typeof window !== 'undefined' ? window.__CFSM_API_BASE__ : '';
  const raw = metaVal || globalVal || '';

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';

  if (!raw) {
    cachedBases = [
      {
        index: 0,
        origin: currentOrigin,
        isSameOrigin: true,
      },
    ];
    return cachedBases;
  }

  const parsed = raw
    .split(',')
    .map(normalizeBaseUrl)
    .filter(Boolean);

  if (parsed.length === 0) {
    cachedBases = [
      {
        index: 0,
        origin: currentOrigin,
        isSameOrigin: true,
      },
    ];
    return cachedBases;
  }

  cachedBases = parsed.map((origin, index) => {
    let same = false;
    try {
      same = new URL(origin).origin === currentOrigin;
    } catch {
      same = origin === currentOrigin;
    }
    return {
      index,
      origin,
      isSameOrigin: same,
    };
  });

  return cachedBases;
}

export function getPrimaryApiBase() {
  return getApiBases()[0];
}

export function getApiBaseByIndex(index) {
  const bases = getApiBases();
  const idx = Number(index);
  if (Number.isInteger(idx) && idx >= 0 && idx < bases.length) {
    return bases[idx];
  }
  return bases[0];
}

export function buildRestUrl(baseObj, path) {
  const base = baseObj || getPrimaryApiBase();
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (base.isSameOrigin) {
    return cleanPath;
  }
  return `${base.origin}${cleanPath}`;
}

/**
 * Build WebSocket URL for /api/ws.
 * Same-origin relies on cfsm_auth cookie; cross-origin appends token=<jwt> when present.
 */
export function buildWsUrl(baseObj, subscribeParam, jwtToken) {
  const base = baseObj || getPrimaryApiBase();
  const httpOrigin = base.origin || window.location.origin;
  const wsOrigin = httpOrigin.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:');

  const params = new URLSearchParams();
  params.set('subscribe', subscribeParam);

  if (!base.isSameOrigin && jwtToken) {
    params.set('token', jwtToken);
  }

  return `${wsOrigin}/api/ws?${params.toString()}`;
}

/**
 * Admin entrance always points to /admin#/admin (never implemented inside theme).
 */
export function getAdminUrl() {
  const primary = getPrimaryApiBase();
  if (primary.isSameOrigin) {
    return '/admin#/admin';
  }
  return `${primary.origin}/admin#/admin`;
}

export function getMetaTitle() {
  return readMeta(['cfsm-title']);
}

export function getMetaBackgroundImage() {
  return readMeta(['cfsm-background-image']);
}
