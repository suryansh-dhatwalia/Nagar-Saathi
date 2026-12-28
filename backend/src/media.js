// Photos and business videos, kept as ordinary files on the server's own disk (MEDIA_DIR).
// On Lightsail that disk is permanent and included in Lightsail snapshots; the admin panel can
// also download everything as one ZIP file (routes/admin.js → /admin/export).
//
//   MEDIA_DIR/photos/<uuid>.jpg               listing, used item, advert and news photos, the logo
//   MEDIA_DIR/videos/unclaimed/<uuid>.mp4     a video uploaded from a form that is not sent yet
//   MEDIA_DIR/videos/listings/<uuid>.mp4      a video attached to a service listing
//
// The website still sends photos inside each form (small compressed pictures); just before a record
// is saved they are written here and the record keeps only a short address (/api/media/photos/...).
// Videos are uploaded on their own first (they are large), with a short-lived signed link.
// Unclaimed videos (abandoned forms) are deleted after 2 days.
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { createWriteStream, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { HttpError } from './collections.js';

export const VIDEO_TYPES = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };
const VIDEO_KEY = /^videos\/(unclaimed|listings)\/[0-9a-f-]{36}\.(mp4|webm|mov)$/;
const PHOTO_NAME = /^photos\/[0-9a-f-]{36}\.(jpg|png|webp|gif)$/;
const PHOTO_URL = /^\/api\/media\/(photos\/[0-9a-f-]{36}\.(?:jpg|png|webp|gif))$/;
const UNCLAIMED_MAX_AGE_MS = 2 * 24 * 60 * 60 * 1000;
const TICKET_SECONDS = 15 * 60;
const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
const PHOTO_TYPES = { jpeg: 'jpg', png: 'png', webp: 'webp', gif: 'gif' };

export const isVideoKey = (key, folder) => typeof key === 'string' && VIDEO_KEY.test(key) && (!folder || key.startsWith(`videos/${folder}/`));
/** The file name of a photo address this server made (/api/media/photos/...), or ''. */
export const photoName = (url) => {
  const match = typeof url === 'string' ? PHOTO_URL.exec(url) : null;
  return match ? match[1] : '';
};

/** Checks the first bytes, so a file is really the kind of picture it says it is. */
function looksLike(kind, bytes) {
  const hex = bytes.subarray(0, 12).toString('hex');
  if (kind === 'jpg') return hex.startsWith('ffd8ff');
  if (kind === 'png') return hex.startsWith('89504e47');
  if (kind === 'gif') return hex.startsWith('47494638');
  if (kind === 'webp') return hex.startsWith('52494646') && bytes.subarray(8, 12).toString() === 'WEBP';
  return false;
}

export function createMediaStore({ config }) {
  const maxBytes = config.videoMaxBytes;
  const enabled = config.videoUploads;
  const root = resolve(config.mediaDir);
  mkdirSync(join(root, 'photos'), { recursive: true });
  mkdirSync(join(root, 'videos', 'unclaimed'), { recursive: true });
  mkdirSync(join(root, 'videos', 'listings'), { recursive: true });

  const pathOf = (name) => {
    const path = resolve(root, name);
    if (!path.startsWith(root + sep)) throw new HttpError(400, 'Bad file name.');
    return path;
  };

  // Upload links are signed with the server secret so only tickets this server issued work.
  const sign = (key, size, type, expires) => createHmac('sha256', config.jwtSecret).update(`${key}|${size}|${type}|${expires}`).digest('base64url');

  function checkType(type, size) {
    if (!enabled) throw new HttpError(503, 'Video uploads are not available yet.');
    if (!VIDEO_TYPES[type]) throw new HttpError(400, 'Please choose an MP4, WebM or MOV video.');
    if (!Number.isInteger(size) || size <= 0) throw new HttpError(400, 'The video file is empty.');
    if (size > maxBytes) throw new HttpError(413, `The video is too large. The limit is ${Math.round(maxBytes / 1024 / 1024)} MB.`);
  }

  function sweepUnclaimed() {
    const dir = join(root, 'videos', 'unclaimed');
    const cutoff = Date.now() - UNCLAIMED_MAX_AGE_MS;
    for (const name of readdirSync(dir)) {
      try {
        if (statSync(join(dir, name)).mtimeMs < cutoff) rmSync(join(dir, name), { force: true });
      } catch {
        /* already gone */
      }
    }
  }

  /** Every stored file, for the ZIP download: { name: 'photos/x.jpg', path, size }. */
  function allFiles() {
    const out = [];
    for (const folder of ['photos', 'videos/listings']) {
      for (const file of readdirSync(join(root, folder))) {
        const name = `${folder}/${file}`;
        if (!PHOTO_NAME.test(name) && !isVideoKey(name, 'listings')) continue;
        const path = join(root, folder, file);
        out.push({ name, path, size: statSync(path).size });
      }
    }
    return out;
  }

  return {
    enabled,
    maxBytes,
    root,
    storage: 'disk',
    publicBase: '/api/media/',

    // ---------- Photos ----------

    /** Writes one picture (a data URL from a form) and returns its address. */
    savePhoto(dataUrl) {
      const match = /^data:image\/(jpeg|png|webp|gif);base64,([A-Za-z0-9+/=\s]+)$/.exec(String(dataUrl));
      if (!match) throw new HttpError(400, 'A photo could not be read. Please choose it again.');
      const kind = PHOTO_TYPES[match[1]];
      const bytes = Buffer.from(match[2], 'base64');
      if (!bytes.length || bytes.length > MAX_PHOTO_BYTES) throw new HttpError(413, 'A photo is too large.');
      if (!looksLike(kind, bytes)) throw new HttpError(400, 'A photo could not be read. Please choose it again.');
      const name = `photos/${randomUUID()}.${kind}`;
      writeFileSync(pathOf(name), bytes);
      return `/api/media/${name}`;
    },

    deletePhoto(url) {
      const name = photoName(url);
      if (name) rmSync(pathOf(name), { force: true });
    },

    // ---------- Videos ----------

    /** Where the browser should PUT the video file. */
    uploadTicket({ type, size }) {
      checkType(type, size);
      sweepUnclaimed();
      const key = `videos/unclaimed/${randomUUID()}.${VIDEO_TYPES[type]}`;
      const expires = Math.floor(Date.now() / 1000) + TICKET_SECONDS;
      const params = new URLSearchParams({ size: String(size), type, expires: String(expires), sig: sign(key, size, type, expires) });
      return { key, url: `/api/media/upload/${key}?${params}`, method: 'PUT', headers: { 'Content-Type': type } };
    },

    /** Receives an upload made with a ticket from uploadTicket(). */
    async receive(req, key) {
      if (!enabled) throw new HttpError(404, 'Not found.');
      if (!isVideoKey(key, 'unclaimed')) throw new HttpError(400, 'Bad video name.');
      const size = Number(req.query.size);
      const type = String(req.query.type || '');
      const expires = Number(req.query.expires);
      const expected = Buffer.from(sign(key, size, type, expires));
      const given = Buffer.from(String(req.query.sig || ''));
      if (expected.length !== given.length || !timingSafeEqual(expected, given)) throw new HttpError(403, 'This upload link is not valid.');
      if (expires * 1000 < Date.now()) throw new HttpError(403, 'This upload link has expired. Please choose the video again.');
      checkType(type, size);
      if (String(req.get('content-type') || '').split(';')[0] !== type) throw new HttpError(400, 'Wrong video type.');
      const path = pathOf(key);
      if (existsSync(path)) throw new HttpError(409, 'This upload link was already used. Please choose the video again.');
      const part = `${path}.${randomUUID()}.part`; // half-finished uploads are swept with the rest
      let received = 0;
      req.on('data', (chunk) => {
        received += chunk.length;
        if (received > size) req.destroy(new HttpError(413, 'The video is larger than announced.'));
      });
      try {
        await pipeline(req, createWriteStream(part, { flags: 'wx' }));
      } catch (error) {
        rmSync(part, { force: true });
        throw error instanceof HttpError ? error : new HttpError(400, 'The upload did not finish. Please try again.');
      }
      if (received !== size) {
        rmSync(part, { force: true });
        throw new HttpError(400, 'The upload did not finish. Please try again.');
      }
      renameSync(part, path);
    },

    /**
     * Attaches an uploaded video to a new listing and returns what the listing stores:
     * { key, type, size }. Each upload can be used only once.
     */
    claim(key) {
      if (!enabled) throw new HttpError(503, 'Video uploads are not available yet.');
      if (!isVideoKey(key, 'unclaimed')) throw new HttpError(400, 'The video could not be found. Please upload it again.');
      const from = pathOf(key);
      if (!existsSync(from)) throw new HttpError(400, 'The video could not be found. Please upload it again.');
      const size = statSync(from).size;
      if (size > maxBytes) {
        rmSync(from, { force: true });
        throw new HttpError(413, 'The video is too large.');
      }
      const ext = key.split('.').pop();
      const finalKey = `videos/listings/${randomUUID()}.${ext}`;
      renameSync(from, pathOf(finalKey));
      return { key: finalKey, type: Object.keys(VIDEO_TYPES).find((t) => VIDEO_TYPES[t] === ext), size };
    },

    /** Deletes a stored video (listing deleted, or the admin removed the video). Never throws. */
    remove(key) {
      if (!isVideoKey(key)) return;
      try {
        rmSync(pathOf(key), { force: true });
      } catch (error) {
        console.warn('Could not delete video ' + key + ': ' + error.message);
      }
    },

    // ---------- Serving and downloading ----------

    /** The file to send for GET /api/media/<name>: photos and attached videos only. */
    fileFor(name) {
      if (!PHOTO_NAME.test(name) && !isVideoKey(name, 'listings')) return null;
      const path = pathOf(name);
      return existsSync(path) ? path : null;
    },

    allFiles,

    stats() {
      const files = allFiles();
      const sum = (list) => list.reduce((n, f) => n + f.size, 0);
      const photos = files.filter((f) => f.name.startsWith('photos/'));
      const videos = files.filter((f) => f.name.startsWith('videos/'));
      return { photos: photos.length, photoBytes: sum(photos), videos: videos.length, videoBytes: sum(videos) };
    },
  };
}
