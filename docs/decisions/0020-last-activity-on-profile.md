# 0020 — Last activity only on the account profile

- **Status:** accepted
- **Date:** 2026-12-26

## Context

Daily activity in `users/{uid}/activity` and the profile in
`users/{uid}/meta` duplicated `lastActiveAt`. General app usage is already
visible in Firebase and Vercel metrics.

## Decision

The 12-month inactivity period is measured only with
`accountProfiles/{uid}.lastActiveAt`. A document is no longer created per
active day. If an account still has the old profile in `meta`, the
next visit copies `createdAt` and `lastActiveAt` to the directory and deletes
`meta` and `activity`.

## Consequences

- `firestore.rules` must be republished.
- `users/{uid}` still stores `folders` and `notes`. The parent document
  may have no fields; notes live in the subcollections.
- `meta` and `activity` can be deleted when no documents remain.
- ADR 0018 still describes what counts as inactivity; the daily document
  no longer applies.
