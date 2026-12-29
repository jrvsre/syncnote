# 0005 — Inline formatting as ranges over plain text

- **Status:** accepted
- **Date:** 2026-12-25

## Context

The editor needs bold, italic, underline, highlight, inline code, and
clear formatting by selection, available to every user (guest and
accounts) and without exposing styles on copy or paste. Until now the note was only
`content: string` and a hard rule forbade storing rich HTML. Storing
HTML would make rendering dangerous, break the “plain text” contract, and
make it harder to share the model with the future Expo app.

## Decision

The note body stays `content: string` (plain text) and inline
formatting is persisted as a list of ranges `marks: { type, start, end }[]`
over that text, with `type` in `bold | italic | underline | highlight | code`
(offsets are UTF-16 indexes over `content`, with inclusive `start` and
exclusive `end`). The pure logic lives in `src/domain/formatting.ts`: normalize and
parse `marks`, toggle a mark over a range, clear every
mark in a range, reconcile ranges after editing text, and build segments
for the UI. `Note` and `EphemeralDraft` carry `marks`, both repositories
persist them (`LocalGuestRepository` in `mynotes:guest:v1`, `FirebaseRepository`
in the document `marks` field), and `firestore.rules` allows them as a bounded
list (≤ 2000). Older documents without `marks` are read as `[]`.

The UI renders `content` + `marks` with themed spans (`note-bold`,
`note-italic`, `note-underline`, `note-highlight`, `note-code`) inside a
controlled `contentEditable`, without generating HTML. Paste, copy, cut, and
“Copy” the note use `text/plain` only; the clipboard never carries
styles. Highlight uses per-theme tokens: pastel yellow with dark ink in
light mode and pastel mint with dark ink in dark mode. Editor text size
is a global UI preference with 3 steps (`sm | md | lg`) persisted in
`mynotes:editor-text-size`; it is not part of the note.

## Consequences

- The model stays portable to Expo and the text can be copied, searched, or
  exported without stripping HTML.
- Ranges must stay aligned while typing, deleting, pasting, or doing
  undo/redo; the editor records the exact range with `beforeinput` and delegates to
  `applyMarksForEdit` / `reconcileMarksAfterTextChange`. Any new field
  on `Note` must update domain, both repositories, tests, and
  `firestore.rules`.
- `marks` does not allow extra fields or HTML: `parseStoredMarks` rejects unknown
  types, non-integer ranges, empty ranges, or ranges outside `content` in Firestore and
  snapshots; the local repository normalizes local data.
- Firestore rules validate the field as a list of maximum size, but not
  the shape of each item (the rules language does not iterate lists); shape
  validation happens in `FirebaseRepository` when reading and writing.
- Formatting is available to every user with no gating; if it is later
  limited by plan, the decision point is the UI/state, not the
  data model.
- This decision refines the historical “no rich HTML” rule from earlier ADRs:
  HTML is not stored, but formatting ranges separate from the text are.
