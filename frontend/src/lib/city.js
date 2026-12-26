/**
 * The selected city (top bar) decides which city a form saves to and which records a page shows.
 * Records saved before cities were stored have no city: they belong to Tinsukia, the first city.
 */
export const DEFAULT_CITY = 'Tinsukia';

export const cityOf = (record) => (record && record.city) || DEFAULT_CITY;

/** Filter for lists: keeps only the records of `city`. */
export const inCity = (city) => (record) => cityOf(record) === (city || DEFAULT_CITY);

/** News saved as a draft in the admin panel is never shown on the public pages. */
export const isPublished = (news) => news && news.published !== false;

/** The published news of one city, newest first. */
export const cityNewsOf = (newsItems, city) => newsItems.filter((n) => isPublished(n) && inCity(city)(n));
