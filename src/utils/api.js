import { apiFetch } from './http.js';
import { getPrimaryApiBase } from './config.js';

export const ALLOWED_HISTORY_HOURS = [0.167, 0.5, 1, 6, 12, 24, 48, 96, 168];

/**
 * STRICTLY ONLY the 5 REST endpoints permitted by CF-Server-Monitor rules:
 * 1. GET /api/config
 * 2. GET /api/servers
 * 3. GET /api/server?id=<id>
 * 4. GET /api/history/all?id=<id>&hours=<hours>
 * 5. POST /api/theme_options
 */

export function getConfig(base = getPrimaryApiBase()) {
  // /api/config is always fetched before Turnstile state is known and must not trigger 401 redirect
  return apiFetch('/api/config', {
    base,
    method: 'GET',
    skipTurnstile: true,
    skipAuthRedirect: true,
  });
}

export function getServers(base = getPrimaryApiBase(), { signal } = {}) {
  return apiFetch('/api/servers', {
    base,
    method: 'GET',
    signal,
  });
}

export function getServer(id, base = getPrimaryApiBase(), { signal } = {}) {
  const qs = new URLSearchParams({ id: String(id) }).toString();
  return apiFetch(`/api/server?${qs}`, {
    base,
    method: 'GET',
    signal,
  });
}

export function getHistoryAll(id, hours = 0.167, base = getPrimaryApiBase(), { signal } = {}) {
  const numericHours = Number(hours);
  const validHours = ALLOWED_HISTORY_HOURS.includes(numericHours) ? numericHours : 0.167;
  const qs = new URLSearchParams({
    id: String(id),
    hours: String(validHours),
  }).toString();
  return apiFetch(`/api/history/all?${qs}`, {
    base,
    method: 'GET',
    signal,
  });
}

export function saveThemeOptions(themeOptions, base = getPrimaryApiBase()) {
  if (!themeOptions || typeof themeOptions !== 'object' || Array.isArray(themeOptions)) {
    return Promise.reject(new Error('invalidThemeOptionsFormat: theme_options must be a plain object'));
  }
  return apiFetch('/api/theme_options', {
    base,
    method: 'POST',
    body: { theme_options: themeOptions },
    // Saving theme options is an explicit user action; do not silently redirect on 401 so user sees clear feedback
    skipAuthRedirect: true,
  });
}
