import { KEYS } from '../constants/storageKeys';
import { api, sendBeacon } from './api';

/**
 * Visitor analytics (page views, searches, category picks, profile views).
 * Events from every visitor are sent to the server in small batches; the admin dashboard
 * reads them back from the server, so it counts all devices.
 */
const FLUSH_DELAY_MS = 5000;
const MAX_BATCH = 50;

let queue = [];
let timer = null;
let sessionId = '';
let serverEvents = []; // admin dashboard data, loaded by fetchAnalytics()

function ensureSession() {
  if (sessionId) return;
  try {
    sessionId = sessionStorage.getItem(KEYS.analyticsSession) || '';
  } catch {
    /* ignore */
  }
  if (!sessionId) {
    sessionId = 'session-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
    try {
      sessionStorage.setItem(KEYS.analyticsSession, sessionId);
    } catch {
      /* ignore */
    }
  }
}

function flush({ unloading = false } = {}) {
  clearTimeout(timer);
  timer = null;
  while (queue.length) {
    const events = queue.splice(0, MAX_BATCH);
    if (unloading) sendBeacon('/analytics', { events });
    else api.post('/analytics', { events }).catch(() => {});
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => flush({ unloading: true }));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush({ unloading: true });
  });
}

export function trackAnalytics(type, label, detail = '') {
  ensureSession();
  queue.push({
    type,
    label: String(label || 'Unknown').slice(0, 100),
    detail: String(detail || '').slice(0, 160),
    time: new Date().toISOString(),
    session: sessionId,
  });
  if (queue.length >= MAX_BATCH) flush();
  else if (!timer) timer = setTimeout(flush, FLUSH_DELAY_MS);
}

/** Admin: loads the latest events (all visitors) from the server. */
export async function fetchAnalytics() {
  flush();
  serverEvents = await api.get('/admin/analytics');
  return serverEvents;
}

/** The events last loaded by fetchAnalytics(). */
export const loadAnalytics = () => serverEvents;

export async function resetAnalyticsEvents() {
  await api.del('/admin/analytics');
  serverEvents = [];
}

/** Adds backup events to the server (exact duplicates are skipped there). */
export async function mergeAnalyticsEvents(incoming) {
  const { imported } = await api.post('/admin/analytics/import', { events: incoming });
  await fetchAnalytics();
  return imported;
}

/** Aggregates the loaded events for the admin dashboard. */
export function summarizeAnalytics() {
  const all = loadAnalytics();
  const today = new Date().toLocaleDateString('en-CA');
  const todayEvents = all.filter((e) => new Date(e.time).toLocaleDateString('en-CA') === today);
  const count = (type) => all.filter((e) => e.type === type).length;
  const pages = {};
  const categories = {};
  const searches = {};
  all.forEach((e) => {
    if (e.type === 'page') pages[e.label] = (pages[e.label] || 0) + 1;
    if (e.type === 'category') categories[e.label] = (categories[e.label] || 0) + 1;
    if (e.type === 'search') searches[e.label] = (searches[e.label] || 0) + 1;
  });
  return {
    events: all,
    kpis: [
      ['Total Page Views', count('page'), 'text-emerald-400'],
      ['Visits / Sessions', new Set(all.map((e) => e.session).filter(Boolean)).size, 'text-cyan-400'],
      ['Page Views Today', todayEvents.filter((e) => e.type === 'page').length, 'text-sky-400'],
      ['Sessions Today', new Set(todayEvents.map((e) => e.session).filter(Boolean)).size, 'text-blue-400'],
      ['Searches', count('search'), 'text-amber-400'],
      ['Profile Views', count('profile'), 'text-purple-400'],
      ['All Recorded Events', all.length, 'text-rose-400'],
    ],
    pages,
    categories,
    searches,
    recent: all.slice(-30).reverse(),
  };
}
