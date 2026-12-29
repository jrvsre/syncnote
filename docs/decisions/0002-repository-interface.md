# 0002 — `NotesRepository` interface as the persistence contract

- **Status:** accepted
- **Date:** 2026-12-24

## Context

In Phase 2, `FirebaseRepository` will be added (Cloud Firestore + Firebase Auth,
see ADR 0004). The UI and domain rules should not change when the
data source is replaced.

## Decision

Define `NotesRepository` in `src/data/notes-repository.ts` as the only
persistence contract (`getFolders`, `createFolder`, `renameFolder`, `deleteFolder`,
`getNotes`, `saveNote`, `deleteNote`). `LocalGuestRepository` is the
Phase 1 implementation and `FirebaseRepository` will be the Phase 2 one. Rule
violations are communicated by throwing `DomainRuleError` with a
`RuleErrorCode`.

## Consequences

- The store and UI work against the contract, not against `localStorage`.
- Every implementation is async from the start, even if the local one
  is synchronous inside.
- `saveNote` inserts or updates by `id`; queries return copies to
  avoid accidental mutations.
- **Debt accepted in Phase 1:** `notes-store.ts` instantiates
  `getLocalGuestRepository()` directly instead of receiving the repository
  by injection. When adding the second implementation, inject the repository
  without changing the UI.
- Every new implementation must pass a shared contract suite (same
  cases: limits, errors, persistence, and migration).
- In Phase 2 the repository rules must be reflected in the Firestore
  Security Rules so validation does not depend only on the client.
