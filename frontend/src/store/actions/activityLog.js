import { api } from '../../lib/api';
import { getState, setState } from '../store';

const MAX_LOG_ENTRIES = 1000;

/** The activity log loaded from the server (Super Admins only). Newest first: { t, a, d, u (who) }. */
export const readActivityLog = () => getState().adminLog;

/**
 * Records an admin action in the server's activity log (shown at once in the panel).
 * Public submissions, logins and failed logins are logged by the server itself, so this
 * does nothing for visitors.
 */
export function logAdmin(action, detail) {
  const s = getState();
  if (!s.isAdminUnlocked) return;
  const entry = { t: new Date().toISOString(), a: String(action).slice(0, 80), d: String(detail || '').slice(0, 240), u: (s.adminAccount && s.adminAccount.username) || '' };
  setState({ adminLog: [entry, ...s.adminLog].slice(0, MAX_LOG_ENTRIES) });
  api.post('/admin/log', { action: entry.a, detail: entry.d }).catch(() => {
    /* the log is best-effort; the action itself was saved separately */
  });
}

/** Human-readable label for a record id, e.g. "Service: Star Electronics [lst-1]". */
export function describeId(id) {
  const s = getState();
  const sets = [
    ['Service', s.listings, 'name'],
    ['Job seeker', s.jobSeekers, 'name'],
    ['News', s.newsItems, 'title'],
    ['Ad', s.ads, 'title'],
    ['Centre', s.serviceCentres, 'name'],
    ['Emergency contact', s.emergencyContacts, 'name'],
    ['Blood/Help form', s.welfareSubmissions, 'name'],
    ['Community post', s.communityPosts, 'title'],
  ];
  for (const [label, arr, key] of sets) {
    const found = (arr || []).find((o) => o && o.id === id);
    if (found) return label + ': ' + (found[key] || found.title || found.name || '') + ' [' + id + ']';
  }
  return String(id);
}
