# 0023 — 12-note quota per account

- **Status:** accepted
- **Date:** 2026-12-27

## Context

ADR 0022 left the account note counter as a total without a bar,
because unfiled notes had no limit. The quota bar needed to come back with a
real maximum.

## Decision

An account accepts up to 12 active notes: 3 in each of its 3 folders and
3 unfiled. The note bar on the account card shows the total of
active notes over `NOTE_LIMITS.ACCOUNT_MAX_NOTES` (12).

## Consequences

- Creating, moving, or restoring an unfiled note respects the limit of 3 and
  fails with `UNFILED_CAPACITY_LIMIT`. The dialog explains that a folder can
  be created or opened to add more notes.
- Accounts that already had more than 3 unfiled notes keep them and can
  edit them; they cannot add another there until they drop below the limit.
- `firestore.rules` does not change: quotas are validated in the domain and in
  the repositories.
