# 0025 — 100-note total quota per account

- **Status:** accepted
- **Date:** 2026-12-27
- **Replaces:** ADR 0023

## Context

The 12-note quota, with 3 per folder, slowed down people who used the app
every day. The growth plan (`docs/growth-plan.md`) asks for enough
space for the habit to form.

## Decision

An account accepts 100 active notes, 20 folders, and 100 notes in the trash.
The per-folder cap and the unfiled-note cap disappear. Creating or restoring
above the total fails with `ACCOUNT_NOTE_LIMIT`. The guest keeps
1 folder, 2 notes, and 2 in the trash.

## Consequences

- The trash matches the note total so any folder can
  move into an empty trash.
- Moving a note between folders no longer depends on occupancy of the destination.
- Limit and FAQ copy take the values from
  `NOTE_LIMITS`.
- `firestore.rules` does not change: quotas are validated in the domain and in
  the repositories.
