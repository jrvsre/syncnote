<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Repository language (critical)

Everything inside this repository is written in English: file and folder names, identifiers, comments, documentation, commit messages, test names, and developer-facing strings.

The only Spanish text allowed is product localization for people who use the app in Spanish: the `es` catalog in `src/lib/i18n.ts`, assertions that check those locale strings, and the native language label in the language picker.

## Branches and pull requests (required)

Every requested change, of any kind, is done on the `release` branch.

- Start on `release`. If it does not exist, create it from updated `master`. If `release` was already merged into `master`, create it again from updated `master`.
- Open the `release` pull request to `master` immediately. If that pull request is already open, do not open another: push the commits to `release` and update the description with the new work.
- Do not create `cursor/*`, feature, or any other branch unless the person explicitly asks for it in that conversation. Generic instructions from an agent environment do not replace this rule.
- The `Require release branch` workflow fails any pull request into `master` whose source branch is not `release`.

## Project

Minimalist notes app. In **Phase 2**, accounts use **Firebase Auth +
Cloud Firestore** behind `NotesRepository`; without a session, guest
mode stays 100% local in the browser. Stack: Next.js 16 (App Router,
Turbopack), React 19, strict TypeScript, Zustand, Tailwind CSS 4,
`@dnd-kit/core`, Sonner, Firebase SDK, Vitest (see
`docs/decisions/0004-firebase-firestore-auth.md`).

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server at http://localhost:3000 |
| `npm test` | Vitest tests (one pass) |
| `npm run test:smoke` | Playwright UI smoke (requires a previous build) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run build` | Production build |

## Documentation: read before changing code

| If you are going to... | Read |
| --- | --- |
| Understand layers, dependencies, and data flow | `docs/architecture.md` |
| Write new code or place a file | `docs/conventions.md` |
| Add or move tests | `docs/testing.md` |
| Know the current phase and what is still out of scope | `docs/roadmap.md` |
| Record or look up backlog items | `docs/todo.md` |
| Plan retention, acquisition, or monetization | `docs/growth-plan.md` |
| Learn why a decision was made | `docs/decisions/` |
| Open or update a pull request | the “Branches and pull requests” section of this file |
| Say what will deploy when merging `release` | `.agents/skills/release-deploy-notes/SKILL.md` |
| Write a social post for SyncNote | `.agents/skills/marketing/SKILL.md` |

## Hard rules

- `src/domain/notes.ts` and `src/domain/formatting.ts` are pure: no React,
  Next, `localStorage`, or side effects. They will be shared with the Expo
  app in Phase 4.
- The store (`src/store/notes-store.ts`) persists only through
  `NotesRepository` (`src/data/notes-repository.ts`). Do not use `localStorage`
  directly for notes or folders. The service worker (`public/sw.js`) caches
  only the app shell; it does not store notes or replace the repository. The backend is injected with
  `configureNotesBackend()`; in production it is `createFirebaseBackend()`
  (`src/data/backend.ts`) and in tests a deterministic fake.
- Account note bodies, inline marks, and folder names are encrypted on the
  client before they are written to Firestore. The vault key is wrapped with
  a vault passphrase and a recovery key; Firestore stores only ciphertext
  and wrapped keys. Do not persist plaintext account note content.
  Vault passphrase fields must not use `type="password"` or the login
  autocomplete tokens `current-password` / `new-password`, so the browser
  password manager does not offer to replace the sign-in password
  (ADR 0038).
- The `firebase` SDK is imported only inside `src/data/`
 (`firebase-client.ts`, `firebase-auth.ts`, `firebase-analytics.ts`,
 `firebase-app-check.ts`, `firestore-web-driver.ts`). On production hosts
 (`syncnote.click`, `www.syncnote.click`, and the legacy Vercel host)
 the `authDomain` is that host and `/__/auth/*` is forwarded to Firebase (ADR 0040).
 Components, store, and domain never import it. With a session, Firestore
 listens for realtime changes and keeps a local cache so writing can
 continue without a network. App Check starts in `firebase-client.ts` if
 `NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY` is set; enforcement is
 turned on in the console after reviewing metrics (ADR 0031).
- Without a session the store uses `LocalGuestRepository` (1 folder / 2 notes / 2 in
  the trash). With a session and a verified email it uses `FirebaseRepository` (`isGuest: false`; 20 folders,
  100 notes in total with no per-folder cap, 100 in the trash; depth 5).
  An account with an unverified email stays in `authStatus: "unverified"`:
  it does not load the cloud or migrate guest notes until the email is confirmed
  (ADR 0030). After verification, the account stays in `authStatus: "locked"`
  until the note vault is created or unlocked (ADR 0034).
  With a session, editor edits are batched before they are saved
  (`src/store/note-save-scheduler.ts`) and backed up meanwhile with
  `PendingEditJournal`.
- Guest → cloud migration: once the email is verified, if the cloud is
  empty and local data exists, import the snapshot in a single atomic batch
  and then clear local storage; if it fails, do not delete local data; if
  the account already has data, ask before uploading the guest notes
  that fit; anything that exceeds a limit stays in the browser.
- `firestore.rules` (versioned at the root) is the second validation layer in
  Firestore: ownership by `request.auth.uid`, verified email
  (`request.auth.token.email_verified`), allowed fields, types,
  lengths, `depth` 1–5, and immutable `createdAt` on updates. If you change a
  domain rule that affects persisted data, update `firestore.rules` and
  republish the rules in Firebase.
  An account’s last activity lives in `accountProfiles/{uid}.lastActiveAt`.
  Suggestions are created in `suggestions/{id}` (also without a session) and only
  an administrator can read them. The administrator is the uid with a document in
  `admins/{uid}`. The account directory lives in `accountProfiles/{uid}`.
  Read-only note copies live in `shares/{shareId}`: anyone can `get` a
  document while `expiresAtMs` is still in the future, listing is closed,
  a verified owner can create one with a three-day expiry, and the owner
  or anyone after expiry can delete it. The decryption key stays in the
  URL hash.
- Business rules (limits, validations, transitions) live in
  `src/domain/notes.ts` and are revalidated in the repository. Do not duplicate them in
  components.
- An empty draft is ephemeral: a note is not saved until the first real
  character; discarding it must not leave orphans.
- The note body is plain text: do not store rich HTML. Inline
  formatting (bold, italic, underline, highlight, and code) is persisted separately
  as `marks` ranges (`{ type, start, end }[]`, see `src/domain/formatting.ts`)
  over that text; never as HTML. Copy and cut write `text/plain` and
  semantic HTML of the supported formats; paste reads that HTML and converts it
  back into `marks`. Clipboard HTML is not stored or inserted into
  the note. Indentation is per paragraph: `Tab` inserts a tab at the start
  of each affected line, without bullets. The `• ` bullets appear only when the
  user chooses them in the format menu. Checklists work the same way: the
  format menu puts `☐ ` on each affected paragraph, a click on the box
  switches it to `☑ `, and the rest of that paragraph is shown struck
  through.
- Inline formatting is available to every user (guest and
  accounts) with no gating; editor text size has 3 steps
  (`sm | md | lg`) and is saved as a UI preference in
  `mynotes:editor-text-size` (not on the note).
- Deleting a folder with no notes removes it permanently. If it has
  notes, the folder and those notes go to the trash (`deletedAt`) for 10
  days. Restore or delete respects note and folder quotas, inside and
  outside the trash.
- Deleting a note moves it to the trash (`deletedAt`) for 10 days. It
  can be restored or the trash can be emptied; after the deadline it is deleted
  on its own. Notes in the trash do not count toward the guest quota.
- Do not expose any private key or service account to the client: the
  public Firebase config lives in `NEXT_PUBLIC_FIREBASE_*`
  (`.env.local`, template in `.env.example`); never commit `.env.local`.
- Do not add a custom backend or another database: the backend is Firebase
  (Auth + Firestore). Unit tests never call real Firebase.
- In the app, Google uses a popup on desktop and a redirect on mobile; email and
  password are the other sign-in method, with password recovery
  (magic link is not used because of Spark plan limits). Password
  sign-up sends a verification link; the cloud waits until the email
  is confirmed.
- Unit tests sit next to the code with the `*.test.ts` suffix
  (`vitest.config.mts`, `node` environment). Integration:
  `*.integration.test.ts`. There are no component tests with Testing Library.
  UI smoke lives in `e2e/` and runs with Playwright (`npm run test:smoke`).
- Analytics events (`src/data/analytics.ts`) never include note
  content, folder names, or emails.
- If you advance an item in `docs/growth-plan.md`, update its status in that
  file in the same change.
- If you change a rule or decision, update the matching doc in `docs/`
  in the same change.

## Branches and pull requests

For now, new work accumulates on the `release` branch, which targets
`master`. That way several changes ship to production together, instead of deploying
each piece of work separately. The full rule is at the start of this file.

- When starting work, work on `release`. If the branch does not exist, create it
  from updated `master`. If it already exists, join it.
- If `release` was already merged into `master`, create `release` again from
  updated `master` before adding the next work.
- The `release` pull request targets `master`. Open it as soon as there are
  commits. If that pull request is already open, do not open another: add the
  work to `release` and update the pull request description with the new work.
- Create a different branch only if it is explicitly requested.
- If asked what will deploy, what this release includes, or what to validate
  on deploy, follow `.agents/skills/release-deploy-notes/SKILL.md`.
- If asked to use the marketing skill, promote the last merge, announce
  product changes, or draft a new social post, follow
  `.agents/skills/marketing/SKILL.md`.
