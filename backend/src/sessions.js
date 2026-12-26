import { createHash, randomBytes } from 'node:crypto';

/**
 * Citizen sessions after Google sign-in.
 *
 * The browser gets a random token in an HttpOnly cookie (page scripts cannot read it, so an
 * injected script cannot steal it). SameSite=Lax keeps other sites from sending it with their
 * requests, and changes also need the X-NS-Client header, which other sites cannot add
 * without CORS permission. The database stores only the token's SHA-256 hash, so sessions
 * can be expired, logged out and revoked from the server.
 */
export const SESSION_COOKIE = 'ns_session';
export const SESSION_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

const hashToken = (token) => createHash('sha256').update(token).digest('hex');

/** Reads one cookie from the request (no cookie library needed for this). */
export function readCookie(req, name) {
  const header = req.get('cookie') || '';
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index > 0 && part.slice(0, index).trim() === name) {
      try {
        return decodeURIComponent(part.slice(index + 1).trim());
      } catch {
        return '';
      }
    }
  }
  return '';
}

export function createSessions(repo, { secureCookies }) {
  const cookieOptions = (maxAgeSeconds) =>
    [`Path=/api`, 'HttpOnly', 'SameSite=Lax', secureCookies ? 'Secure' : '', `Max-Age=${maxAgeSeconds}`].filter(Boolean).join('; ');

  /** Starts a session for a verified email and sets its cookie on the response. */
  async function start(res, email) {
    const token = randomBytes(32).toString('base64url');
    const expires = new Date(Date.now() + SESSION_DAYS * DAY_MS);
    // Housekeeping: forget this user's finished sessions.
    await repo.query('DELETE FROM user_sessions WHERE email = $1 AND (expires_at < now() OR revoked_at IS NOT NULL)', [email]);
    await repo.query('INSERT INTO user_sessions (token_hash, email, expires_at) VALUES ($1, $2, $3)', [hashToken(token), email, expires.toISOString()]);
    res.append('Set-Cookie', `${SESSION_COOKIE}=${token}; ${cookieOptions(SESSION_DAYS * 24 * 60 * 60)}`);
  }

  /** The signed-in user for this request ({ email, name, picture }), or null. */
  async function find(req) {
    const token = readCookie(req, SESSION_COOKIE);
    if (!token || token.length > 100) return null;
    const { rows } = await repo.query(
      `SELECT s.email, s.created_at, u.name, u.picture FROM user_sessions s JOIN users u ON u.email = s.email
       WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now()`,
      [hashToken(token)],
    );
    return rows[0] || null;
  }

  /** Logout: ends this browser's session and clears its cookie. */
  async function end(req, res) {
    const token = readCookie(req, SESSION_COOKIE);
    if (token) await repo.query('UPDATE user_sessions SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL', [hashToken(token)]);
    res.append('Set-Cookie', `${SESSION_COOKIE}=; ${cookieOptions(0)}`);
  }

  /** Ends every session of one user (admin action, e.g. a misused account). Returns how many. */
  async function revokeAll(email) {
    const { rows } = await repo.query(
      'UPDATE user_sessions SET revoked_at = now() WHERE email = $1 AND revoked_at IS NULL AND expires_at > now() RETURNING token_hash',
      [email],
    );
    return rows.length;
  }

  return { start, find, end, revokeAll };
}
