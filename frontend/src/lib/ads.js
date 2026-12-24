import { HOME_BANNER_CAPACITY } from '../constants/content';
import { addDaysStr, addMonthsInclusive, fmtDay, todayStr } from './dates';

/** Banner booking rules: 4 home-page banner spaces, each ad runs from `start` to `end` (inclusive). */

export const isHomeAd = (ad) => ad.placement === 'home' || ad.placement === 'both';
export const isProfileAd = (ad) => ad.placement === 'profile' || ad.placement === 'both';

export function adIsActive(ad, day = todayStr()) {
  return (!ad.start || ad.start <= day) && (!ad.end || ad.end >= day);
}

/** 'scheduled' | 'expired' | 'live' | 'open' (no end date). */
export function adStatus(ad) {
  const today = todayStr();
  if (ad.start && ad.start > today) return 'scheduled';
  if (ad.end && ad.end < today) return 'expired';
  return ad.end ? 'live' : 'open';
}

export function activeHomeAds(ads) {
  return ads
    .filter((a) => isHomeAd(a) && adIsActive(a))
    .sort((x, y) => (x.start || '').localeCompare(y.start || ''))
    .slice(0, HOME_BANNER_CAPACITY);
}

/** Returns a conflict description when all home spaces are taken somewhere in [start, end], else null. */
export function homeCapacityConflict(ads, start, end, excludeId) {
  const overlapping = ads.filter(
    (a) => a.id !== excludeId && isHomeAd(a) && (!a.start || a.start <= end) && (!a.end || a.end >= start),
  );
  if (overlapping.length < HOME_BANNER_CAPACITY) return null;
  const points = new Set([start]);
  overlapping.forEach((a) => {
    if (a.start && a.start > start && a.start <= end) points.add(a.start);
  });
  for (const day of points) {
    const active = overlapping.filter((a) => (!a.start || a.start <= day) && (!a.end || a.end >= day));
    if (active.length >= HOME_BANNER_CAPACITY) {
      const ends = active.map((a) => a.end || '').filter(Boolean).sort();
      const free = ends.length === active.length ? addDaysStr(ends[0], 1) : '';
      return {
        date: day,
        free,
        message:
          'All 4 home banner spaces are already booked on ' + fmtDay(day) + '. ' +
          (free ? 'First free date: ' + fmtDay(free) + '.' : 'Existing ads have no end date — set an end date on them first.'),
      };
    }
  }
  return null;
}

/** Start/end of a new booking from the admin form values. */
export function bookingWindow({ start, duration, customEnd }) {
  const s = start || todayStr();
  const dur = duration || '1';
  const end = dur === 'custom' ? customEnd || '' : addMonthsInclusive(s, Number(dur));
  return { start: s, end, dur };
}

/** Home banner availability summary shown to advertisers and admins. */
export function homeAvailability(ads) {
  const active = activeHomeAds(ads);
  const booked = active.length;
  const vacant = HOME_BANNER_CAPACITY - booked;
  const ends = active.map((a) => a.end || '').filter(Boolean).sort();
  const nextFree = vacant === 0 && ends.length === active.length ? addDaysStr(ends[0], 1) : '';
  return { booked, vacant, nextFree };
}
