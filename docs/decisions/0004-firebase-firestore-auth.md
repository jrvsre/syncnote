# 0004 — Firebase (Auth + Cloud Firestore) as the Phase 2 backend

- **Status:** accepted (implemented in Phase 2)
- **Date:** 2026-12-24 (implementation: 2026-12-25)

## Context

Phase 2 needs real accounts, sync of notes and folders across
devices, and migration of the guest’s local data.
Supabase had been considered as the initial option; the project will use **Firebase**.

## Decision

Use **Firebase** as the Phase 2 backend:

- **Firebase Auth** for accounts and session: **Google** (popup on desktop,
  redirect in mobile browsers) and **email/password** (sign-in and sign-up).
  Magic link is not used because of Spark plan limits.
- **Cloud Firestore** as the database, with per-user data:
  - `users/{uid}/folders/{folderId}`: `name`, `parentId`, `depth`, `createdAt`.
  - `users/{uid}/notes/{noteId}`: `folderId`, `content`, `position`,
    `createdAt`, `updatedAt`.
  The document id is the entity id and is not duplicated in the fields.
- **Hosting:** Vercel Hobby (`https://syncnote-live.vercel.app`); the domain
  must be in Firebase Auth → Authorized domains. Firebase Hosting is not used.

Both stay encapsulated behind `FirebaseRepository`, which implements
`NotesRepository` (`src/data/notes-repository.ts`). The UI, store, and domain
still depend only on the contract: the Firebase SDK is imported only
inside `src/data/` (`firebase-client.ts`, `firebase-auth.ts`,
`firestore-web-driver.ts`), never in components, store, or domain.
`FirebaseRepository` depends on `FirestoreDriver` (in tests,
`MemoryFirestoreDriver`; in production, `WebFirestoreDriver`).

The store receives the injected backend (`configureNotesBackend()` /
`createFirebaseBackend()` in `src/data/backend.ts`): without a session it uses
`LocalGuestRepository`; with a session, `FirebaseRepository(uid)`.

## Consequences

- `LocalGuestRepository` remains guest mode (1 folder / 2 notes) and
  `FirebaseRepository` is for signed-in accounts (no guest quota; depth
  5 and 5 notes per folder are kept). Both share the
  `notes-repository.contract.ts` contract suite.
- Business rules stay in `src/domain/notes.ts`; `FirebaseRepository`
  revalidates them and the Security Rules (`firestore.rules`, configured in
  `firebase.json`) are the second layer in Firestore: ownership by
  `request.auth.uid == userId`, allowed fields (`keys().hasOnly`), types,
  lengths, `depth` 1–5, timestamps, and immutable `createdAt` on updates. They do
  not use `exists()` or counts; parent depth/ownership and per-folder
  capacity are validated in the application.
- The sign-up/sign-in flow replaces the old informational modal:
  `AuthDialog` in `src/components/auth/`, opened from `GuestUpgradeModal`, the
  sidebar, and the account card (which shows the user and lets them sign
  out).
- Public client config arrives through `NEXT_PUBLIC_FIREBASE_*`
  (`.env.local`, template in `.env.example`); no private key goes into the
  repo.
- Guest → cloud migration: on sign-in, if the cloud is empty and there is
  local data, `dump()` → `importGuestSnapshot()` (atomic batch that keeps
  ids) → local `clear()` only after success. If the batch fails, local
  data is not deleted. If the account already has data, it is not overwritten or duplicated; the
  user is notified.
- `deleteFolder` in Firestore deletes the folder subtree and relocates its
  notes to the root inside a single `writeBatch`. Repository mutations
  are serialized so fast edits arrive in order.
- Tests: unit tests do not touch real Firebase; they use `MemoryFirestoreDriver` and
  a fake backend injected into the store, keeping the
  `NotesRepository` contract suite.
- This ADR replaces earlier mentions of Supabase as the planned backend in
  ADRs 0001 and 0002. If the project later moves to Realtime Database or another
  provider, a new ADR is created that replaces this one.
