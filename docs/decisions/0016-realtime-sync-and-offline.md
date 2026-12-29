# 0016 — Realtime sync and offline cache for the account

- **Status:** accepted
- **Date:** 2026-12-26

## Context

With a session, each device loaded folders and notes only once. If the
same account wrote on the computer, the phone did not see the change until
reload. If the network dropped in the middle of a note, the save could fail and
the UI reverted the text.

## Decision

Accounts use Firestore listeners (`onSnapshot`) for folders and notes.
A change made on one device appears on the others without reloading; usual
latency is under one or two seconds, not a manual refresh.

If two devices edit the same note at once, the write with the most recent
`updatedAt` wins. While this device has a pending save of that
note, the local text is kept so it is not overwritten while
someone is typing.

Firestore starts with persistent cache (`persistentLocalCache` and
`persistentMultipleTabManager`). Without a network, the account keeps reading and
writing on the device; when the connection returns, the SDK uploads the queue.
Guest mode does not change: it already lives only in this browser.

The account card shows “Synced to the cloud” or “Offline —
saved on this device”.

## Consequences

- The listeners and cache SDK stay encapsulated in `src/data/`.
- `FirestoreDriver.subscribe` is optional; `MemoryFirestoreDriver`
  implements it for tests. Tests do not call real Firebase.
- There is no character-by-character merge like a collaborative document.
- This decision covers the account-notes cache and the Firestore sync
  queue. The installable PWA with a service worker landed in ADR 0027.
