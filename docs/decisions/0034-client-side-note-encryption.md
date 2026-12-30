# 0034 — Client-side encryption for account notes

- **Status:** accepted
- **Date:** 2026-12-30

## Context

Account notes were stored in Firestore as plaintext `content`, `marks`,
and folder `name`. Security Rules keep one signed-in user from reading
another user’s documents, but anyone with Firebase console or project
IAM access could read every note. Encryption at rest in Firestore does
not hide that content from an authorized project reader.

## Decision

Encrypt account note bodies, marks, and folder names on the client
before they are written. Each account gets a random vault key. That key
is wrapped with a vault passphrase and a recovery key; Firestore stores
only the wrapped keys in `users/{uid}/vault/main`. The unwrapped key
stays in memory and may be cached on the device in IndexedDB.

Google sign-in has no SyncNote password, so the vault passphrase is
separate from sign-in. After the email is verified, the session stays
locked until the vault is created or unlocked. Guest notes remain local
and unencrypted. Existing plaintext cloud documents are rewritten as
ciphertext the next time the library loads with an unlocked vault.

If both the passphrase and the recovery key are lost, the notes cannot
be recovered.

## Consequences

- `firestore.rules` must be republished. New writes must be encrypted
  (`enc: 1` and `ciphertext`). Until the rules are published, a modified
  client could still write plaintext.
- Search, dictation, and editing still run on decrypted in-memory notes.
- Metadata needed for sync (`folderId`, position, pin, timestamps,
  trash) stays in plaintext.
- Unit tests inject a deterministic cipher and never call real Firebase.
- The future Expo app must use the same vault and ciphertext format.
