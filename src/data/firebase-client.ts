import { getApp, getApps, initializeApp } from "firebase/app";
import type { FirebaseApp, FirebaseOptions } from "firebase/app";
import { getAuth } from "firebase/auth";
import type { Auth } from "firebase/auth";
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  setLogLevel,
} from "firebase/firestore";
import type { Firestore } from "firebase/firestore";

import { readLanguagePreference } from "@/lib/i18n";

import { initializeFirebaseAppCheck } from "./firebase-app-check";
import { resolveFirebaseAuthDomain } from "./firebase-auth-domain";

/**
 * Public Firebase client configuration.
 *
 * These NEXT_PUBLIC_* values identify the project but are not secrets: access
 * control lives in `firestore.rules`. Anything private (service accounts)
 * must never be exposed through NEXT_PUBLIC_* variables.
 */
function readFirebaseConfig(): FirebaseOptions {
  const values = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  };

  const missing = Object.entries(values)
    .filter(([, value]) => !value)
    .map(([key]) => `NEXT_PUBLIC_FIREBASE_${key.replace(/[A-Z]/g, (c) => `_${c}`).toUpperCase()}`);

  if (missing.length > 0) {
    throw new Error(
      `Faltan variables de entorno de Firebase: ${missing.join(", ")}.`,
    );
  }

  const cfg: FirebaseOptions = {
    apiKey: values.apiKey as string,
    authDomain: resolveFirebaseAuthDomain(
      values.authDomain as string,
      typeof window === "undefined" ? undefined : window.location.hostname,
    ),
    projectId: values.projectId as string,
    storageBucket: values.storageBucket as string,
    messagingSenderId: values.messagingSenderId as string,
    appId: values.appId as string,
  };

  const measurementId = process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID;
  if (measurementId) cfg.measurementId = measurementId;

  return cfg;
}

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

export function getFirebaseApp(): FirebaseApp {
  if (!appInstance) {
    appInstance = getApps().length > 0 ? getApp() : initializeApp(readFirebaseConfig());
    // App Check has to start before Auth or Firestore so later requests carry
    // a token. A missing site key leaves the current client unchanged.
    initializeFirebaseAppCheck(appInstance);
  }
  return appInstance;
}

export function getFirebaseAuth(): Auth {
  if (!authInstance) {
    authInstance = getAuth(getFirebaseApp());
    authInstance.languageCode = readLanguagePreference();
  }
  return authInstance;
}

export function getFirebaseDb(): Firestore {
  if (!dbInstance) {
    // Firestore logs a recoverable BloomFilter warning when a cached query
    // resumes and the server's existence-filter payload cannot be applied.
    // The SDK falls back to a full re-query; keep real errors visible.
    setLogLevel("error");
    const app = getFirebaseApp();
    try {
      // Persist account data in IndexedDB so writes survive a dropped
      // connection and sync when the network returns. Multiple tabs share
      // the same cache.
      dbInstance = initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      });
    } catch {
      dbInstance = getFirestore(app);
    }
  }
  return dbInstance;
}
