# 0022 — Total note count on the account card

- **Status:** replaced by 0023
- **Date:** 2026-12-27

## Context

The account card showed the notes of the open folder or of “Unfiled”,
with a maximum of 3 (ADR 0018). When creating a folder, that folder stays
selected: one note inside and another outside made the counter show
only 1. The guest quota already counted every active note.

## Decision

The account note counter shows the total of active notes, whether they
are inside a folder or at the root. An account has no global note cap
(it does have 3 per folder), so that figure is shown without `/maximum` or a
quota bar. Folders (maximum 3) and trash (maximum 5) stay the same.

## Consequences

- ADR 0018 no longer applies to the open-folder note count.
- The 3-notes-per-folder limit does not change; it only stops being the
  denominator of the lower counter.
