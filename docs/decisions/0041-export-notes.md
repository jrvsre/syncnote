# 0041 — Export notes as text or Markdown

- **Status:** accepted
- **Date:** 2027-01-01

## Context

Notes lived only in the browser or in the account. There was no way to
take a copy out of SyncNote without copying note by note.

## Decision

Settings can download the library as plain text or Markdown. An open
note can be exported the same way. Export uses the decrypted in-memory
text; it does not write HTML and does not include trashed notes.

## Consequences

- Guest and account libraries can be backed up without a session
  change.
- Inline marks are not encoded in the Markdown file; the body stays
  plain text.
