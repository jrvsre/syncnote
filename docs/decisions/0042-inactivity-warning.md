# 0042 — Warn before deleting an inactive account

- **Status:** accepted
- **Date:** 2027-01-01
- **Replaces:** the automatic deletion in 0018

## Context

If 12 months passed without a signed-in visit or edit, the next visit
deleted the notes, folders, and Auth user immediately.

## Decision

After 10 months the app shows a warning. After 12 months the next visit
keeps the notes and asks whether to keep them, export a copy, or delete
them. Activity is still `accountProfiles/{uid}.lastActiveAt`. An
administrator can still list and delete long-inactive accounts.

## Consequences

- `inspectAndRecord` no longer deletes an expired account on its own.
- The Spark plan still has no scheduled server task, so an account that
  never opens again is not deleted until someone opens it or an
  administrator acts.
