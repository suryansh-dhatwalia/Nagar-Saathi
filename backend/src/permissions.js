import { HttpError } from './collections.js';

/**
 * Admin roles.
 *   super → the whole admin panel.
 *   news  → News Admin: news (drafts and published), the homepage headlines scroll and the
 *           news tags. No approvals, users, settings, analytics, backups or activity log.
 */
export const ROLES = ['super', 'news'];
export const ROLE_NAMES = { super: 'Super Admin', news: 'News Admin' };

/** Collections and settings a News Admin may change. Everything else needs a Super Admin. */
const NEWS_COLLECTIONS = new Set(['newsItems', 'highlights']);
const NEWS_SETTINGS = new Set(['newsTags']);

export const isSuper = (viewer) => viewer.admin && viewer.role === 'super';

export const canEditCollection = (viewer, name) => viewer.admin && (viewer.role === 'super' || (viewer.role === 'news' && NEWS_COLLECTIONS.has(name)));
export const canEditSetting = (viewer, key) => viewer.admin && (viewer.role === 'super' || (viewer.role === 'news' && NEWS_SETTINGS.has(key)));
/** Collections an admin of this role reads in full (others: what the public sees). */
export const readsFullCollection = (viewer, name) => canEditCollection(viewer, name);

/** What the admin panel shows for this role. */
export function permissionsOf(viewer) {
  if (!viewer.admin) return [];
  if (viewer.role === 'super') return ['all'];
  return ['news'];
}

export function assertSuper(viewer) {
  if (!isSuper(viewer)) throw new HttpError(403, 'Only a Super Admin can do this.', 'forbidden');
}
