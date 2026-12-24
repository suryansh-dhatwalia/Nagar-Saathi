import { todayStr } from './dates';

/** Active highlights whose "until" date has not passed. */
export function liveHighlights(highlights) {
  const today = todayStr();
  return highlights.filter((h) => h.active !== false && (!h.until || h.until >= today));
}
