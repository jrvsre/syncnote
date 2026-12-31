# 0039 — Reorder folders among siblings

- **Status:** accepted
- **Date:** 2026-12-31

## Context

A folder drop only nested the folder inside another folder or moved it to
the root. Dragging a root folder below the others still highlighted a nest
target, and there was no place to leave that folder last while it stayed
outside the other folders. Folders also had no stored sibling order.

## Decision

Folders keep an optional `position` among siblings. Dropping on a folder
still nests it. Dropping on the insertion line before a sibling, or on the
line after the last folder at that level, keeps the folder at that parent
and places it there. The line after the last root folder places the folder
last at the root.

## Consequences

- `firestore.rules` allow an optional integer `position` on folder
  documents. Older folders without `position` keep their previous list
  order until a reorder writes positions.
- The rules must be republished in Firebase before account reorders can
  save the new field.
- Guest folders store the same `position` in the local snapshot.
