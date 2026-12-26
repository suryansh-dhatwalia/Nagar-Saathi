import { KEYS } from '../constants/storageKeys';
import { removeKey } from './storage';

/**
 * HTTP client for the NagarSaathi API server.
 * The API is served under /api on the same domain (CloudFront routes it; in development
 * Vite proxies it to the local server), so no CORS is needed. VITE_API_URL can point
 * elsewhere, e.g. https://api.example.com/api.
 */
const BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

// Admin session: kept in memory only, so reloading the page locks the admin panel (as before).
let adminToken = '';
export const setAdminToken = (token) => {
  adminToken = token || '';
};
export const hasAdminToken = () => !!adminToken;

// Citizen session: an HttpOnly cookie set by the server after Google sign-in. Page scripts
// cannot read it; the browser sends it with every API call. Older versions kept a token in
// localStorage: remove it.
removeKey(KEYS.userToken);

// Same domain (the normal setup): send cookies to it. A separate API domain needs "include"
// and that domain in the server's CORS_ORIGINS.
const CREDENTIALS = /^https?:\/\//.test(BASE) ? 'include' : 'same-origin';
// Lets the server tell the website's own calls apart from other sites' (see backend sessions.js).
const CLIENT_HEADER = { 'X-NS-Client': 'web' };

export class ApiError extends Error {
  constructor(message, status, code = '') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request(method, path, body) {
  const headers = { ...CLIENT_HEADER };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (adminToken) headers['X-Admin-Token'] = adminToken;
  let res;
  try {
    res = await fetch(BASE + path, { method, headers, credentials: CREDENTIALS, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError('Cannot reach the NagarSaathi server. Check your internet connection and try again.', 0);
  }
  if (res.status === 204) return null;
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* not JSON */
  }
  if (!res.ok) {
    const fallback = res.status === 413 ? 'The photos are too large. Please use fewer or smaller photos.' : 'Server error (' + res.status + '). Please try again.';
    throw new ApiError((data && data.error) || fallback, res.status, (data && data.code) || '');
  }
  return data;
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body = {}) => request('POST', path, body),
  put: (path, body = {}) => request('PUT', path, body),
  patch: (path, body = {}) => request('PATCH', path, body),
  del: (path) => request('DELETE', path),
};

/** Sends analytics without delaying page unload. */
export function sendBeacon(path, body) {
  const blob = new Blob([JSON.stringify(body)], { type: 'application/json' });
  if (navigator.sendBeacon && navigator.sendBeacon(BASE + path, blob)) return;
  fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true }).catch(() => {});
}
