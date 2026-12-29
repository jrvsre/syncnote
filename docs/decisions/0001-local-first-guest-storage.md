# 0001 — Local-first storage in guest mode

- **Status:** accepted
- **Date:** 2026-12-24

## Context

Phase 1 of the product must work without sign-up, without a data server, and without
external dependencies. Even so, the bases should be set to migrate to a
real account in Phase 2 without losing data or redoing the UI.

## Decision

Persist everything in `localStorage` under the key `mynotes:guest:v1` with a
versioned snapshot `{ version: 1, folders, notes }`, in guest mode with
reduced limits (1 folder, 2 notes). There is no fake account and no sending of
data to servers. The local repository exposes `dump()`, `bulkInsert()`, and
`clear()` for the future migration.

## Consequences

- The app works offline and without a backend in Phase 1.
- Business rules (guest limits, depth, capacity, names)
  are validated in the domain and revalidated in the repository, a mirror of the
  future Firestore Security Rules (see ADR 0004).
- UI preferences use separate keys (`mynotes:theme`,
  `mynotes:sidebar`) so they are not mixed with the data snapshot.
- “Create account” buttons only open the invitation modal; there is no
  real authentication until Phase 2.
- Changing the snapshot shape requires versioning the key or adding a
  migration; `mynotes:guest:v1` is not broken without a plan.
