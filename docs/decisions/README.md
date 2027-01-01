# ADRs — Architecture decision records

Record of decisions made in this project. Each ADR is short and immutable:
if a decision changes, a new ADR is created that references and replaces the
previous one (history is not rewritten).

## Index

- [0001 — Local-first storage in guest mode](0001-local-first-guest-storage.md)
- [0002 — `NotesRepository` interface as the persistence contract](0002-repository-interface.md)
- [0003 — Pure domain shared with the future Expo app](0003-pure-domain-shared-with-expo.md)
- [0004 — Firebase (Auth + Cloud Firestore) as the Phase 2 backend](0004-firebase-firestore-auth.md)
- [0005 — Inline formatting as ranges over plain text](0005-inline-formatting-as-ranges.md)
- [0006 — Caret formatting and clearing the whole note](0006-caret-formatting.md)
- [0007 — Paragraph indentation with one bullet per line](0007-paragraph-tabulation.md) (replaced by 0015)
- [0008 — Clipboard with the supported formats](0008-clipboard-supported-formats.md)
- [0009 — Pasting formatting that arrives from Slack](0009-paste-from-slack.md)
- [0010 — Pasting code that Slack copies with backticks](0010-slack-backtick-paste.md)
- [0011 — Notes trash with 10-day retention](0011-notes-trash.md)
- [0012 — Account limits, trash, language, and settings](0012-limits-language-and-settings.md)
- [0013 — Folders in the trash](0013-folders-in-trash.md)
- [0014 — Cool palette aligned with the logo](0014-cool-palette-aligned-with-logo.md)
- [0015 — Indentation without automatic bullets](0015-tabulation-without-automatic-bullets.md)
- [0016 — Realtime sync and offline cache for the account](0016-realtime-sync-and-offline.md)
- [0017 — Merging guest notes when the account already has data](0017-guest-notes-merge-with-account.md)
- [0018 — Email domain, account quotas, and inactivity](0018-email-domain-activity-and-inactivity.md)
- [0019 — Suggestions, administration, and visible inactivity](0019-suggestions-and-administration.md)
- [0020 — Last activity only on the account profile](0020-last-activity-on-profile.md)
- [0021 — Silence the Firestore BloomFilter warning](0021-silence-firestore-bloomfilter-warning.md)
- [0022 — Total note count on the account card](0022-account-notes-total-count.md) (replaced by 0023)
- [0023 — 12-note quota per account](0023-account-12-note-quota.md) (replaced by 0025)
- [0024 — Batched saves and reads from sync](0024-batched-saves-and-reads-from-sync.md)
- [0025 — 100-note total quota per account](0025-account-100-note-total-quota.md)
- [0026 — Retention measurement with Firebase Analytics](0026-retention-measurement-with-firebase-analytics.md)
- [0027 — Installable PWA with manifest and service worker](0027-installable-pwa.md)
- [0028 — Initial language from the browser](0028-initial-language-from-browser.md)
- [0029 — Show the Vercel host during Google sign-in](0029-authdomain-on-vercel-host.md) (replaced by 0040)
- [0030 — Verify the email before opening the cloud](0030-email-verification.md)
- [0031 — App Check on the Firebase client](0031-app-check.md)
- [0032 — Note length, pins, search, and quick capture](0032-note-length-pin-search-and-quick-capture.md)
- [0033 — Desktop dictation in the note editor](0033-desktop-dictation.md)
- [0034 — Client-side encryption for account notes](0034-client-side-note-encryption.md)
- [0035 — Paragraph checklists with a clickable box](0035-paragraph-checklists.md)
- [0036 — Start and cancel cues for desktop dictation](0036-dictation-start-and-cancel-cues.md)
- [0037 — Paint cached account notes before the server refresh](0037-cache-first-account-load.md)
- [0038 — Keep the vault passphrase out of the browser password manager](0038-vault-passphrase-not-account-password.md)
- [0039 — Reorder folders among siblings](0039-folder-sibling-order.md)
- [0040 — Canonical public host syncnote.click](0040-canonical-public-host.md)
- [0041 — Export notes as text or Markdown](0041-export-notes.md)
- [0042 — Warn before deleting an inactive account](0042-inactivity-warning.md)
- [0043 — Read-only share links](0043-share-links.md) (replaced by 0046)
- [0044 — Accept university and company emails](0044-any-valid-signup-email.md)
- [0045 — Remember the last note by default](0045-remember-last-note-default.md)
- [0046 — Read-only share copies expire after three days](0046-share-link-expiry.md)

> Note: ADR 0005 refines the “no rich HTML” rule from earlier ADRs:
> the body stays plain text and formatting is stored as `marks` ranges,
> never as HTML. ADR 0006 adds typing format without a selection and
> clearing the whole note. ADR 0008 replaces the `text/plain`-only clipboard
> rule from ADR 0005: copy and paste keep the supported formats, and the
> note still does not store HTML. ADR 0009 covers paste from Slack when the
> HTML does not use the semantic tags.

## Template

```md
# NNNN — Short decision title

- **Status:** proposed | accepted | replaced by NNNN
- **Date:** YYYY-MM-DD

## Context

What problem or constraint motivated the decision.

## Decision

What was decided, in one or two concrete sentences.

## Consequences

Positive implications, costs, and rules that follow for the code.
```
