# 0024 — Batched saves and reads from sync

- **Status:** accepted
- **Date:** 2026-12-27

## Context

Every change in the editor saved the note to Firestore and reread every
note and folder of the account. The initial load also read the same
collections several times. Raising the note quota would have multiplied that
usage.

## Decision

With a session, the store batches edits of a note and saves them after
1 second without writing, or at most every 3 seconds
(`src/store/note-save-scheduler.ts`). They are saved immediately when switching
note or folder, before another mutation, on sign-out, and when hiding or
closing the page. While an edit has not reached Firestore, a
copy is stored in `mynotes:pending-edits:v1` (`src/data/pending-edit-journal.ts`) and
is recovered when the account is loaded again. The guest still saves
instantly to `localStorage`.

`FirebaseRepository` wraps its driver with `LiveCollectionDriver`: while
realtime sync is active, validation reads come from the latest
snapshot. `loadLibrary` loads everything with one read per
collection, and `saveNotePlacements` saves note moves in one batch.

## Consequences

- Another device sees the changes with a delay of up to a few seconds.
- While an edit is waiting, the note counts as a pending save and a
  remote change does not overwrite the local text.
- If a batched save fails, the last saved content is restored.
- Without an active subscription, or if the listener fails, Firestore is read
  directly.
