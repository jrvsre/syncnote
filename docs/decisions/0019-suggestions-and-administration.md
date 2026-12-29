# 0019 — Suggestions, administration, and visible inactivity

- **Status:** accepted
- **Date:** 2026-12-26

## Context

A suggestions inbox was needed for guests and accounts, and a way
for the administrator to review those suggestions and accounts that have been
inactive for 12 months, without listing every user.

## Decision

A floating button opens a popup with a topic (maximum 80) and a description
(maximum 800). Guests and accounts can send. The suggestion is stored in
`suggestions/{id}` with email and uid only when there is a session.

The administrator enters from Settings to `/admin/suggestions` and
`/admin/users`. Administrator identity is an `admins/{uid}` document
created by hand in Firestore. The users page shows
only accounts whose `lastActiveAt` is 12 months old or more, read from
`accountProfiles/{uid}`.

Sign-out moves to the settings menu. A new password requires at
least 8 characters, a letter, and a number.

## Consequences

- `firestore.rules` must be republished.
- Deleting an inactive account from administration removes the Firestore
  data. Deleting the Authentication user remains a console action,
  because the client SDK cannot delete another account.
- Suggestions in the trash are deleted after 30 days when the
  administrator opens the page, like the notes trash: the Spark
  plan has no scheduled task.
- An account that never opens the app again does not appear in the directory
  until its next visit, and is not deleted on its own either.
