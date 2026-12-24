/** Formatting and small text helpers. */

export const formatINR = (num) => '₹' + Number(num || 0).toLocaleString('en-IN');

export function maskEmail(email) {
  const [user, domain] = String(email).split('@');
  return (user || '').slice(0, 2) + '***@' + (domain || '');
}

export const stars = (rating) => '★'.repeat(rating) + '☆'.repeat(5 - rating);

export const plural = (n, word, suffix = 's') => `${word}${n === 1 ? '' : suffix}`;

/** Keeps digits and a leading "+" so the value is usable in a `tel:` link. */
export const telDigits = (number) => String(number || '').replace(/[^0-9+]/g, '');

export const onlyDigits = (text) => String(text || '').replace(/\D/g, '');

export const todayDisplayDate = () =>
  new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Unique id with the given prefix: time-based like the original ids, plus a random part so
 *  two visitors submitting in the same millisecond never collide on the server. */
export const makeId = (prefix) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

/** e.g. "21 Dec 2026" for a timestamp. */
export const displayDate = (ts) => new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
