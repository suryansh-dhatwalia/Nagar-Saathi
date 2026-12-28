// Business videos. Each service listing may have one short video.
//
// Production (MEDIA_S3_BUCKET set): the browser uploads straight to a private S3 bucket with a
// short-lived signed link (the video never passes through this server), and CloudFront serves it
// at /media/<key>. Local development: the browser uploads to this server, which keeps the file in
// LOCAL_DATA_DIR/media and serves it at /api/media/<key>.
//
// Every upload first lands under videos/unclaimed/. Submitting the listing "claims" it: the server
// checks the size and moves it to videos/listings/. Unclaimed uploads (abandoned forms) are
// deleted after 2 days (an S3 lifecycle rule in production; a sweep here locally).
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { createWriteStream, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { HttpError } from './collections.js';

export const VIDEO_TYPES = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };
const KEY_PATTERN = /^videos\/(unclaimed|listings)\/[0-9a-f-]{36}\.(mp4|webm|mov)$/;
const UNCLAIMED_MAX_AGE_MS = 2 * 24 * 60 * 60 * 1000;
const TICKET_SECONDS = 15 * 60;

export const isVideoKey = (key, folder) => typeof key === 'string' && KEY_PATTERN.test(key) && (!folder || key.startsWith(`videos/${folder}/`));

export function createMediaStore({ config }) {
  const s3 = !!config.mediaBucket;
  const maxBytes = config.videoMaxBytes;
  // Production without a bucket would keep videos on the server's own disk and lose them on the
  // next deploy, so uploads are switched off there.
  const enabled = config.videoUploads && (s3 || !config.production);
  const root = resolve(config.mediaDir);
  const objectKey = (key) => config.mediaPrefix + key;

  let clientPromise;
  const aws = () => {
    clientPromise ||= Promise.all([import('@aws-sdk/client-s3'), import('@aws-sdk/s3-request-presigner')]).then(([m, presigner]) => ({
      m,
      presigner,
      client: new m.S3Client({ region: config.awsRegion || undefined }),
    }));
    return clientPromise;
  };

  const localPath = (key) => {
    const path = resolve(root, key);
    if (!path.startsWith(root + sep)) throw new HttpError(400, 'Bad video name.');
    return path;
  };

  // Local upload links are signed with the server secret so only tickets this server issued work.
  const sign = (key, size, type, expires) => createHmac('sha256', config.jwtSecret).update(`${key}|${size}|${type}|${expires}`).digest('base64url');

  function checkType(type, size) {
    if (!enabled) throw new HttpError(503, 'Video uploads are not available yet.');
    if (!VIDEO_TYPES[type]) throw new HttpError(400, 'Please choose an MP4, WebM or MOV video.');
    if (!Number.isInteger(size) || size <= 0) throw new HttpError(400, 'The video file is empty.');
    if (size > maxBytes) throw new HttpError(413, `The video is too large. The limit is ${Math.round(maxBytes / 1024 / 1024)} MB.`);
  }

  function sweepLocalUnclaimed() {
    const dir = join(root, 'videos', 'unclaimed');
    if (!existsSync(dir)) return;
    const cutoff = Date.now() - UNCLAIMED_MAX_AGE_MS;
    for (const name of readdirSync(dir)) {
      try {
        if (statSync(join(dir, name)).mtimeMs < cutoff) rmSync(join(dir, name), { force: true });
      } catch {
        /* already gone */
      }
    }
  }

  return {
    enabled,
    storage: s3 ? 's3' : 'local',
    maxBytes,
    publicBase: config.mediaPublicBase || (s3 ? '/media/' : '/api/media/'),

    /** Where the browser should PUT the file. */
    async uploadTicket({ type, size }) {
      checkType(type, size);
      const key = `videos/unclaimed/${randomUUID()}.${VIDEO_TYPES[type]}`;
      if (s3) {
        const { m, presigner, client } = await aws();
        const command = new m.PutObjectCommand({ Bucket: config.mediaBucket, Key: objectKey(key), ContentType: type, ContentLength: size });
        const url = await presigner.getSignedUrl(client, command, { expiresIn: TICKET_SECONDS, signableHeaders: new Set(['content-type', 'content-length']) });
        return { key, url, method: 'PUT', headers: { 'Content-Type': type } };
      }
      sweepLocalUnclaimed();
      const expires = Math.floor(Date.now() / 1000) + TICKET_SECONDS;
      const query = new URLSearchParams({ size: String(size), type, expires: String(expires), sig: sign(key, size, type, expires) });
      return { key, url: `/api/media/upload/${key}?${query}`, method: 'PUT', headers: { 'Content-Type': type } };
    },

    /** Local only: receives an upload made with a ticket from uploadTicket(). */
    async receiveLocal(req, key) {
      if (s3 || !enabled) throw new HttpError(404, 'Not found.');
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
      const path = localPath(key);
      mkdirSync(dirname(path), { recursive: true });
      let received = 0;
      req.on('data', (chunk) => {
        received += chunk.length;
        if (received > size) req.destroy(new HttpError(413, 'The video is larger than announced.'));
      });
      try {
        await pipeline(req, createWriteStream(path));
      } catch (error) {
        rmSync(path, { force: true });
        throw error instanceof HttpError ? error : new HttpError(400, 'The upload did not finish. Please try again.');
      }
      if (received !== size) {
        rmSync(path, { force: true });
        throw new HttpError(400, 'The upload did not finish. Please try again.');
      }
    },

    /**
     * Moves an uploaded video to the listing area after checking it, and returns what the listing
     * stores: { key, type, size }.
     */
    async claim(key) {
      if (!enabled) throw new HttpError(503, 'Video uploads are not available yet.');
      if (!isVideoKey(key, 'unclaimed')) throw new HttpError(400, 'The video could not be found. Please upload it again.');
      const ext = key.split('.').pop();
      const type = Object.keys(VIDEO_TYPES).find((t) => VIDEO_TYPES[t] === ext);
      const finalKey = `videos/listings/${randomUUID()}.${ext}`;
      if (s3) {
        const { m, client } = await aws();
        let head;
        try {
          head = await client.send(new m.HeadObjectCommand({ Bucket: config.mediaBucket, Key: objectKey(key) }));
        } catch {
          throw new HttpError(400, 'The video could not be found. Please upload it again.');
        }
        if (!head.ContentLength || head.ContentLength > maxBytes) {
          await client.send(new m.DeleteObjectCommand({ Bucket: config.mediaBucket, Key: objectKey(key) }));
          throw new HttpError(413, 'The video is too large.');
        }
        await client.send(new m.CopyObjectCommand({
          Bucket: config.mediaBucket,
          Key: objectKey(finalKey),
          CopySource: `${config.mediaBucket}/${objectKey(key)}`,
          ContentType: type,
          CacheControl: 'public, max-age=31536000, immutable',
          MetadataDirective: 'REPLACE',
        }));
        await client.send(new m.DeleteObjectCommand({ Bucket: config.mediaBucket, Key: objectKey(key) }));
        return { key: finalKey, type, size: head.ContentLength };
      }
      const from = localPath(key);
      if (!existsSync(from)) throw new HttpError(400, 'The video could not be found. Please upload it again.');
      const size = statSync(from).size;
      if (size > maxBytes) {
        rmSync(from, { force: true });
        throw new HttpError(413, 'The video is too large.');
      }
      const to = localPath(finalKey);
      mkdirSync(dirname(to), { recursive: true });
      renameSync(from, to);
      return { key: finalKey, type, size };
    },

    /** Deletes a stored video (listing deleted, or the admin removed the video). Never throws. */
    async remove(key) {
      if (!isVideoKey(key)) return;
      try {
        if (s3) {
          const { m, client } = await aws();
          await client.send(new m.DeleteObjectCommand({ Bucket: config.mediaBucket, Key: objectKey(key) }));
        } else {
          rmSync(localPath(key), { force: true });
        }
      } catch (error) {
        console.warn('Could not delete video ' + key + ': ' + error.message);
      }
    },

    /** Local only: the file to stream for GET /api/media/<key> (claimed videos only). */
    localFile(key) {
      if (s3 || !isVideoKey(key, 'listings')) return null;
      const path = localPath(key);
      return existsSync(path) ? path : null;
    },
  };
}
