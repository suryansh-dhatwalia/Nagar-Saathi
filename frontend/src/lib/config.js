/**
 * Build-time configuration (see `.env.example`).
 * VITE_GOOGLE_CLIENT_ID enables verified Google sign-in for every visitor;
 * an admin can still override it per browser from Admin → Site Reviews.
 */
export const DEFAULT_GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
