import { buildRestUrl, getAdminUrl, getPrimaryApiBase } from './config.js';

const JWT_STORAGE_KEY = 'jwt_token';
const TURNSTILE_VERIFIED_KEY = 'turnstile_verified';

export class HttpError extends Error {
  constructor(message, { status = 0, code = '', payload = null, url = '' } = {}) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.payload = payload;
    this.url = url;
  }
}

const runtimeAuthState = {
  turnstileEnabled: false,
  onNeedTurnstile: null,
  redirecting401: false,
  verifying: null,
};

export function configureHttpAuth({ turnstileEnabled, onNeedTurnstile }) {
  if (typeof turnstileEnabled === 'boolean') {
    runtimeAuthState.turnstileEnabled = turnstileEnabled;
  }
  if (typeof onNeedTurnstile === 'function') {
    runtimeAuthState.onNeedTurnstile = onNeedTurnstile;
  }
}

export function getJwtToken() {
  try {
    return localStorage.getItem(JWT_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function clearJwtToken() {
  try {
    localStorage.removeItem(JWT_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

function verificationKey(base) {
  return base.isSameOrigin ? TURNSTILE_VERIFIED_KEY : TURNSTILE_VERIFIED_KEY + ':' + base.origin;
}

export function getCachedTurnstileVerified(base = getPrimaryApiBase()) {
  try {
    return localStorage.getItem(verificationKey(base)) || '';
  } catch {
    return '';
  }
}

export function setCachedTurnstileVerified(value, base = getPrimaryApiBase()) {
  if (!value || typeof value !== 'string') return;
  try {
    localStorage.setItem(verificationKey(base), value);
  } catch {
    // Storage can be disabled in private browsing.
  }
}

export function clearTurnstileCache(base = getPrimaryApiBase()) {
  try {
    localStorage.removeItem(verificationKey(base));
  } catch {
    // ignore storage errors
  }
}

function redirectToAdminOnce() {
  if (runtimeAuthState.redirecting401) return;
  runtimeAuthState.redirecting401 = true;
  clearJwtToken();
  const target = getAdminUrl();
  // Never call location.reload(); navigate directly to /admin#/admin
  window.location.assign(target);
}

// A Turnstile token can be redeemed exactly once. If a detail page opens
// with no proof, wait for the first protected response before starting the
// other request. Cached requests can still run in parallel.
async function fetchVerified(path, options) {
  const { base = getPrimaryApiBase(), signal } = options;
  const state = runtimeAuthState;
  while (!getCachedTurnstileVerified(base) && state.verifying) {
    await state.verifying;
  }
  signal?.throwIfAborted();
  const proof = getCachedTurnstileVerified(base);
  if (proof) return sendRequest(path, options, { 'X-Turnstile-Verified': proof });

  if (!state.onNeedTurnstile) {
    throw new HttpError('Turnstile verification required', { status: 403, code: 'TURNSTILE_REQUIRED' });
  }
  let release;
  state.verifying = new Promise(resolve => { release = resolve; });
  try {
    const token = await state.onNeedTurnstile();
    if (!token) throw new HttpError('Turnstile verification failed');
    signal?.throwIfAborted();
    return await sendRequest(path, options, { 'X-Turnstile-Token': token });
  } finally {
    state.verifying = null;
    release();
  }
}

export async function apiFetch(path, options = {}) {
  if (options.skipTurnstile || !runtimeAuthState.turnstileEnabled) {
    return sendRequest(path, options);
  }
  try {
    return await fetchVerified(path, options);
  } catch (err) {
    // One fresh attempt only. Another parallel request may have renewed
    // the expired credential already.
    if (err.code !== 'TURNSTILE_REJECTED') throw err;
    return fetchVerified(path, options);
  }
}

async function sendRequest(path, options, verification = {}) {
  const {
    base = getPrimaryApiBase(),
    method = 'GET',
    body = null,
    skipAuthRedirect = false,
    signal,
  } = options;

  const headers = { Accept: 'application/json', ...verification };

  if (body !== null && body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const jwt = getJwtToken();
  if (jwt) {
    headers.Authorization = `Bearer ${jwt}`;
  }

  const url = buildRestUrl(base, path);

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body !== null && body !== undefined ? JSON.stringify(body) : undefined,
      credentials: base.isSameOrigin ? 'same-origin' : 'omit',
      signal,
    });
  } catch (networkErr) {
    if (networkErr?.name === 'AbortError') {
      throw networkErr;
    }
    throw new HttpError(
      `Network request failed (${path}): ${networkErr?.message || 'Unable to reach server'}`,
      { status: 0, code: 'NETWORK_ERROR', url }
    );
  }

  const contentType = response.headers.get('content-type') || '';
  let data = null;
  if (contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  } else {
    const text = await response.text().catch(() => '');
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text ? { message: text } : null;
    }
  }

  if (response.ok) {
    setCachedTurnstileVerified(data?.turnstile_verified || response.headers.get('X-Turnstile-Verified'), base);
  }

  if (response.status === 401) {
    clearJwtToken();
    if (!skipAuthRedirect) {
      redirectToAdminOnce();
    }
    throw new HttpError(data?.error || data?.message || 'Unauthorized (401)', {
      status: 401,
      code: data?.code || 'UNAUTHORIZED',
      payload: data,
      url,
    });
  }

  if (response.status === 403) {
    // Do not let a late 403 from a stale request delete a newer proof.
    const rejected = verification['X-Turnstile-Verified'];
    if (rejected && rejected === getCachedTurnstileVerified(base)) {
      clearTurnstileCache(base);
    }
    throw new HttpError(data?.error || data?.message || 'Forbidden (403)', {
      status: 403,
      code: 'TURNSTILE_REJECTED',
      payload: data,
      url,
    });
  }

  if (!response.ok) {
    throw new HttpError(
      data?.error || data?.message || `HTTP ${response.status} (${path})`,
      {
        status: response.status,
        code: data?.code || `HTTP_${response.status}`,
        payload: data,
        url,
      }
    );
  }

  return data;
}
