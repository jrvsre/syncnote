# 0013 — Folders in the trash

- **Status:** accepted
- **Date:** 2026-12-26

## Context

Notes already went to the trash, but deleting a folder removed it and left
its notes at the root. A deleted folder needs to be recoverable while it still
has notes, without keeping empty folders.

## Decision

- A folder with no notes is deleted indefinitely, together with its subtree.
- A folder with notes goes to the trash with those notes for 10 days.
- The trash quota counts the notes already there plus the ones that would enter
  when deleting the folder. If they do not fit, the limit dialog is shown.
- Restoring a note or a folder requires the active total of notes and
  folders to stay within the quota. If not, the same dialog is shown.
- `firestore.rules` allows optional `deletedAt` on folders.

## Consequences

- `NotesRepository` gains `getTrashedFolders`, `restoreFolder`, and
  `deleteFolderForever`.
- Firestore rules must be republished so accounts can
  move folders to the trash.
