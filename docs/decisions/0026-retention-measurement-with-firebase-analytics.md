# 0026 — Retention measurement with Firebase Analytics

- **Status:** accepted
- **Date:** 2026-12-27

## Context

`accountProfiles/{uid}.lastActiveAt` only stores the last visit, and the app
did not initialize any analytics tool. It was necessary to know whether
people come back to write.

## Decision

Firebase Analytics is enabled in production when
`NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` exists. `RetentionTracker` sends
`first_note_written`, `sign_up`, `return_note_edit`, `second_device`, and
`limit_reached` through `AnalyticsService`, injected in the backend.

## Consequences

- Events only carry categories and numbers. Note content,
  folder names, and emails are never sent. The uid identifies the account across
  devices.
- Deduplication lives in the browser’s `mynotes:retention:v1`.
- `second_device` is an approximation: a sign-in in a new browser
  with an account that already had data.
- Ad blockers can prevent some events from being recorded.
- `accountProfiles` and `firestore.rules` do not change.
