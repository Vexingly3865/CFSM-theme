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
  oneTimeTurnstileToken: '',
  onNeedTurnstile: null,
  redirecting401: false,
  pendingTurnstilePromise: null,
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

export function getCachedTurnstileVerified() {
  try {
    return localStorage.getItem(TURNSTILE_VERIFIED_KEY) || '';
  } catch {
    return '';
  }
}

export function setCachedTurnstileVerified(value) {
  if (!value || typeof value !== 'string') return;
  try {
    localStorage.setItem(TURNSTILE_VERIFIED_KEY, value);
  } catch {
    // ignore storage errors
  }
}

export function clearTurnstileCache() {
  runtimeAuthState.oneTimeTurnstileToken = '';
  try {
    localStorage.removeItem(TURNSTILE_VERIFIED_KEY);
  } catch {
    // ignore storage errors
  }
}

export function setOneTimeTurnstileToken(token) {
  runtimeAuthState.oneTimeTurnstileToken = token || '';
}

export function hasTurnstileCredential() {
  return Boolean(getCachedTurnstileVerified() || runtimeAuthState.oneTimeTurnstileToken);
}

async function requestFreshTurnstileToken() {
  if (!runtimeAuthState.onNeedTurnstile) {
    throw new HttpError('Turnstile verification required', { status: 403, code: 'TURNSTILE_REQUIRED' });
  }
  if (!runtimeAuthState.pendingTurnstilePromise) {
    runtimeAuthState.pendingTurnstilePromise = Promise.resolve()
      .then(() => runtimeAuthState.onNeedTurnstile())
      .then((token) => {
        if (token) {
          setOneTimeTurnstileToken(token);
        }
        return token;
      })
      .finally(() => {
        runtimeAuthState.pendingTurnstilePromise = null;
      });
  }
  return runtimeAuthState.pendingTurnstilePromise;
}

function redirectToAdminOnce() {
  if (runtimeAuthState.redirecting401) return;
  runtimeAuthState.redirecting401 = true;
  clearJwtToken();
  const target = getAdminUrl();
  // Never call location.reload(); navigate directly to /admin#/admin
  window.location.assign(target);
}

/**
 * Low-level fetch wrapper strictly obeying CF-Server-Monitor auth & Turnstile rules.
 */
export async function apiFetch(path, options = {}) {
  const {
    base = getPrimaryApiBase(),
    method = 'GET',
    body = null,
    skipTurnstile = false,
    skipAuthRedirect = false,
    _retried403 = false,
    signal,
  } = options;

  const shouldUseTurnstile = !skipTurnstile && runtimeAuthState.turnstileEnabled === true;

  // If Turnstile is enabled and we have neither cached verification nor one-time token, obtain token first
  if (shouldUseTurnstile && !hasTurnstileCredential()) {
    await requestFreshTurnstileToken();
  }

  const headers = {
    Accept: 'application/json',
  };

  if (body !== null && body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const jwt = getJwtToken();
  if (jwt) {
    headers.Authorization = `Bearer ${jwt}`;
  }

  if (shouldUseTurnstile) {
    const verified = getCachedTurnstileVerified();
    if (verified) {
      headers['X-Turnstile-Verified'] = verified;
    } else if (runtimeAuthState.oneTimeTurnstileToken) {
      headers['X-Turnstile-Token'] = runtimeAuthState.oneTimeTurnstileToken;
    }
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

  // Capture turnstile_verified from response header if provided
  const headerVerified = response.headers.get('X-Turnstile-Verified');
  if (headerVerified) {
    setCachedTurnstileVerified(headerVerified);
    runtimeAuthState.oneTimeTurnstileToken = '';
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

  // Capture turnstile_verified from response JSON body and reuse on subsequent requests
  if (data && typeof data === 'object' && typeof data.turnstile_verified === 'string' && data.turnstile_verified) {
    setCachedTurnstileVerified(data.turnstile_verified);
    runtimeAuthState.oneTimeTurnstileToken = '';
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
    clearTurnstileCache();
    if (shouldUseTurnstile && !_retried403) {
      await requestFreshTurnstileToken();
      return apiFetch(path, { ...options, _retried403: true });
    }
    throw new HttpError(data?.error || data?.message || 'Forbidden (403)', {
      status: 403,
      code: data?.code || 'FORBIDDEN',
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
