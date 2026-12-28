/**
 * A citizen's account: everything linked to their Google-verified email.
 * Used when the person deletes their own profile, and when a Super Admin deletes an account.
 *
 * Service listings, job seeker profiles and contributor records are not linked to an email
 * (they are registered without signing in), so they are not part of the account.
 */
const PARTS = [
  ['usedItems', 'market_items', 'seller_email'],
  ['donorProfiles', 'welfare_submissions', 'owner_email'],
  ['ratings', 'listing_reviews', 'user_email'],
  ['siteReviews', 'site_reviews', 'email'],
  ['forumPosts', 'community_posts', 'author_email'],
];

/** How many records of each kind belong to this email. */
export async function accountSummary(repo, email, q = repo.query) {
  const counts = {};
  for (const [key, table, column] of PARTS) {
    const { rows } = await q(`SELECT count(*)::int AS n FROM ${table} WHERE ${column} = $1`, [email]);
    counts[key] = rows[0].n;
  }
  return counts;
}

/** Deletes the account and everything linked to it, in one transaction. Returns the counts. */
export async function deleteAccount(repo, email) {
  let usedItems = [];
  const result = await repo.tx(async (q) => {
    const counts = await accountSummary(repo, email, q);
    usedItems = (await q('SELECT data FROM market_items WHERE seller_email = $1', [email])).rows.map((r) => r.data);
    for (const [, table, column] of PARTS) await q(`DELETE FROM ${table} WHERE ${column} = $1`, [email]);
    await q('DELETE FROM user_sessions WHERE email = $1', [email]);
    const { rows } = await q('DELETE FROM users WHERE email = $1 RETURNING email', [email]);
    return { ...counts, account: rows.length };
  });
  if (repo.forgetPhotos) await repo.forgetPhotos('market', usedItems); // their photo files
  return result;
}

export const describeCounts = (counts) =>
  [
    ['usedItems', 'used item(s)'],
    ['donorProfiles', 'donor profile(s)'],
    ['ratings', 'rating(s)'],
    ['siteReviews', 'site review(s)'],
    ['forumPosts', 'forum post(s)'],
  ]
    .filter(([key]) => counts[key])
    .map(([key, label]) => counts[key] + ' ' + label)
    .join(', ') || 'no linked records';
