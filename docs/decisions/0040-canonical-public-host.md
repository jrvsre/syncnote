# 0040 — Canonical public host syncnote.click

- **Status:** accepted
- **Date:** 2027-01-01
- **Replaces:** 0029 for the production `authDomain`

## Context

The public address moved from `syncnote-live.vercel.app` to
`syncnote.click`. Metadata, share previews, and Google sign-in still
needed one official host. Apex currently redirects to `www`, so both
hosts serve the app.

## Decision

`https://syncnote.click` is the canonical public URL in metadata,
canonical tags, sitemap, and robots. Visits to
`syncnote-live.vercel.app` redirect to that host. On `syncnote.click`,
`www.syncnote.click`, or the legacy Vercel host, Firebase uses the host
the person opened as `authDomain` and Next.js still forwards
`/__/auth/*` to Firebase. Local development keeps the configured
Firebase auth domain.

A reverse redirect between apex and `www` is not added while the host
already redirects apex to `www`.

## Consequences

- Firebase Auth authorized domains and the Google OAuth client must
  include `syncnote.click` and `www.syncnote.click`.
- Old Vercel links keep working through the redirect.
- ADR 0029 remains the history of the earlier Vercel `authDomain`.
