# 0032 — Note length, pins, search, and quick capture

- **Status:** accepted
- **Date:** 2026-12-29

## Context

A note body had no length cap, so a single document could grow without
bound. Finding a note and starting a blank one also needed a faster path
than scrolling the sidebar or using Ctrl+N, which browsers reserve for a
new window.

## Decision

A note body is limited to 20,000 characters, the common notepad size used
by products such as Google Keep. The domain, both repositories, and
`firestore.rules` enforce the cap. A legacy note already over the cap may
shrink, but it may not grow.

Notes can be pinned. Pinned notes appear in a short list at the top of the
sidebar and stay in their folder. The pin is stored on the note as
`pinned`. Older notes without that field are read as unpinned.

The sidebar search matches the title and the plain body. `/new` opens a
blank draft. The new-note shortcut is Ctrl+Alt+N.

Clicking the logo or the Notes title returns to the empty home view.
Settings can remember the last note; that option is off by default and
lives in `mynotes:remember-last-note` and `mynotes:last-note-id`.

## Consequences

- Republish `firestore.rules` after deploy so the content cap and the
  optional `pinned` field are enforced in the cloud.
- Guest notes keep the pin in the local snapshot. Migration copies it.
- Search stays on the client: guest libraries are tiny and an account
  holds at most 100 notes.
