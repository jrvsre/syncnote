# 0046 — Read-only share copies expire after three days

- **Status:** accepted
- **Date:** 2027-01-01

## Context

ADR 0043 stored each share as an independent encrypted snapshot with no
lifetime. Each new share is a new copy of the note at that moment, so an
indefinite archive of snapshots is more than this immediate-use link needs.

## Decision

A share lasts three days from creation (`SHARE_TTL_MS`). The document stores
`expiresAtMs`. After that instant the link stops working and the copy is
deleted: the reader tries to remove it, and Firestore rules allow anyone to
delete an expired copy. The owner can still delete a live copy. Sharing the
same note again creates a new snapshot with its own three-day window.
Older copies without `expiresAtMs` expire three days after `createdAt` in
the client.

## Consequences

- `firestore.rules` must be republished: `get` is refused after expiry,
  create still accepts the previous document shape so a rules publish and
  the new client can roll out separately, a new copy must send
  `expiresAtMs` within three days plus a short clock skew, and delete is
  allowed for an expired copy.
- Later edits to the original note still do not update an earlier link.
- Copies that nobody opens after expiry stay until a later read or an
  owner delete. There is no custom cleanup job.
