import bcrypt from 'bcryptjs';
import { SignJWT, createRemoteJWKSet, jwtVerify } from 'jose';
import { HttpError } from './collections.js';

const ADMIN_SESSION = '12h';
const BCRYPT_ROUNDS = 12;
const WEAK_PASSWORDS = ['123456', '1234567', '12345678', 'password', 'admin', 'admin123', 'qwerty', '111111', '000000', 'nagarsaathi'];

export const hashPassword = (password) => bcrypt.hash(password, BCRYPT_ROUNDS);
export const checkPassword = (password, hash) => bcrypt.compare(password, hash);

/** Returns an error message for a weak or mismatched new password, or ''. */
export function passwordProblem(password, confirm) {
  if (typeof password !== 'string' || password.length < 8) return 'Password must be at least 8 characters.';
  if (password.length > 200) return 'Password is too long.';
  if (WEAK_PASSWORDS.includes(password.toLowerCase())) return 'Choose a stronger password.';
  if (confirm !== undefined && password !== confirm) return 'Passwords do not match.';
  return '';
}

// ---------- Google ID tokens ----------

const GOOGLE_JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

/**
 * Verifies a Google Identity Services ID token: signature (Google's public keys), issuer,
 * audience (our client id), expiry, and that Google has verified the email address.
 */
export async function verifyGoogleIdToken(credential, clientId) {
  if (!clientId) throw new HttpError(503, 'Google sign-in is not configured on the server.');
  try {
    const { payload } = await jwtVerify(String(credential || ''), GOOGLE_JWKS, {
      issuer: ['https://accounts.google.com', 'accounts.google.com'],
      audience: clientId,
    });
    if (!payload.email || payload.email_verified !== true) throw new Error('email not verified');
    return { email: String(payload.email).toLowerCase(), name: String(payload.name || ''), picture: String(payload.picture || '') };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(401, 'Google sign-in could not be verified. Please try again.');
  }
}

// ---------- Admin session tokens (signed by this server, kept in the admin page's memory) ----------

export function createTokens(secret) {
  const key = new TextEncoder().encode(secret);
  const sign = (claims, expiresIn) =>
    new SignJWT(claims).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime(expiresIn).sign(key);
  const verify = async (token, kind) => {
    try {
      const { payload } = await jwtVerify(token, key, { algorithms: ['HS256'] });
      return payload.kind === kind ? payload : null;
    } catch {
      return null;
    }
  };
  return {
    signAdmin: (admin) => sign({ kind: 'admin', sub: String(admin.id), tv: admin.token_version }, ADMIN_SESSION),
    verifyAdmin: (token) => verify(token, 'admin'),
  };
}

// ---------- Rate limiting (per client IP, in memory) ----------

/** Allows `limit` hits per `windowMs` for each key. Returns a function key → boolean (allowed). */
export function rateLimiter(limit, windowMs) {
  const hits = new Map();
  return (key) => {
    const now = Date.now();
    const entry = hits.get(key);
    if (!entry || now - entry.start > windowMs) {
      hits.set(key, { start: now, count: 1 });
      if (hits.size > 10000) {
        for (const [k, v] of hits) if (now - v.start > windowMs) hits.delete(k);
      }
      return true;
    }
    entry.count += 1;
    return entry.count <= limit;
  };
}
