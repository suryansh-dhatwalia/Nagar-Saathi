// Photos as files on the server (see media.js).
//
// The website sends photos as small compressed pictures inside each form (data URLs). Just before a
// record is saved, this writes each of those pictures to MEDIA_DIR/photos and puts its short address
// (/api/media/photos/...) in the record, so the database keeps only links. Photos dropped from a
// record, or belonging to a deleted record, are deleted from the disk afterwards.
import { HttpError } from './collections.js';

/** Which fields of which records hold photos. */
const PHOTO_FIELDS = {
  listings: { list: ['photos'] },
  market: { list: ['photos'] },
  ads: { one: ['imageUrl'] },
  newsItems: { one: ['image'] },
};
const PHOTO_SETTINGS = { siteContent: ['logo'] };

const isDataPhoto = (value) => typeof value === 'string' && /^data:image\/(jpeg|png|webp|gif);base64,/.test(value);

function photosOf(fields, record) {
  if (!fields || !record) return [];
  const out = [];
  (fields.list || []).forEach((f) => Array.isArray(record[f]) && out.push(...record[f]));
  (fields.one || []).forEach((f) => out.push(record[f]));
  return out.filter((p) => typeof p === 'string');
}

/**
 * Returns a repository that keeps photos as files. Every save and delete in the app goes through
 * these functions, so no route needs to know about photo files.
 */
export function withPhotoFiles(repo, media) {
  async function upload(value) {
    if (!isDataPhoto(value)) return value;
    return media.savePhoto(value);
  }

  async function moveToFiles(fields, record) {
    if (!fields || !record) return { record, uploaded: [] };
    const copy = { ...record };
    const uploaded = [];
    const store = async (value) => {
      const next = await upload(value);
      if (next !== value) uploaded.push(next);
      return next;
    };
    try {
      for (const f of fields.list || []) if (Array.isArray(copy[f])) copy[f] = await Promise.all(copy[f].map(store));
      for (const f of fields.one || []) if (copy[f] !== undefined) copy[f] = await store(copy[f]);
    } catch (error) {
      await deleteAll(uploaded);
      if (error instanceof HttpError) throw error;
      console.warn('Saving a photo failed: ' + error.message);
      throw new HttpError(500, 'The photos could not be saved. Please try again in a minute.');
    }
    return { record: copy, uploaded };
  }

  /** Deletes photo files this server saved; anything else (links, old inline photos) is ignored. */
  async function deleteAll(urls) {
    for (const url of new Set(urls)) {
      try {
        media.deletePhoto(url);
      } catch (error) {
        console.warn('Could not delete photo ' + url + ': ' + error.message);
      }
    }
  }

  const removed = (before, after) => {
    const keep = new Set(after);
    return before.filter((p) => !keep.has(p));
  };

  return {
    ...repo,

    async upsert(name, record, options = {}) {
      const fields = PHOTO_FIELDS[name];
      if (!fields) return repo.upsert(name, record, options);
      const old = options.insertOnly || !record || !record.id ? null : await repo.get(name, record.id, options.q);
      const moved = await moveToFiles(fields, record);
      let saved;
      try {
        saved = await repo.upsert(name, moved.record, options);
      } catch (error) {
        await deleteAll(moved.uploaded);
        throw error;
      }
      if (!saved) await deleteAll(moved.uploaded);
      else Object.assign(record, moved.record); // the caller's answer shows the photo addresses
      if (saved && old) await deleteAll(removed(photosOf(fields, old), photosOf(fields, moved.record)));
      return saved;
    },

    async remove(name, id, q) {
      const fields = PHOTO_FIELDS[name];
      const old = fields ? await repo.get(name, id, q) : null;
      const gone = await repo.remove(name, id, q);
      if (gone && old) await deleteAll(photosOf(fields, old));
      return gone;
    },

    async setSetting(key, value, ...rest) {
      const fields = PHOTO_SETTINGS[key];
      if (!fields || !value || typeof value !== 'object') return repo.setSetting(key, value, ...rest);
      const old = (await repo.getSettings([key], ...rest))[key];
      const moved = await moveToFiles({ one: fields }, value);
      await repo.setSetting(key, moved.record, ...rest);
      if (old && typeof old === 'object') await deleteAll(removed(photosOf({ one: fields }, old), photosOf({ one: fields }, moved.record)));
    },

    /** For records deleted directly with SQL (deleting a whole account): removes their photos. */
    async forgetPhotos(name, records) {
      await deleteAll(records.flatMap((r) => photosOf(PHOTO_FIELDS[name], r)));
    },
  };
}
