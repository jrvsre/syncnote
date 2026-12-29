# 0003 — Pure domain shared with the future Expo app

- **Status:** accepted
- **Date:** 2026-12-24

## Context

Phase 4 plans a monorepo with an Expo/React Native mobile app that must
share the same business rules as the web. If the domain depended on
React, Next, or the browser, it could not be reused.

## Decision

Keep `src/domain/notes.ts` as a pure layer with no side effects: types,
limits (`NOTE_LIMITS`), validators that return `RuleResult`, queries, and
state transitions (`moveNoteInList`, `applyFolderDeletion`). It does not import
React, Next, store, data, or browser APIs.

## Consequences

- Pure functions receive the needed data as parameters; when they
  need a date, they receive it as an argument (`now`) instead of calling
  `Date.now()` inside the transition.
- Ids are generated outside the domain or with `createClientId()`, which has a
  fallback if `crypto` is unavailable.
- Validators do not throw: they return `RuleResult`; the
  repository is what turns a failure into `DomainRuleError`.
- Every new business rule goes here with unit tests in
  `src/domain/notes.test.ts`, so web and mobile share it.
- Do not import anything from `domain` upward (`domain` is only imported, never
  the other way around).
