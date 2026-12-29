# 0021 — Silence the Firestore BloomFilter warning

- **Status:** accepted
- **Date:** 2026-12-27

## Context

With a session, when visiting the app Firestore resumes the folder and
note queries from the persistent cache. If the local count does not match the
server existence filter, the SDK tries to apply a bloom filter.
When that filter arrives empty or with `hashCount` 0 and a non-empty bitmap, the
SDK logs `BloomFilter error` (yellow warning) in the console and re-queries
in full. Notes still load correctly; the message does not indicate a failure of
the app or of the rules.

The SDK does not allow correcting that payload from the application. Firestore’s
public log level only accepts `debug`, `error`, or `silent`.

## Decision

Initialize Firestore with `setLogLevel("error")` in `getFirebaseDb()`.
Real Firestore errors stay in the console. The recoverable
BloomFilter warning is no longer shown when visiting the page.

## Consequences

- Persistent cache and the listeners from ADR 0016 do not change.
- Other internal Firestore warnings, if they appear, are also hidden.
  To diagnose the SDK, a more verbose level can be restored temporarily.
- `firestore.rules` does not need to be republished.
