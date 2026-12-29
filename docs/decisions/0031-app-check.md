# 0031 — App Check on the Firebase client

- **Status:** accepted
- **Date:** 2026-12-29

## Context

The Firebase web config is public. Without proof that the
request comes from the app, Auth and Firestore can be called from a script.
Email verification slows disposable accounts, but not those calls.

## Decision

The client initializes App Check in `src/data/firebase-client.ts` before
Auth or Firestore, with invisible reCAPTCHA Enterprise. If
`NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY` is empty, it is not initialized, so
guest mode and local development keep working.

On `localhost` the debug provider is used. The debug token is not
accepted outside that host. App Check enforcement (blocking requests
without a valid token) is turned on in the Firebase console after looking at
the metrics, first Auth and Firestore.

## Consequences

- The site key must be created, the web app registered in App Check, and the
  key set in Vercel and in `.env.local`.
- Locally, the debug token must be registered in the console before
  enforcing App Check. `localhost` is not added to the production reCAPTCHA
  key.
- Enforcing App Check without deploying this client first would cut off
  sign-in and sync.
- App Check does not replace email verification or Firestore rules.
