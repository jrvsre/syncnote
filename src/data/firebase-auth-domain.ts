/**
 * Host that Google should show during sign-in while the app is served from
 * Vercel. The Firebase helper pages are reverse-proxied on this same host.
 */
export const PRODUCTION_AUTH_DOMAIN = "syncnote-live.vercel.app";

/**
 * On the production host, use that host as `authDomain` so Google shows
 * `syncnote-live.vercel.app` instead of `<project>.firebaseapp.com`.
 * Local development keeps the configured Firebase auth domain.
 */
export function resolveFirebaseAuthDomain(
  configured: string,
  hostname: string | undefined,
): string {
  if (hostname === PRODUCTION_AUTH_DOMAIN) return PRODUCTION_AUTH_DOMAIN;
  return configured;
}
