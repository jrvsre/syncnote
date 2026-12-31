# 0037 — Paint cached account notes before the server refresh

- **Status:** accepted
- **Date:** 2026-12-31

## Context

A signed-in visit waited for Auth, the vault, the inactivity check,
legacy activity cleanup, a server library read, and the admin flag
before showing notes. With a few short notes that wait was still
several seconds, including on a fast connection, because those steps
are round trips rather than note volume.

Firestore already keeps a persistent local cache (ADR 0016).
`getDocs` still waits for the server even when that cache is warm.

## Decision

After the vault is open, the store reads the account library from the
local Firestore cache. If that cache has folders or notes, the app
paints them, starts realtime sync, and only then refreshes from the
server. An empty cache cannot be told apart from an empty account, so
that case still waits for the server before the first paint. Guest
auto-import stays on that server path.

The inactivity check, legacy `meta`/`activity` cleanup, and the
`admins/{uid}` read run after the notes are shown. When the cache
already painted, the server refresh waits for the inactivity check so
a wipe cannot race with rewriting cached documents. Admin pages wait
until the admin check finishes so they do not flash “admin only”.

## Consequences

- A returning signed-in visit can show cached notes without waiting
  for the server library read.
- The first visit on a device, or a visit with an empty cache, still
  waits for the server.
- An inactive account may briefly show notes before the wipe and
  sign-out.
- `loadLibraryFromCache` decrypts the cached documents and does not
  purge trash or rewrite legacy records. The later server
  `loadLibrary` still does that work.
