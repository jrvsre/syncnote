# Architecture

Minimalist notes app. In **Phase 2**, accounts use **Firebase Auth +
Cloud Firestore**; without a session the app still works in **guest mode**,
100% local in the browser (`localStorage`). The store always talks to the
`NotesRepository` contract, never to the Firebase SDK or to
`localStorage` for notes.

## Layers and dependencies

```
src/app/                         Next.js App Router: layout, page, styles, metadata
      │ renders
src/components/notes/            Notes UI (NotesApp, Sidebar, Editor…)
src/components/auth/             Auth UI (AuthDialog, EmailVerificationGate)
src/components/suggestions/      Suggestion inbox (FAB and popup)
src/components/admin/            Admin pages (suggestions and inactive users)
src/components/ui/               Reusable primitives (Modal, ConfirmDialog)
src/components/pwa/              Service worker registration (production only)
      │ reads state / calls actions
src/store/notes-store.ts         Zustand: global state, session, orchestration,
      │                          optimistic DnD, theme, toasts, migration
      │ uses contract + injected backend
src/data/notes-repository.ts     NotesRepository contract (+ GuestRepository, CloudNotesRepository)
src/data/LocalGuestRepository.ts Guest: localStorage (mynotes:guest:v1)
src/data/FirebaseRepository.ts   Account: Cloud Firestore via FirestoreDriver
src/data/backend.ts              Injectable bundle: auth + guest repo + cloud repo
src/data/firebase-*.ts           Firebase SDK (app, auth, App Check) and translated errors
src/data/firestore-*.ts          Firestore driver (web + abstraction)
      │ uses
src/domain/notes.ts              Types, limits, validations, and pure transitions
src/domain/formatting.ts         Inline marks (ranges), reconciliation, and segments
```

**Dependency rule: arrows only go down.**

| Layer | May import | Must never import |
| --- | --- | --- |
| `src/domain/notes.ts`, `src/domain/formatting.ts` | Nothing from the project | React, Next, store, data, `window`/`localStorage` |
| `src/data/notes-repository.ts` | Types from `domain` | Concrete implementations, React, store |
| `src/data/LocalGuestRepository.ts` | `domain`, contract, Web Storage | React, store, components |
| `src/data/FirebaseRepository.ts` | `domain`, contract, `FirestoreDriver` | `firebase/*` SDK, React, store |
| `src/data/firebase-*.ts`, `firestore-web-driver.ts` | `firebase/*` SDK, contract/driver | React, store, components |
| `src/data/backend.ts` | `data` implementations, contract | React, store, components |
| `src/store/notes-store.ts` | `domain`, `data` (contract and `backend`) | Components, JSX, Next, `firebase/*` SDK |
| `src/components/*` | `store`, `domain` (types/pure utilities only), `lib`, other components | `data/*` directly to read/write notes, `firebase/*` SDK |
| `src/app/*` | `components`, `domain`/`data` if server components or route handlers are added | Its own business rules |

## Where web logic goes

- **Routes, layout, metadata, global styles, flicker-free theme script** →
  `src/app/`. Today that includes `layout.tsx`, `page.tsx`, `globals.css`, `icon.svg`,
  `apple-icon.png`, `manifest.ts`, `opengraph-image.tsx`, `robots.ts`,
  `sitemap.ts`, `not-found.tsx`, `/faq`, `/policies`, `/new`,
  `/online-notepad`, `/online-notepad-no-sign-up`, and `/s/[shareId]`.
  Title, description, canonical URL, and `applicationName` come from
  `src/lib/site-metadata.ts` (`https://syncnote.click`). Install PNG icons
  live in `public/icons/`; the service worker lives in `public/sw.js`.
- **Server Components / Route Handlers / Server Actions** (if added in
  later phases) → inside `src/app/`, for example `src/app/api/.../route.ts` or
  `src/app/actions.ts`. They must delegate rules to `domain` and persistence to
  `data`, never implement rules inside the handler.
- **UI state and orchestration** (session, selection, ephemeral draft,
  hydration, optimistic drag & drop, theme, sidebar, migration) →
  `src/store/notes-store.ts`.
- **Interaction and presentation** → `src/components/notes/`,
  `src/components/auth/`, and `src/components/pwa/`. Components read with
  store selectors and call actions; they do not write `localStorage` for
  notes or folders and do not import Firebase.
- **Installable PWA** → `src/app/manifest.ts` publishes `/manifest.webmanifest`.
  `src/components/pwa/ServiceWorkerRegister.tsx` registers `/sw.js` only in
  production builds. The worker caches the shell (navigation, Next static
  assets, and icons) and lets requests to other origins through, including
  Firebase and the `/__/` sign-in routes. It does not replace
  note persistence.
- **Pure business rules** → `src/domain/notes.ts`; inline formatting →
  `src/domain/formatting.ts`.

Today every component in `src/components/**` is a Client Component
(`"use client"`). `src/app/layout.tsx` and `src/app/page.tsx` are Server
Components. The store is created on the client, and both the guest
repository and Firebase initialize lazily so they do not touch
`window` during SSR.

## Persistence contract

`NotesRepository` is the only contract the store uses to persist:

- `getFolders`, `getNotes` (active notes only; they return copies, not mutable references).
- `createFolder`, `renameFolder`, `deleteFolder`, `moveFolder`.
- `saveNote` (inserts or updates by `id`), `deleteNote` (moves to the trash).
- `getTrashedNotes`, `getTrashedFolders`, `restoreNote`, `restoreFolder`, `deleteNoteForever`, `deleteFolderForever`, `emptyTrash`, `purgeExpiredTrash`.
- `Note` includes `content` (plain text, at most 20,000 characters), `marks`
  (inline formatting ranges, never HTML), and optional `pinned`. Older
  documents/notes without `marks` are read as `[]`; when
  saving text only without `marks`, existing ranges are reconciled with the
  change. `importGuestSnapshot` carries and validates `marks`.
- Business-rule errors: `DomainRuleError` is thrown with a
  `RuleErrorCode`.

Implementations:

- **`LocalGuestRepository`** (guest) on `localStorage`:
  - Key `mynotes:guest:v1` with a versioned snapshot `{ version: 1, folders, notes }`.
  - Revalidates the rules (guest quota, depth, capacity per
    folder, names) as a second layer.
  - Implements `GuestRepository`: adds `dump()`, `bulkInsert()`, and `clear()`
    for cloud migration.
- **`FirebaseRepository`** (signed-in account) on Cloud Firestore:
  - Per-user data in `users/{uid}/folders/{folderId}` and
    `users/{uid}/notes/{noteId}`; the document id is the entity id and
    is not duplicated in the fields.
  - `folders`: `enc`, `ciphertext` (encrypted name), `parentId`, `depth`, optional `position` among siblings, `createdAt`, and, if in the trash, `deletedAt`.
  - `notes`: `folderId`, `enc`, `ciphertext` (encrypted body and marks), `position`, `pinned`, `createdAt`, `updatedAt`, and, if in the trash, `deletedAt`.
    After decryption, `content` is plain text capped at 20,000 characters; `marks` is a bounded list (≤ 2000) of ranges
    `{ type, start, end }` over `content`, never HTML. Older notes without
    `marks` are read with `marks: []`; `parseStoredMarks` rejects ranges
    that are corrupt or outside the text. Older notes without `pinned` are
    read as unpinned. Legacy plaintext documents are encrypted on the next
    successful library load. Wrapped vault keys live in `users/{uid}/vault/main`.
  - Revalidates domain rules with `isGuest: false`: 20 folders, 100
    notes in total, 100 notes in the trash, max depth 5, name ≤ 80, and
    note body ≤ 20,000 characters.
  - `deleteFolder` applies `applyFolderDeletion`: an empty folder is deleted;
    a folder with notes goes to the trash with those notes, in a batch.
  - Serializes mutations in order (internal queue) so fast editor
    edits reach Firestore in order and the last one wins.
  - Implements `CloudNotesRepository.importGuestSnapshot()`: validates the
    full snapshot and writes it in a single batch (if it fails, it leaves nothing
    half-written).
  - Does not import the SDK: it depends on `FirestoreDriver`
    (`firestore-driver.ts`). Production uses `WebFirestoreDriver`
    (`firestore-web-driver.ts`); tests use `MemoryFirestoreDriver`.
  - `loadLibrary` reads each collection once when the session starts. While
    `subscribeLibrary` is active, `LiveCollectionDriver` serves reads
    from the latest snapshot; without a subscription it uses `getDocs`.
  - `loadLibraryFromCache` decrypts the last cached library with
    `getDocsFromCache` and does not purge trash or rewrite legacy
    documents. An empty cache is not treated as an empty account.
  - `saveNotePlacements` saves several note moves in one batch.
  - With a session, `subscribeLibrary` listens to the user’s collections. The
    store applies remote changes without a reload. If this tab has a
    pending save for a note, it keeps the local text.
  - Firestore uses a persistent cache: without a network the account can still read and
    write on the device and syncs when it reconnects.
  - When a cached query resumes, the SDK may emit the internal
    `BloomFilter error` warning if the server existence filter cannot be
    applied; it then re-queries fully and the data stays correct.
    The Firestore client starts with `setLogLevel("error")` so that
    warning does not appear in the console; real Firestore errors still
    show.

**Security Rules:** versioned in `firestore.rules` (`firebase.json` config).
They restrict read/write to the owner
(`request.auth.uid == userId`) with a verified email
(`request.auth.token.email_verified`), require allowed fields (`keys().hasOnly`),
types, encrypted `ciphertext` shapes, optional `pinned`,
`depth` 1–5, timestamps, and immutable `createdAt` on updates.
The 20,000-character note cap is enforced after decryption in the domain
and `FirebaseRepository`. Vault documents can be read and written only by
the owner.
Depth and capacity limits are validated in `FirebaseRepository`
(and in the domain) as an application layer, with no counts in the rules.
Inactivity is measured with `accountProfiles/{uid}.lastActiveAt`. The old `meta` and `activity` subcollections can only be read and deleted, so they can be cleaned up.
Read-only shared notes live in `shares/{shareId}`: anyone can fetch one
document while it is still inside its three-day lifetime, listing is closed,
a verified owner can create it, and the owner or anyone after expiry can
delete it. The decryption key is in the URL hash, not in the request path.
Suggestions live in `suggestions/{id}`: without a session one can be created
with an empty sender; with a session, the email must be verified.
Only an administrator can read or move them. The administrator is recognized
by an `admins/{uid}` document created in the console and also needs a
verified email; the rules use `exists()` only for that check. The
`accountProfiles/{uid}` directory stores email, `createdAt`, and
`lastActiveAt` to list inactive accounts.

## Authentication and session

- Firebase Auth with **Google** (popup on desktop, redirect on mobile with
  fallback if the popup is blocked) and **email/password** (sign-in, sign-up, and
  password recovery). Magic link is not used because of Spark plan limits.
- After the email is verified, a signed-in account must create or unlock a
  client-side vault before cloud notes load (`authStatus: "locked"`). The
  vault passphrase is independent of Google or password sign-in. A recovery
  key is shown once. The unwrapped vault key may stay on this device in
  IndexedDB so a returning session on the same browser does not ask again.
  Guest notes stay in the browser and are not encrypted in the cloud.
  Vault passphrase fields are masked text inputs with `autocomplete="off"`,
  so the browser password manager does not treat them as the sign-in
  password (ADR 0038).
- On a production host (`syncnote.click`, `www.syncnote.click`, or the
  legacy Vercel host), Firebase uses that host as `authDomain` so Google
  shows the address the person opened. `/__/auth/*` is forwarded to
  `syncnote-c4ae5.firebaseapp.com` (ADR 0040). The service worker does not
  intercept `/__/`.
- `AuthService` (`src/data/auth-service.ts`) abstracts `subscribe`,
  `signInWithGoogle`, `signInWithEmail`, `signUpWithEmail`,
  `sendPasswordResetEmail`, `sendEmailVerification`, `reloadCurrentUser`, and
  `signOut`.
  `FirebaseAuthService` translates Firebase errors (`auth-errors.ts`).
  Reset uses `sendPasswordResetEmail` and shows the same notice
  whether or not the account exists, so registered emails are not revealed. The email
  language follows the app preference. Password sign-up sends
  the verification link (ADR 0030).
- App Check initializes in `firebase-client.ts` before Auth and Firestore
  when the site key exists. Without that key, the client does not change
  (ADR 0031).
- Sign-out is requested in the settings menu and confirmed in that
  same menu: the option list is replaced by the message, with Back,
  the X, and a click outside to cancel.
- The store keeps `user`, `authStatus` (`initializing | guest |
  unverified | locked | authenticated`), and the auth dialog state. The
  active repository is chosen from the session: `LocalGuestRepository` with no
  user or with an unverified email, and `FirebaseRepository(uid)` after the
  email is verified and the note vault is unlocked.
- When the user changes (login, logout, account switch) or when an
  unverified email becomes verified, a session epoch is incremented,
  stale loads are discarded, the previous listener is cut, and
  notes/folders are reloaded from the matching repository. A token refresh for
  the same user and the same verification state is ignored.
  `configureNotesBackend()` lets tests inject a fake backend.
- After the vault is open, a signed-in load paints cached folders and
  notes when the local Firestore cache has data, then refreshes from
  the server and starts realtime sync. If the cache is empty, the
  first paint waits for the server so guest auto-import can still run.
  The inactivity check, legacy activity cleanup, and the admin flag
  run after that paint (ADR 0037). Admin pages wait until the admin
  check finishes.
- With an unverified email, `EmailVerificationGate` asks to confirm the
  link, lets the user resend it, or sign out. Guest notes
  stay in the browser.

## Guest → cloud migration

When the account email is already verified:

1. Its folders and notes are loaded from Firestore. If the local cache
   already has data, those notes can appear first; an empty cache still
   waits for the server before migration.
2. If the cloud is empty and local data exists (`dump()`), it calls
   `importGuestSnapshot()` (atomic batch) keeping the original ids.
3. Only if the batch succeeded does it run `clear()` on local storage.
4. If the batch fails, local notes are kept and a toast is shown.
5. If the account already has data, it does not merge silently. It asks whether to
   upload the guest notes that fit. Anything that exceeds the folder,
   note, or trash limit stays in the browser. While local notes remain,
   the session says you need to sign out to see them.

Local storage keys (do not break without a migration):

| Key | Use |
| --- | --- |
| `mynotes:guest:v1` | Guest folder and note snapshot |
| `mynotes:theme` | Light/dark theme preference |
| `mynotes:sidebar` | Sidebar open/collapsed preference |
| `mynotes:editor-text-size` | Editor text size (`sm` \| `md` \| `lg`) |
| `mynotes:language` | Interface language (`en` \| `es`). If there is no value, the browser language is used and, if it is neither Spanish nor English, `en` |
| `mynotes:dictation-language` | Dictation language (`browser` \| `en` \| `es`). Default `browser` follows the browser speech language |
| `mynotes:remember-last-note` | When `true`, opening or reloading the site reopens the last note |
| `mynotes:last-note-id` | Id of the last selected note, used only when remembering is on |
| `mynotes:pending-edits:v1` | Account edits that have not reached Firestore yet |
| `mynotes:retention:v1` | Deduplication of retention events |
| `mynotes:privacy-notice-seen` | When `true`, the first-visit privacy notice stays closed. Settings can open it again |

## Key flows

1. **Create a note (ephemeral draft):** the `+` FAB (`startNewNote`) creates an
   in-memory `EphemeralDraft`. While the content is empty, nothing is written
   to the repository and the note does not appear in the list. With the first real character it is
   validated with `validateNewNote`, the note is inserted optimistically, and
   `repo.saveNote` is called. If it fails, the note is rolled back, the
   draft is restored, and a toast or `GuestUpgradeModal` is shown depending on the error code.
2. **Edit content and inline formatting:** the editor is a controlled
   `contentEditable` that renders the plain text and the `marks` ranges as themed
   spans (bold, italic, underline, highlight, code). The
   format bar applies or clears marks on the selection; without a selection,
   it turns the format of the next typed text on or off.
   “Clear formatting” removes marks from the selected range or, if there is no
   selection, from the whole note. Indentation is per paragraph: `Tab` adds a
   leading `\t` and `Shift+Tab` removes it, without bullets. The format menu adds or
   removes `• ` or a checklist on each affected line. Clicking a checklist box
   marks that item done and strikes through the rest of the paragraph.
   Editing, deleting, and pasting reconcile the ranges
   (`src/domain/formatting.ts`); undo/redo belongs to the editor. Optimistic update + `repo.saveNote`; with a session,
   edits are batched (1 s without typing, 3 s max) and saved before
   navigating, another mutation, signing out, or hiding the page. If
   it fails and there is no newer typing, content and formatting roll back. Highlight uses
   per-theme tokens (pastel yellow in light, pastel mint with dark ink in
   dark). Text size (`sm | md | lg`) is a global UI preference
   persisted in `mynotes:editor-text-size`.
   On a computer, Dictate uses the browser speech API and inserts text at
   the caret. Ctrl+Alt+X starts or stops it. The microphone shows a
   listening state as soon as it starts. A rising cue plays when
   recording starts, and a falling cue plays when dictation stops,
   including when the person types in the note (ADR 0036). The
   recognition language defaults to the browser language, not the
   interface language, and Settings can set it to English or Spanish
   (ADR 0033).
3. **Drag & drop:** notes and folders can be dragged from anywhere on
   the row. `validateMoveNote` → `moveNoteInList` (pure transition that
   recalculates positions) → save only the notes that changed. Folders
   use `validateMoveFolder` → `applyFolderMove`, including a sibling
   `position` when the drop is an insertion line rather than a nest
   (ADR 0039). If the repository rejects, rollback to the previous state
   and toast.
4. **Delete a folder:** if the subtree has no notes, `applyFolderDeletion`
   deletes it permanently. If it has notes, the folder and those notes go to
   the trash. If the notes do not fit in the trash quota, nothing is deleted and
   the limit dialog is shown. In Firestore this is applied in an atomic batch.
5. **Trash:** `deleteNote` stores `deletedAt` and takes the note out of the
   active lists. Folders with notes can also be in the trash. They
   can be restored or emptied; after 10 days `purgeExpiredTrash` deletes what
   expired. Restoring a note or a folder fails if the active total of notes
   or folders would exceed the quota. A guest can keep 2 notes in the
   trash; an account, 100.
6. **Limits:** guest 1 folder / 2 notes / 2 in the trash. The domain
   returns `GUEST_FOLDER_LIMIT`, `GUEST_NOTE_LIMIT`, or `GUEST_TRASH_LIMIT`; the
   store maps that to `upgradeModal`. Signed-in accounts have 20
   folders, 100 notes in total with no per-folder cap, 100 in the trash, and
   depth 5 (`ACCOUNT_FOLDER_LIMIT`, `ACCOUNT_NOTE_LIMIT`,
   `ACCOUNT_TRASH_LIMIT`, `FOLDER_DEPTH_LIMIT`).
   The account card shows the total of active notes over
   `NOTE_LIMITS.ACCOUNT_MAX_NOTES`.

7. **Retention analytics:** the store notifies `RetentionTracker`
   (`src/data/retention-tracker.ts`), which sends events to `AnalyticsService`.
   In production that is `FirebaseAnalyticsService`; tests use a fake.

## Principles

- The note body is always plain text: rich HTML is not stored or
  exposed. Inline formatting is modeled as `marks` ranges separate from the
  text. The clipboard carries `text/plain` and semantic HTML of the supported
  formats; on paste, that HTML, Slack marks, or clipboard
  markdown are converted into `marks` and not stored. If Slack copies
  code as plain text between backticks, paste strips those marks and
  applies the `code` mark.
- Pure business rules live in `src/domain/` (`notes.ts` and
  `formatting.ts`); transitions receive `now` when they need a date so
  they can be tested and reused in Expo. Inline rules are available
  to every user with no gating.
- State transitions are pure functions in `domain` (they receive `now`
  when they need a date) so they can be tested and reused in Expo.
- Do not duplicate business rules in components; the source of truth is
  `src/domain/notes.ts` and it is revalidated in each repository.
- The Firebase SDK is imported only in `src/data/`. There are no private keys on
  the client: only `NEXT_PUBLIC_FIREBASE_*` variables (see `.env.example`).
- There is no custom backend or another database: Firebase Auth + Cloud Firestore.

## Related documents

- `docs/conventions.md` — where each file goes and code patterns.
- `docs/testing.md` — test location and strategy.
- `docs/decisions/` — ADRs with the architecture decisions.
- `docs/roadmap.md` — project status and direction.
- `docs/todo.md` — pending backlog.
- `docs/growth-plan.md` — retention, acquisition, and monetization plan.
