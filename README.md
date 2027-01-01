# SyncNote — minimalist notes in the cloud

A minimalist notes app for writing without distractions. Accounts
sync across devices with **Firebase Auth + Cloud Firestore** and, without
a session, **guest mode** stays 100% local in the browser.

Production: [https://syncnote.click](https://syncnote.click).

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). If that port is busy:

```bash
npm run dev -- -p 3070
```

and open [http://localhost:3070](http://localhost:3070).

Requirements: Node.js 20.9 or newer and npm.

### Configure Firebase

1. Copy `.env.example` to `.env.local` and fill in the public keys of your
   Firebase web app (Project settings → General → Your apps):
   `NEXT_PUBLIC_FIREBASE_API_KEY`, `AUTH_DOMAIN`, `PROJECT_ID`,
   `STORAGE_BUCKET`, `MESSAGING_SENDER_ID`, `APP_ID` and, optionally,
   `MEASUREMENT_ID` (enables Firebase Analytics in production). These are public identifiers, not secrets; never put
   private keys or service accounts in `NEXT_PUBLIC_*` or commit them.
2. In Firebase Console → **Authentication** → Sign-in method, enable
   **Google** and **Email/Password**.
3. In **Authentication** → Settings → Authorized domains, add the
   production domains (`syncnote.click` and `www.syncnote.click`; `localhost` is already there by default). Keep the legacy Vercel host while old links still redirect.
4. In the Google Cloud web OAuth client, add the redirect URIs
   `https://syncnote.click/__/auth/handler` and
   `https://www.syncnote.click/__/auth/handler`, and keep
   `https://<project-id>.firebaseapp.com/__/auth/handler`. In production the
   app uses the host the person opened as `authDomain` and forwards
   `/__/auth/*` to Firebase, so Google shows that domain.
5. In **Firestore Database**, create the database and publish the rules from
   `firestore.rules` (console or `firebase deploy --only firestore:rules` with
   `firebase.json`). Publish them again after this change: they now
   require encrypted note and folder documents, and a verified email.
6. In **Authentication** → Templates, the verification email can
   keep the Firebase template. The link returns to the app.
7. App Check (after deploying the client): create a reCAPTCHA Enterprise
   site key, without `localhost` in the production domains.
   Register the web app in Firebase → Security → App Check. Put the key in
   `NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY` (Vercel and `.env.local`). Watch
   the metrics and only then enforce App Check for Authentication and
   Firestore. Locally, register the debug token printed by the
   browser console. Without the key, App Check does not start.

Without `.env.local`, the app shows a clear error when it tries to initialize
Firebase; local guest mode still works.

## What Phase 2 includes

- **Real accounts** with Firebase Auth: Google (popup on desktop, redirect
  on mobile) and email/password (sign in, create an account, and reset
  the password). No magic link because of Spark plan limits. Creating an
  account with a password sends a link; until it is confirmed, guest
  notes stay in this browser.
- **Cloud Firestore sync** per user:
  `users/{uid}/folders/{folderId}` and `users/{uid}/notes/{noteId}`. Note
  bodies, formatting, and folder names are encrypted on the device before
  they sync. Opening the cloud library requires a vault passphrase (or the
  recovery key shown at setup). The Firebase SDK is imported only inside
  `src/data/`. With a session, changes from another device appear without a
  reload. If the network drops, the note stays on this device and uploads
  when the connection returns.
- **Guest mode as fallback**: without a session, notes live in
  `localStorage` (`mynotes:guest:v1`) with at most 1 folder and 2 notes.
- **Automatic guest → cloud migration**: if the account has no notes and there is
  local data, it uploads in a single atomic batch, keeping ids, and then
  local storage is cleared. If the batch fails, nothing local is deleted.
  If the account already has data, it asks whether to upload the guest notes
  that fit. Anything that hits the folder, note, or trash limit
  stays in this browser; you have to sign out to see them.
- **Plain-text editor** with an ephemeral in-memory draft: creating a note
  writes nothing until you type the first character. If you leave without writing,
  the draft is discarded and leaves no orphans.
- **Inline formatting** for every user: bold, italic, underline,
  highlight, inline code, and “Clear formatting”. With text selected, the
  format applies to that selection; without a selection, what you type
  next uses the active format. “Clear formatting” acts on the
  selection or, if nothing is selected, on the whole note. Text size
  has 3 steps (`A−` / `A+`). The body stays plain text and the
  formatting is stored as `marks` ranges (never HTML); highlight changes
  with the theme (pastel yellow in light, pastel mint in dark).
- **Paste and copy with compatible formatting**: when copying or cutting, the note
  carries plain text and the formatting it already supports (bold, italic, underline,
  highlight, and code). When pasting from Slack or another app, those same formats
  are kept. The body stays plain text; clipboard HTML
  is not stored.
- **Paragraph indentation**: `Tab`, `Shift+Tab`, and the indent button
  indent or outdent the caret line or each paragraph in the selection,
  without adding bullets. The list button in the format menu is what puts
  `• ` on each paragraph. The checklist button puts a box on each
  paragraph; clicking the box marks the item done and strikes through
  that paragraph.
- **Collapsible sidebar** with a folder and note tree, account/guest
  card, theme switch, and a mobile drawer. With a session it shows the
  user; signing out asks for confirmation in the settings menu.
- **Light/dark theme** persisted and applied before paint (no flash).
- **Drag & drop** with `@dnd-kit/core`: drag notes onto a folder, onto the
  “Outside folders” zone, or onto another note to reorder. Drag a folder onto
  another folder to nest it, or onto the line between folders to keep it at
  that level, including last among the root folders. Optimistic update with
  rollback if the repository rejects the move.
- **Folders**: create, rename inline, and delete. When deleting a folder,
  its notes stay in “Outside folders”; in Firestore this happens in an atomic
  batch.
- **Business limits** in `src/domain/notes.ts`, revalidated in each
  repository and in the Security Rules (`firestore.rules`).
- Success/error **toasts** with Sonner, confirmations for deletes, and shortcuts
  `Ctrl/Cmd + Alt + N` (new note), `Ctrl/Cmd + K` (search), and `Escape` to close modals.

## Architecture

```
src/
  domain/notes.ts                  Pure rules: types, limits, validations,
                                   transitions, titles, and word count.
  domain/formatting.ts             Pure inline formatting: marks ranges, edit
                                   reconciliation, and segments for the UI.
  data/notes-repository.ts         NotesRepository contract (+ GuestRepository,
                                   CloudNotesRepository) and snapshot types.
  data/LocalGuestRepository.ts     Local guest persistence (localStorage).
  data/FirebaseRepository.ts       Cloud Firestore persistence per user.
  data/firestore-driver.ts         Firestore abstraction for tests.
  data/firestore-web-driver.ts     Real driver with the Firestore SDK.
  data/MemoryFirestoreDriver.ts    In-memory driver for tests.
  data/auth-service.ts             AuthService/AuthUser contract.
  data/firebase-auth.ts            Firebase Auth (Google, email/password, reset, and verification).
  data/firebase-client.ts          Lazy initialization of app/auth/db and App Check.
  data/firebase-app-check.ts       App Check with reCAPTCHA; skipped if there is no key.
  data/auth-errors.ts              Firebase Auth error translation.
  data/backend.ts                  Backend injectable into the store.
  store/notes-store.ts             Zustand state: session, hydration, ephemeral
                                   draft, CRUD, optimistic DnD, migration, theme.
  components/notes/                UI: NotesApp, Sidebar, FolderNode, NoteRow,
                                   Editor, FormattingToolbar, DragProvider,
                                   NewNoteFab, modals.
  components/auth/                 AuthDialog (sign-in/sign-up and reset) and the email confirmation screen.
  components/ui/                   Reusable Modal and ConfirmDialog.
  components/pwa/                  Service worker registration in production.
  app/                             Layout, page, styles, favicon, manifest, and OG image.
public/                            Service worker and install PNG icons.
firestore.rules                    Versioned Security Rules.
firebase.json                      Rules deploy config.
.env.example                       Public Firebase variable template.
```

The store talks only to `NotesRepository`; the active backend is injected with
`configureNotesBackend()` / `createFirebaseBackend()`: `LocalGuestRepository`
without a session and `FirebaseRepository(uid)` with a session. The UI never imports
Firebase or repositories directly.

## Limits

| Concept | Guest (no session) | Account (signed in) |
| --- | --- | --- |
| Folders | 1 | 20 |
| Notes | 2 | 100 in total, no per-folder cap |
| Trash | 2 | 100 |
| Folder depth | 5 | 5 |
| Name length | 80 | 80 |
| Title length | 120 | 120 |

When a guest limit is exceeded, `GuestUpgradeModal` opens, inviting the
user to create an account and opening `AuthDialog`. Account limits show the same dialog
with the quota that was reached.

## Security

- `firestore.rules` restricts read/write to the owner
  (`request.auth.uid == userId`) with a verified email, validates allowed
  fields, types, lengths, `depth` 1–5, and immutable `createdAt` on
  updates. It does not use counts.
- The client Firebase config is public keys by design; access
  control lives in the rules.
- Unit tests never touch real Firebase.

## Documentation

- [`AGENTS.md`](AGENTS.md): entry guide for agents (commands, hard rules, and links).
- [`docs/architecture.md`](docs/architecture.md): layers, dependencies, and data flow.
- [`docs/conventions.md`](docs/conventions.md): where each file goes and code patterns.
- [`docs/testing.md`](docs/testing.md): test location and strategy.
- [`docs/decisions/`](docs/decisions/README.md): ADRs with the decisions made.
- [`docs/roadmap.md`](docs/roadmap.md): status by phase and project direction.
- [`docs/todo.md`](docs/todo.md): pending backlog.
- [`docs/growth-plan.md`](docs/growth-plan.md): retention, acquisition, and monetization plan.
- [`AGENTS.md`](AGENTS.md): repository rules, including the
  `release` to `master` branch flow.
- [`.agents/skills/release-deploy-notes/SKILL.md`](.agents/skills/release-deploy-notes/SKILL.md):
  short summary of what will deploy when merging `release`, and how
  to validate it.
- [`.agents/skills/marketing/SKILL.md`](.agents/skills/marketing/SKILL.md):
  ready-to-paste social post for a merge, named features, or a new
  promotional post.

## Tests and quality

```bash
npm test           # Vitest: domain, repositories, contract, migration, and store
npm run typecheck  # strict TypeScript
npm run lint       # ESLint
npm run build      # production build
```

## Next phases

- **Phase 3**: advanced themes and expanded interactions. The installable PWA is
  already done: manifest, icons, and service worker.
- **Phase 4**: monorepo with Expo for the mobile app sharing the domain.
