# 0043 — Read-only share links

- **Status:** replaced by 0046
- **Date:** 2027-01-01

## Context

A note could be copied, but there was no read-only link to send to
someone else.

## Decision

With a verified account, Share writes an encrypted copy to
`shares/{shareId}`. The AES key lives only in the URL hash, so the
server never receives it. Anyone with the full link can read that copy.
The share page is `noindex`. “Create my note” copies the text and marks
into a new note on the visitor’s device, subject to guest and account
limits. Guests cannot create a share, because they have no verified
Firestore writer.

## Consequences

- `firestore.rules` must be republished: public `get`, no `list`, owner
  create and delete.
- The shared copy is independent of later edits to the original note.
- The repository stays public ciphertext; the app still decrypts on the
  client.
