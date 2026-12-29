# 0017 — Merging guest notes when the account already has data

- **Status:** accepted
- **Date:** 2026-12-26

## Context

If someone created notes as a guest on one device and then signed into an
account that already had notes, the app uploaded nothing. The local notes stayed
hidden while the session remained open, and the notice did not say how to see
them again or which limit had been reached.

## Decision

If the account is empty, guest notes are uploaded as before.

If the account already has data, the user is asked whether to upload the guest notes
that fit or leave them only in this browser. The upload respects the
account limits: 3 folders, 3 notes per folder, and 5 in the trash. Nothing in the
account is overwritten. What does not fit stays in the browser.

The message names the limit that was reached (folders, notes in a folder, or
trash), says what was uploaded, and asks the user to sign out to see what stayed in
this browser.

Frequently asked questions live at `/faq`.

## Consequences

- The rule for what fits lives in `planGuestMerge` (`src/domain/notes.ts`).
- `mergeGuestSnapshot` adds new documents and does not overwrite account ones.
- Guest notes are still not stored on the server.
