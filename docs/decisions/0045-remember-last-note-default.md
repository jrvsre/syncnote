# 0045 — Remember the last note by default

- **Status:** accepted
- **Date:** 2027-01-01
- **Replaces:** the default-off choice in 0032

## Context

Reopening the last note was optional and started off, so a reload
always landed on the home view.

## Decision

Remembering the last note is on unless `mynotes:remember-last-note` is
the string `"false"`. Settings can still turn it off.

## Consequences

- A first visit with no saved preference returns to the last open note
  after a reload.
