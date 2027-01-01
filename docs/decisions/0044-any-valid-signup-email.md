# 0044 — Accept university and company emails

- **Status:** accepted
- **Date:** 2027-01-01
- **Replaces:** the personal-provider allowlist in 0018

## Context

Email sign-up accepted only a list of consumer providers. University
and company addresses were rejected.

## Decision

Sign-up accepts any address whose domain looks like a real domain
(contains a dot, no leading or trailing dot). Sign-in for existing
accounts does not change.

## Consequences

- Abuse controls stay on email verification, App Check, and note
  length, not on a provider list.
