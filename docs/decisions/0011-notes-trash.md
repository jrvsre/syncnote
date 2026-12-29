# 0011 — Notes trash with 10-day retention

- **Status:** accepted
- **Date:** 2026-12-26

## Context

Deleting a note removed it immediately. A recent delete needs to be recoverable
and, at the same time, the trash needs to be emptyable when the user asks.

## Decision

When deleting a note, `deletedAt` is stored and the note leaves the
active lists. It stays 10 days in the trash, can be restored or deleted
permanently, and the trash can be emptied at any time. On
load, notes that have been in the trash for more than 10 days are deleted on their own. Notes
in the trash do not occupy the guest quota or the 5-notes-per-folder quota.

## Consequences

- `NotesRepository` gains `getTrashedNotes`, `restoreNote`, `deleteNoteForever`,
  `emptyTrash`, and `purgeExpiredTrash`.
- `firestore.rules` allows optional `deletedAt`. The rules must be republished
  in Firebase so accounts can move notes to the trash.
