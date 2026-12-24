/** Average star rating ("New" when unrated) and review count for a listing. */
export function listingRatingSummary(item) {
  const reviews = Array.isArray(item.reviews) ? item.reviews : [];
  if (reviews.length === 0) return { avg: 'New', count: 0 };
  const sum = reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
  return { avg: (sum / reviews.length).toFixed(1), count: reviews.length };
}
