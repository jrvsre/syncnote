# 0018 — Email domain, account quotas, and inactivity

- **Status:** accepted
- **Date:** 2026-12-26

## Context

With a session, the panel no longer showed how many folders and notes the
account had. Email sign-up accepted any domain. There was no
usage measure and no deletion of abandoned accounts.

## Decision

The account card shows bars for folders (maximum 3), notes in the
open folder or in “Unfiled” (maximum 3), and trash (maximum 5).

Creating an account with email accepts only known providers: Gmail,
Hotmail, Outlook, Yahoo, iCloud, and others on the list in
`src/domain/email-domain.ts`, including regional variants. Any other
domain is rejected even if it ends in `.com`, `.es`, or `.co`. Sign-in for
existing accounts does not change. Google keeps the email that
Google delivers.

Activity means opening the app while signed in or editing notes that day. Creating
the account is not enough. `lastActiveAt` is stored along with one document per
active day, not a growing list of dates.

If 12 months pass without that activity, the next visit deletes the notes,
folders, and Auth user of that account. An account without `lastActiveAt`
is treated as active and starts being measured from that visit.

## Consequences

- `firestore.rules` must be republished for `meta` and `activity`.
- An account that never opens again is not deleted on its own: the Spark plan has
  no scheduled server task. Deletion happens on the next
  usage attempt.
- The active-day count is later useful to see engagement. Every click is not
  stored.
