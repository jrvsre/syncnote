# 0030 — Verify the email before opening the cloud

- **Status:** accepted
- **Date:** 2026-12-29

## Context

Creating an account with email and password opened Firestore immediately. A
script could register many accounts without controlling the mailbox. The
public Firebase config allows calling Auth outside the app, so a
UI-only filter is not enough.

## Decision

A password account still signs in, but the cloud library, guest-note
migration, and the activity profile wait until Firebase marks
`emailVerified`. Meanwhile the app shows a screen to confirm the email,
resend the link, or use another account. Guest notes stay in the
browser.

`firestore.rules` requires `request.auth.token.email_verified == true` to
read or write account data, the profile, and administration.
A suggestion without a session is still allowed. With a session, the sender also
needs a verified email. Google accounts usually arrive already
verified.

The session is observed with `onIdTokenChanged`, and pressing “I confirmed it”
reloads the user and forces a new token. `onAuthStateChanged` does not fire
when only verification changes.

## Consequences

- `firestore.rules` must be republished. Until then, a modified client
  could still write without verifying the email.
- Password accounts created before this change will see the confirmation
  screen on the next visit, until they verify the email.
- The Spark plan limits verification emails. A failed send does not delete
  the account: the screen allows resending it.
- This rule does not replace App Check or a write cap.
