import { KEYS } from '../constants/storageKeys';
import { removeKey } from './storage';

/**
 * HTTP client for the NagarSaathi API server.
 * The API is served under /api on the same domain (nginx routes it on the server; in development
 * Vite proxies it to the local server), so no CORS is needed. VITE_API_URL can point
 * elsewhere, e.g. https://api.example.com/api.
 */
const BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

/** Full address of a server path such as /api/admin/export?... (the API may be on another domain). */
export const serverUrl = (path) => BASE.replace(/\/api$/, '') + path;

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

/**
 * Uploads a business video: asks the server for a short-lived upload link, then sends the file to
 * the server (which keeps it as a file) with progress. Resolves to the upload key the listing form sends.
 * `onProgress(0..1)`; abort with `signal`.
 */
export async function uploadVideo(file, { onProgress, signal } = {}) {
  const ticket = await api.post('/media/upload-ticket', { type: file.type, size: file.size });
  // Upload links are relative to the API ("/api/media/upload/...").
  const url = /^https?:\/\//.test(ticket.url) ? ticket.url : BASE.replace(/\/api$/, '') + ticket.url;
  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(ticket.method || 'PUT', url);
    Object.entries(ticket.headers || {}).forEach(([k, v]) => xhr.setRequestHeader(k, v));
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      let reason = '';
      try {
        const answer = JSON.parse(xhr.responseText);
        reason = (answer.error && (answer.error.message || answer.error)) || '';
      } catch {
        /* not JSON */
      }
      reject(new ApiError(typeof reason === 'string' && reason ? reason : 'The video upload failed (' + xhr.status + '). Please try again.', xhr.status));
    };
    xhr.onerror = () => reject(new ApiError('The video upload failed. Check your internet connection and try again.', 0));
    xhr.onabort = () => reject(new ApiError('Upload cancelled.', 0, 'aborted'));
    if (signal) signal.addEventListener('abort', () => xhr.abort(), { once: true });
    xhr.send(file);
  });
  return ticket.key;
}
