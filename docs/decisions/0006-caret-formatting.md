# 0006 — Caret formatting and clearing the whole note

- **Status:** accepted
- **Date:** 2026-12-25

## Context

ADR 0005 left inline formatting as `marks` ranges over plain text, but
the bar only acted when there was a selection. In a notes editor the
expected behavior is to turn bold, italic, or another style on and keep typing
with that format, and to clear the whole note if nothing is selected.

## Decision

If text is selected, the format buttons keep applying or removing
the mark on that range. If the caret is collapsed, the same control turns a
set of typing marks on or off: text typed afterward
receives exactly those marks (`insertedMarkTypes` in
`applyMarksForEdit`), without changing text already saved. When the caret moves, the
typing marks return to the ones an insertion at that position would inherit
(`getMarkTypesAtOffset`).

“Clear formatting” with a selection still clears only that range. Without a selection,
it clears every mark on the note and leaves typing unformatted.

The persisted model does not change: the body stays plain text and
formatting stays in `marks`. `firestore.rules` does not need to be republished.

## Consequences

- The editor keeps ephemeral typing-mark state; it is not saved on the
  note or in UI preferences.
- Paste still inserts unformatted plain text; typing format does not
  change the clipboard.
- Editor undo/redo also restores typing marks together
  with content, ranges, and selection.
- Any future change to typing inheritance must update
  `getMarkTypesAtOffset`, `applyMarksForEdit`, and `formatting.test.ts`.
