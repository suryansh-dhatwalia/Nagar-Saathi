import { CATEGORY_DEFAULTS, compareCategoryNames } from '../constants/categories';

/**
 * Admin category overrides (saved on the server as the "categoryOverrides" setting):
 * { renames: { [key]: { name, emoji } }, customs: [{ key, emoji }], deleted: [key] }
 */

/** Builds the live category list from the defaults plus admin overrides, always in A–Z order
 *  (categories the admin adds or renames take their alphabetical place). */
export function buildCategories(overrides = {}) {
  const list = CATEGORY_DEFAULTS.map((c) => ({ ...c }));
  (overrides.customs || []).forEach((c) => {
    if (!list.some((x) => x.key === c.key)) list.push({ key: c.key, name: c.key, emoji: c.emoji || '📌', custom: true });
  });
  list.forEach((c) => {
    const rename = (overrides.renames || {})[c.key];
    if (rename) {
      c.name = rename.name || c.name;
      c.emoji = rename.emoji || c.emoji;
    }
  });
  const deleted = overrides.deleted || [];
  return list.filter((c) => !deleted.includes(c.key)).sort(compareCategoryNames);
}

/** Maps a (possibly renamed) category name to its stable key; unknown names map to themselves. */
export function categoryKey(categories, name) {
  const found = categories.find((c) => c.name === name);
  return found ? found.key : name;
}
