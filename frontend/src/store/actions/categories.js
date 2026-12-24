import { CATEGORY_DEFAULTS, compareCategoryNames } from '../../constants/categories';
import { getState, setState } from '../store';
import { logAdmin } from './activityLog';
import { adminSetting, adminSync } from './sync';
import { showToast } from './toast';
import { closeModal } from './ui';

/** A copy of the current overrides, safe to change. */
const loadCategoryOverrides = () => JSON.parse(JSON.stringify(getState().categoryOverrides || {}));

function saveCategoryOverrides(overrides) {
  setState({ categoryOverrides: overrides });
  adminSetting('categoryOverrides', overrides);
}

/**
 * Applies a new category list (and the listings it moved or removed), saves the changed
 * listings, and keeps filter selections valid: a selection whose name no longer exists
 * falls back to "All".
 */
function commitCategories(categories, listings = getState().listings) {
  const s = getState();
  const names = new Set(categories.map((c) => c.name));
  const directory = names.has(s.directory.category) ? s.directory : { ...s.directory, category: 'ALL', doctorSub: 'ALL' };
  setState({ categories, listings, directory });
  adminSync('listings', s.listings, listings);
}

export function renameCategory(key, rawName, rawEmoji) {
  const categories = getState().categories;
  const cat = categories.find((x) => x.key === key);
  if (!cat) return;
  const newName = (rawName || '').trim();
  const newEmoji = (rawEmoji || '').trim() || cat.emoji;
  if (newName.length < 2) {
    showToast('Category name is too short.', 'error');
    return;
  }
  if (categories.some((x) => x !== cat && x.name.toLowerCase() === newName.toLowerCase())) {
    showToast('Another category already has this name.', 'error');
    return;
  }
  const changed = cat.name !== newName || cat.emoji !== newEmoji;
  const oldName = cat.name;
  const overrides = loadCategoryOverrides();
  overrides.renames = overrides.renames || {};
  if (newName === cat.key && !cat.custom) delete overrides.renames[key];
  else overrides.renames[key] = { name: newName, emoji: newEmoji };
  saveCategoryOverrides(overrides);

  commitCategories(
    categories.map((c) => (c === cat ? { ...c, name: newName, emoji: newEmoji } : c)),
    getState().listings.map((l) => (l.category === oldName ? { ...l, category: newName } : l)),
  );
  if (changed) logAdmin('Renamed category', [key, rawName, rawEmoji].filter((a) => typeof a === 'string').join(' → '));
  showToast('Category updated: ' + newEmoji + ' ' + newName, 'success');
}

export function addCategory(rawName, rawEmoji) {
  const name = rawName.trim();
  const emoji = rawEmoji.trim() || '📌';
  const categories = getState().categories;
  if (name.length < 2) {
    showToast('Enter a category name.', 'error');
    return false;
  }
  if (categories.some((x) => x.name.toLowerCase() === name.toLowerCase())) {
    showToast('This category already exists.', 'error');
    return false;
  }
  const overrides = loadCategoryOverrides();
  overrides.customs = overrides.customs || [];
  overrides.customs.push({ key: name, emoji });
  saveCategoryOverrides(overrides);
  commitCategories([...categories, { key: name, name, emoji, custom: true }]);
  logAdmin('Added category', '');
  showToast('New category added: ' + emoji + ' ' + name, 'success');
  return true;
}

/**
 * Deletes a category. Its listings are moved to `target` (a category name)
 * or removed when `target === '__delete__'`.
 */
export function confirmDeleteCategory(key, target) {
  const s = getState();
  const cat = s.categories.find((x) => x.key === key);
  if (!cat) return;
  const count = s.listings.filter((l) => l.category === cat.name).length;
  let listings = s.listings;
  if (count) {
    listings =
      target === '__delete__'
        ? listings.filter((l) => l.category !== cat.name)
        : listings.map((l) => (l.category === cat.name ? { ...l, category: target } : l));
  }
  const overrides = loadCategoryOverrides();
  if (cat.custom) {
    overrides.customs = (overrides.customs || []).filter((x) => x.key !== key);
    if (overrides.renames) delete overrides.renames[key];
  } else {
    overrides.deleted = overrides.deleted || [];
    if (!overrides.deleted.includes(key)) overrides.deleted.push(key);
  }
  saveCategoryOverrides(overrides);
  commitCategories(s.categories.filter((c) => c !== cat), listings);
  closeModal('categoryDelete');
  const outcome = target === '__delete__' ? ' (' + count + ' listings deleted)' : ' (' + count + ' listings moved to ' + target + ')';
  logAdmin('Deleted category', cat.name + (count ? outcome : ''));
  showToast('Category deleted: ' + cat.name, 'success');
}

export function requestDeleteCategory(key) {
  if (getState().categories.length <= 1) {
    showToast('You cannot delete the last category.', 'error');
    return;
  }
  setState({ modals: { ...getState().modals, categoryDelete: key } });
}

export function restoreCategory(key) {
  const categories = getState().categories;
  const original = CATEGORY_DEFAULTS.find((x) => x.key === key);
  if (!original || categories.some((x) => x.key === key)) return;
  const overrides = loadCategoryOverrides();
  overrides.deleted = (overrides.deleted || []).filter((k) => k !== key);
  const rename = (overrides.renames || {})[key];
  let name = rename && rename.name ? rename.name : original.name;
  if (categories.some((x) => x.name.toLowerCase() === name.toLowerCase())) name = original.name + ' (restored)';
  saveCategoryOverrides(overrides);
  commitCategories([...categories, { key: original.key, name, emoji: (rename && rename.emoji) || original.emoji }].sort(compareCategoryNames));
  logAdmin('Restored category', name);
  showToast('Category restored: ' + name, 'success');
}

/** Default categories the admin has deleted (restorable). */
export function deletedDefaultCategories() {
  const overrides = getState().categoryOverrides || {};
  return (overrides.deleted || []).map((k) => CATEGORY_DEFAULTS.find((d) => d.key === k)).filter(Boolean);
}
