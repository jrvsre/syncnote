# 0029 — Show the Vercel host during Google sign-in

- **Status:** replaced by 0040
- **Date:** 2026-12-28

## Context

On mobile, Google Sign-In uses redirect. The Google screen shows the
Firebase `authDomain`. With the default value, that screen says
`syncnote-c4ae5.firebaseapp.com`, a name that does not look like the app.

## Decision

While the app is served on `syncnote-live.vercel.app`, that host is the
`authDomain`. Next.js forwards `/__/auth/*` to
`https://syncnote-c4ae5.firebaseapp.com/__/auth/*` with a rewrite, without
redirecting the browser. Locally, the `authDomain` from
`NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` is kept. The service worker lets
`/__/` routes through.

## Consequences

- In production, Google can show “Go to syncnote-live.vercel.app”.
- The web OAuth client must authorize
  `https://syncnote-live.vercel.app/__/auth/handler`. The
  `firebaseapp.com` URI is kept for local development.
- `syncnote-live.vercel.app` must stay in the authorized domains of
  Firebase Auth.
- When a custom domain exists, this decision is replaced so that domain is
  used as `authDomain`.
