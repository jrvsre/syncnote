# Roadmap

Project status and direction. Last update: **Phase 2 implemented**
(Firebase Auth + Cloud Firestore, hosting on Vercel) and the installable PWA from
Phase 3.

## Phase 1 — Local web MVP (closed)

100% client app, with no backend or sign-up; kept as guest mode:

- Collapsible sidebar with a folder and note tree; drawer on mobile.
- Plain-text editor with an ephemeral in-memory draft (nothing is persisted
  until the first real character).
- Copy/paste as plain text (`text/plain` only).
- Light/dark theme persisted and applied before the first paint.
- Drag & drop with `@dnd-kit/core` and optimistic updates with rollback.
- Folders: create, rename inline, delete (notes move to “Outside
  folders”).
- Limits: 5 nesting levels, 3 notes per folder, name 80 chars,
  title 120 chars; guest: 1 folder, 2 notes, and 2 in the trash.
- Guest mode in `localStorage` (`mynotes:guest:v1`) with `dump` /
  `bulkInsert` / `clear`.
- Sonner toasts, delete confirmations, `Ctrl/Cmd + Alt + N` and
  `Escape` shortcuts.
- Vitest tests for domain, local repository, and store.

## Phase 2 — Firebase: Auth + Cloud Firestore (current, implemented)

Real accounts, sync, and migration of local data:

- `FirebaseRepository` implements `NotesRepository` on Cloud Firestore with
  per-user data (`users/{uid}/folders/{folderId}` and
  `users/{uid}/notes/{noteId}`). The Firebase SDK is imported only in
  `src/data/`, through an injectable `FirestoreDriver`.
- Firebase Auth with **Google** (popup on desktop, redirect on mobile) and
  **email/password** (sign-in, sign-up, and password recovery). No
  magic link (Spark plan limit). Password sign-up asks to
  confirm the email before opening the cloud (ADR 0030).
- The client starts App Check when a site key is present. Enforcement is
  turned on in the console after reviewing metrics (ADR 0031).
- `AuthDialog` replaces the old informational modal: `GuestUpgradeModal` and
  the sidebar account card open real sign-in/sign-up. With a session, the
  sidebar shows the user; sign-out lives in the settings menu
  and asks for confirmation inside that same menu, without a full-screen
  dialog.
- Guests and accounts can send suggestions. The administrator reviews them
  at `/admin/suggestions` and sees only accounts inactive for 12 months at
  `/admin/users`.
- Backend injected into the store (`configureNotesBackend()` /
  `createFirebaseBackend()`): the active repository switches between
  `LocalGuestRepository` (no session) and `FirebaseRepository(uid)` (with a session).
- Signed-in accounts: 20 folders, 100 notes in total with no per-folder cap,
  100 in the trash, and depth 5 (ADR 0025). The guest keeps 1 folder / 2 notes / 2 in the trash.
- Interface in English by default, with Spanish selectable from
  Settings. Light/dark theme also lives in that menu.
- Guest → cloud migration: if the account is empty, `importGuestSnapshot()`
  writes everything in a single atomic batch with the original ids and only
  then is local data cleared. If it fails, local data is kept. If the
  cloud already has data, it asks whether to upload what fits; the rest stays
  in the browser until sign-out.
- `deleteFolder` in Firestore deletes an empty folder or moves a
  folder with notes to the trash, in an atomic batch; mutations are serialized.
- Security Rules versioned in `firestore.rules` (+ `firebase.json`):
  ownership by `request.auth.uid`, verified email, allowed fields,
  types, lengths, `depth` 1–5, and immutable `createdAt` on updates. No
  counts.
- Tests: reusable contract suite for `NotesRepository`
  (`notes-repository.contract.ts`), `FirebaseRepository` against
  `MemoryFirestoreDriver` (including snapshot import), and store with a
  fake backend (login, logout, limits, migration, errors).
- Client config through public `NEXT_PUBLIC_FIREBASE_*` variables
  (template in `.env.example`). Hosting on Vercel.
- **Inline formatting in the editor** (available to every user, no
  gating): bold, italic, underline, highlight, inline code, and clear
  formatting. With a selection it applies to the marked text; without a selection, the format
  stays active for what is typed next. Without a selection, “Clear
  formatting” clears the whole note. Text size in 3 steps
  (`sm | md | lg`) persisted in `mynotes:editor-text-size`. The body stays
  plain text; formatting is stored as `marks` ranges on the note
  (ADR 0005 and 0006) and highlight changes by theme (pastel yellow in light,
  pastel mint in dark). `firestore.rules` allows `marks` (list ≤ 2000).
  Copy and paste keep bold, italic, underline, highlight, and code
  both ways, including when bringing text from Slack (ADR 0008, 0009, and 0010).
  If Slack on iPhone copies code between backticks, paste strips
  those marks and applies the `code` mark.
- Drag notes and folders from anywhere on the sidebar
  row. Folders can be dropped into another folder or at the root.
- Trash: deleting a note keeps it for 10 days, it can be restored or
  emptied at any time, and after that deadline it is deleted on its own.
  Indentation is per paragraph: `Tab`, `Shift+Tab`, and the indent button
  indent or outdent the text with a tab, without bullets. `• ` bullets
  and checklists appear only from the format menu. A checked item shows
  a tick and strikes through that paragraph.
- Accounts: realtime listeners and Firestore offline cache (ADR 0016).
  A change on one device appears on the others without a reload. Without a network, the
  account saves on the device and syncs when the connection returns.
  A returning signed-in visit paints cached notes first, then refreshes
  from the server; inactivity and admin checks run after that paint
  (ADR 0037).
- Batched edit saves and validations from realtime
  sync (ADR 0024).
- Retention measurement with Firebase Analytics (ADR 0026).
- Desktop dictation in the note editor, using the browser speech
  language by default. Settings can choose English or Spanish.
  Ctrl+Alt+X starts or stops it, and the microphone shows a listening
  state while it is on (ADR 0033). A short sound plays when recording
  starts and another when dictation stops, including when the person
  types in the note (ADR 0036).
- Client-side encryption for account notes, marks, and folder names.
  Opening the cloud library requires a vault passphrase or recovery key
  (ADR 0034).
- Paragraph checklists from the format menu. Clicking the box marks the
  item done and strikes through that paragraph (ADR 0035).

### Known debt / cleanup candidates

- There are no component tests (see `docs/testing.md`).
- Quotas are validated on the client. Before charging, they will need to be
  validated on the server or in Firestore rules.
- If two devices edit the same note at once, the more recent
  `updatedAt` wins; there is no character-by-character merge.
- The deployed app needs the Vercel domain in Firebase Auth →
  Authorized domains and the Google/Email providers enabled.
  The web OAuth client also needs
  `https://syncnote.click/__/auth/handler` and
  `https://www.syncnote.click/__/auth/handler` (ADR 0040).

## Phase 3 — Advanced themes and offline (next)

- Advanced themes / customization.
- ~~Installable PWA (service worker and app cache).~~ Done on 2026-12-28.
  Account note cache stays in Firestore; the service worker covers the
  app shell and install.
- Expanded interactions.

## Phase 4 — Monorepo with Expo

- Monorepo with an Expo/React Native mobile app sharing `src/domain` (that is why
  the domain is pure and has no React/Next/DOM dependencies).

## What NOT to do now

- Do not import the Firebase SDK outside `src/data/`.
- Do not expose private keys or service accounts with `NEXT_PUBLIC_*`; only the
  public web app config.
- Do not add another backend/database: the backend is Firebase (Auth +
  Firestore). Magic link is not used because of Spark plan limits.
- Do not store or expose rich HTML: the note body is plain text
  and inline formatting is persisted as `marks` ranges (never HTML). The
  clipboard may carry semantic HTML only to exchange those
  formats; the note does not store that HTML. Indentation uses a `\t` per level
  and `• ` bullets or checklist prefixes only when the user asks for them.
- Do not duplicate business limits outside `src/domain/notes.ts` or formatting
  rules outside `src/domain/formatting.ts`; if a persisted rule changes,
  also update `firestore.rules` and republish.
- Do not break storage keys (`mynotes:guest:v1`, `mynotes:theme`,
  `mynotes:sidebar`, `mynotes:editor-text-size`, `mynotes:language`,
  `mynotes:dictation-language`, `mynotes:remember-last-note`,
  `mynotes:last-note-id`, `mynotes:privacy-notice-seen`) without a
  migration plan.
- Do not touch real Firebase in unit tests.

## How this document is updated

- When closing or starting a phase, move the matching items and reflect the
  status in `README.md` (summary for humans).
- Every relevant technical decision is recorded as an ADR in `docs/decisions/`
  (context, decision, and consequences), not only here.
- If a task changes phase or is discarded, say so explicitly.
- Loose pending items, with no assigned phase, go in `docs/todo.md`.
- The retention, acquisition, and monetization plan lives in `docs/growth-plan.md`.
