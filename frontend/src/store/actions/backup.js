import { KEY_PREFIX, KEYS } from '../../constants/storageKeys';
import { api, serverUrl } from '../../lib/api';
import { fetchAnalytics, loadAnalytics, mergeAnalyticsEvents, resetAnalyticsEvents } from '../../lib/analytics';
import { downloadBlob, readFileAsText, toCsv } from '../../lib/files';
import { keysWithPrefix } from '../../lib/storage';
import { getState, setState } from '../store';
import { logAdmin, readActivityLog } from './activityLog';
import { handleRemoteError, loadData } from './sync';
import { showToast } from './toast';

/**
 * Backups are made by the server from the database: every table, in one JSON file.
 * Restoring accepts a server backup, or an old browser backup made before the server existed.
 */

export const lastBackupTime = () => getState().lastBackupAt;

export async function downloadFullBackup() {
  try {
    const backup = await api.get('/admin/backup');
    const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' });
    downloadBlob(blob, 'nagarsaathi-backup-' + new Date().toLocaleDateString('en-CA') + '.json');
    setState({ lastBackupAt: backup.createdAt });
    showToast('Backup downloaded (' + Math.round(blob.size / 1024) + ' KB).', 'success');
  } catch (error) {
    handleRemoteError(error);
  }
}

/** How many photos and videos the server holds, and their size. */
export async function mediaStats() {
  return api.get('/admin/media/stats');
}

/**
 * Downloads one ZIP with everything: the data backup, every photo and every business video. The
 * browser saves it straight to the Downloads folder, however big it is (it is not held in memory).
 */
export async function downloadEverything() {
  try {
    const link = await api.post('/admin/export-link');
    const a = document.createElement('a');
    a.href = serverUrl(link.url);
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setState({ lastBackupAt: new Date().toISOString() });
    showToast(`Download started: data + ${link.photos} photo(s) + ${link.videos} video(s). Keep the ZIP somewhere safe.`, 'success');
  } catch (error) {
    handleRemoteError(error);
  }
}

async function sendRestore(payload, question) {
  if (!window.confirm(question)) return false;
  try {
    const { counts, skipped } = await api.post('/admin/restore', payload);
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    showToast(`Restored ${total} records${skipped ? ` (${skipped} invalid skipped)` : ''}.`, 'success');
    await loadData();
    return true;
  } catch (error) {
    handleRemoteError(error);
    return false;
  }
}

/** Restores a backup file into the database. */
export async function restoreFullBackup(file) {
  let payload;
  try {
    payload = JSON.parse(await readFileAsText(file));
    if (payload.type !== 'nagarsaathi-full-backup' && payload.type !== 'nagarsaathi-server-backup') throw new Error('bad format');
  } catch {
    showToast('This is not a valid NagarSaathi backup file.', 'error');
    return;
  }
  const madeOn = new Date(payload.createdAt).toLocaleString('en-IN');
  await sendRestore(
    payload,
    'Restore backup made on ' + madeOn + '?\n\nThis REPLACES the live website data (for everyone) with the data in the file.',
  );
}

// ---------- Moving data saved in this browser (before the server existed) ----------

const BROWSER_DATA_KEYS = [KEYS.listings, KEYS.jobSeekers, KEYS.welfare, KEYS.contributors, KEYS.market, KEYS.news, KEYS.ads, KEYS.centres];

/** True when this browser still holds site data from before the server existed. */
export function hasBrowserData() {
  return BROWSER_DATA_KEYS.some((key) => {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return Array.isArray(value) && value.length > 0;
    } catch {
      return false;
    }
  });
}

/** The old browser backup format, built from this browser's storage. */
function collectBrowserBackup() {
  const data = {};
  keysWithPrefix(KEY_PREFIX).forEach((k) => {
    data[k] = localStorage.getItem(k);
  });
  return { type: 'nagarsaathi-full-backup', version: 1, createdAt: new Date().toISOString(), city: getState().activeCity, data };
}

/** One-time move of this browser's old data into the database. */
export async function uploadBrowserData() {
  const backup = collectBrowserBackup();
  const done = await sendRestore(
    backup,
    'Copy the data saved in THIS browser to the server?\n\nIt replaces the server data for services, job seekers, blood donors, news, ads, centres, contributors and the other sections found in this browser. Download a server backup first if the live site already has new data.',
  );
  if (done) logAdmin('Browser data moved to server', Object.keys(backup.data).length + ' keys');
}

export function exportActivityCsv() {
  const csv = 'Time,Action,Detail\n' + toCsv(readActivityLog().map((r) => [r.t, r.a, r.d]));
  downloadBlob(new Blob([csv], { type: 'text/csv' }), 'nagarsaathi-activity-log.csv');
}

// ---------- Analytics files ----------

export async function backupAnalyticsJson() {
  try {
    const events = await fetchAnalytics();
    const payload = { app: 'NagarSaathi', type: 'analytics-backup', version: 1, exportedAt: new Date().toISOString(), events };
    downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }), 'nagarsaathi-analytics-backup.json');
    showToast('Analytics backup downloaded.', 'success');
  } catch (error) {
    handleRemoteError(error);
  }
}

/** Adds an analytics backup to the server's analytics. Returns true when data changed. */
export async function restoreAnalyticsJson(file) {
  let valid;
  try {
    const payload = JSON.parse((await readFileAsText(file)) || '{}');
    if (payload.type !== 'analytics-backup' || !Array.isArray(payload.events)) throw new Error('Invalid backup format');
    valid = payload.events.filter((e) => e && typeof e === 'object' && typeof e.type === 'string' && typeof e.time === 'string');
  } catch {
    showToast('Could not restore this analytics backup file.', 'error');
    return false;
  }
  if (!window.confirm(`Restore ${valid.length} analytics records? They are added to the server's analytics; exact duplicates are skipped.`)) return false;
  try {
    await mergeAnalyticsEvents(valid);
    showToast('Analytics backup restored.', 'success');
    return true;
  } catch (error) {
    handleRemoteError(error);
    return false;
  }
}

export async function resetAnalytics() {
  if (!window.confirm('Reset ALL analytics on the server (every visitor)? This cannot be undone.')) return false;
  try {
    await resetAnalyticsEvents();
    showToast('Analytics reset.', 'success');
    return true;
  } catch (error) {
    handleRemoteError(error);
    return false;
  }
}

export function exportAnalyticsCsv() {
  const rows = [['Time', 'Event', 'Label', 'Details', 'Session'], ...loadAnalytics().map((e) => [e.time, e.type, e.label, e.detail, e.session])];
  downloadBlob(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8;' }), 'nagarsaathi-analytics.csv');
}
