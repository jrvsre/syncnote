import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  ReCaptchaV3Provider,
} from "firebase/app-check";
import type { FirebaseApp } from "firebase/app";

export type AppCheckProviderName = "enterprise" | "v3";

export interface AppCheckSettings {
  siteKey: string;
  provider: AppCheckProviderName;
  /** `true` prints a debug token; a string reuses one already registered. */
  debugToken: true | string | null;
}

export function isLocalAppCheckHost(hostname: string | undefined): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

/**
 * Next.js only inlines literal `process.env.NEXT_PUBLIC_*` reads into the
 * browser bundle, so each variable has to be spelled out here. The debug token
 * is left out of production builds, where anyone could read it.
 */
function readPublicEnv(): Record<string, string | undefined> {
  return {
    NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY:
      process.env.NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY,
    NEXT_PUBLIC_FIREBASE_APP_CHECK_PROVIDER:
      process.env.NEXT_PUBLIC_FIREBASE_APP_CHECK_PROVIDER,
    NEXT_PUBLIC_FIREBASE_APP_CHECK_DEBUG_TOKEN:
      process.env.NODE_ENV === "production"
        ? undefined
        : process.env.NEXT_PUBLIC_FIREBASE_APP_CHECK_DEBUG_TOKEN,
  };
}

/**
 * Public App Check settings. A missing site key skips initialization so
 * guest mode and local development keep working until the key is configured.
 * Debug tokens are ignored outside localhost so a production build cannot
 * ship them by accident.
 */
export function readAppCheckSettings(
  hostname: string | undefined,
  env: Record<string, string | undefined>,
): AppCheckSettings | null {
  const siteKey = env.NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY?.trim() ?? "";
  if (!siteKey) return null;

  const provider =
    env.NEXT_PUBLIC_FIREBASE_APP_CHECK_PROVIDER?.trim().toLowerCase() === "v3"
      ? "v3"
      : "enterprise";

  let debugToken: true | string | null = null;
  if (isLocalAppCheckHost(hostname)) {
    const raw = env.NEXT_PUBLIC_FIREBASE_APP_CHECK_DEBUG_TOKEN?.trim() ?? "";
    debugToken = raw && raw !== "true" ? raw : true;
  }

  return { siteKey, provider, debugToken };
}

let started = false;

/**
 * Starts App Check before Auth or Firestore are used. No-ops on the server
 * and when the site key is absent.
 */
export function initializeFirebaseAppCheck(app: FirebaseApp): void {
  if (started || typeof window === "undefined") return;
  const settings = readAppCheckSettings(window.location.hostname, readPublicEnv());
  if (!settings) return;
  started = true;

  if (settings.debugToken !== null) {
    const scope = globalThis as typeof globalThis & {
      FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string;
    };
    scope.FIREBASE_APPCHECK_DEBUG_TOKEN = settings.debugToken;
  }

  try {
    const provider =
      settings.provider === "v3"
        ? new ReCaptchaV3Provider(settings.siteKey)
        : new ReCaptchaEnterpriseProvider(settings.siteKey);
    initializeAppCheck(app, {
      provider,
      isTokenAutoRefreshEnabled: true,
    });
  } catch (error) {
    started = false;
    console.error("Could not start App Check.", error);
  }
}
