import {
  LEGACY_SITE_HOST,
  SITE_HOST,
  SITE_WWW_HOST,
} from "@/lib/site-metadata";

/**
 * Production hosts that should appear on the Google sign-in screen.
 * Each host reverse-proxies `/__/auth/*` to Firebase.
 */
export const PRODUCTION_AUTH_HOSTS = [
  SITE_HOST,
  SITE_WWW_HOST,
  LEGACY_SITE_HOST,
] as const;

/** Canonical production host used in comments and older tests. */
export const PRODUCTION_AUTH_DOMAIN = SITE_HOST;

/**
 * On a production host, use that host as `authDomain` so Google shows
 * the address the person opened. Local development keeps the configured
 * Firebase auth domain.
 */
export function resolveFirebaseAuthDomain(
  configured: string,
  hostname: string | undefined,
): string {
  if (
    hostname &&
    (PRODUCTION_AUTH_HOSTS as readonly string[]).includes(hostname)
  ) {
    return hostname;
  }
  return configured;
}
