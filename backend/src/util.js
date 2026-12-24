import { randomBytes } from 'node:crypto';
import { HttpError, ID_PATTERN } from './collections.js';

/** Id in the website's format: prefix-<ms>-<random>. */
export const makeId = (prefix) => `${prefix}-${Date.now()}-${randomBytes(3).toString('hex')}`;

/** The client's id when it is valid, otherwise a new one. */
export const idOr = (value, prefix) => (ID_PATTERN.test(String(value || '')) ? String(value) : makeId(prefix));

export const str = (value, max = 500) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

export function required(value, message) {
  if (!value) throw new HttpError(400, message);
  return value;
}

export const todayDisplayDate = () =>
  new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

/** Accepts an array of image data URLs or http(s) links. */
export function photoList(value, { min, max, message }) {
  const photos = Array.isArray(value) ? value.filter((p) => typeof p === 'string' && /^(data:image\/(jpeg|png|webp);base64,|https?:\/\/)/.test(p)) : [];
  if (photos.length < min || photos.length > max) throw new HttpError(400, message);
  return photos;
}

/** Body must be a plain object. */
export function body(req) {
  const value = req.body;
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new HttpError(400, 'Request body must be a JSON object.');
  return value;
}

/**
 * Keeps only the listed fields of a public form, as plain values: text (trimmed, at most
 * 2000 characters), numbers, true/false, or lists of short texts. Anything else is dropped.
 */
export function formFields(input, fields) {
  const out = {};
  for (const field of fields) {
    const value = input[field];
    if (typeof value === 'string') out[field] = value.trim().slice(0, 2000);
    else if (typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))) out[field] = value;
    else if (Array.isArray(value)) out[field] = value.filter((v) => typeof v === 'string').slice(0, 30).map((v) => v.slice(0, 200));
  }
  return out;
}

/** An http(s) link, or '' (blocks javascript: and other link types). */
export const httpUrl = (value) => {
  const text = str(value, 1000);
  return /^https?:\/\/[^\s]+$/i.test(text) ? text : '';
};
