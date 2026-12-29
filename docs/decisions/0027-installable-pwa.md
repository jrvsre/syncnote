# 0027 — Installable PWA with manifest and service worker

- **Status:** accepted
- **Date:** 2026-12-28

## Context

Phase 3 included a PWA so SyncNote would have an icon on the phone or
computer. Account notes can already keep being written without a network
thanks to Firestore’s persistent cache (ADR 0016). Guest notes live
in `localStorage`. The installable shell was missing: manifest, icons, and a
service worker.

## Decision

SyncNote publishes `src/app/manifest.ts` (`/manifest.webmanifest`) with name,
`display: standalone`, and 192 and 512 px PNG icons, plus a
maskable variant. The layout declares `appleWebApp` and `src/app/apple-icon.png`.
`public/sw.js` is registered only in production from
`ServiceWorkerRegister`. The worker caches navigations, Next static assets, and
same-origin icons, and does not intercept requests to other origins.

## Consequences

- Install is offered by the browser; there is no custom banner or
  `beforeinstallprompt`.
- In `next dev` the worker is not registered, so it does not interfere with HMR.
- The service worker does not store notes or talk to Firebase. Persistence
  stays behind `NotesRepository`.
- Install icons are generated from `src/app/icon.svg` and
  versioned in `public/icons/`.
- The native Expo app remains in Phase 4.
