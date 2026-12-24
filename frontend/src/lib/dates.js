/** Local-time calendar helpers working on `YYYY-MM-DD` strings. */

export const isoDay = (date) => date.toLocaleDateString('en-CA');
export const todayStr = () => isoDay(new Date());

export function addDaysStr(str, n) {
  const [y, m, d] = str.split('-').map(Number);
  return isoDay(new Date(y, m - 1, d + n));
}

/** End date (inclusive) of a booking that starts on `str` and lasts `n` calendar months. */
export function addMonthsInclusive(str, n) {
  const [y, m, d] = str.split('-').map(Number);
  const first = new Date(y, m - 1 + n, 1);
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  if (d > daysInMonth) return isoDay(new Date(first.getFullYear(), first.getMonth(), daysInMonth));
  return addDaysStr(isoDay(new Date(first.getFullYear(), first.getMonth(), d)), -1);
}

export function fmtDay(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000);
