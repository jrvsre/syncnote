import type { Analytics } from "firebase/analytics";

import type { AnalyticsEvent, AnalyticsService } from "./analytics";
import { getFirebaseApp } from "./firebase-client";

type AnalyticsSdk = typeof import("firebase/analytics");

/**
 * Firebase Analytics (GA4). Stays off without a measurement id, outside
 * production builds, or when the browser blocks analytics.
 */
export class FirebaseAnalyticsService implements AnalyticsService {
  private instance: Promise<{ sdk: AnalyticsSdk; analytics: Analytics } | null> | null =
    null;

  private load() {
    this.instance ??= (async () => {
      if (
        typeof window === "undefined" ||
        process.env.NODE_ENV !== "production" ||
        !process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID
      ) {
        return null;
      }
      try {
        const sdk = await import("firebase/analytics");
        if (!(await sdk.isSupported())) return null;
        return { sdk, analytics: sdk.getAnalytics(getFirebaseApp()) };
      } catch {
        return null;
      }
    })();
    return this.instance;
  }

  private run(action: (sdk: AnalyticsSdk, analytics: Analytics) => void): void {
    void this.load().then((loaded) => {
      if (!loaded) return;
      try {
        action(loaded.sdk, loaded.analytics);
      } catch {
        // Analytics must never interrupt the app.
      }
    });
  }

  start(): void {
    void this.load();
  }

  identify(userId: string | null): void {
    this.run((sdk, analytics) => sdk.setUserId(analytics, userId));
  }

  track(event: AnalyticsEvent): void {
    this.run((sdk, analytics) => {
      sdk.logEvent(analytics, event.name as string, event.params);
    });
  }
}
