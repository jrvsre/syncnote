# Code conventions and file placement

Guide for quickly deciding where each thing goes and how code is written.
If something does not fit the table, you are probably mixing layers: see
`docs/architecture.md`.

## Where does this file go?

| Kind of code | Location | Current examples |
| --- | --- | --- |
| Business rules, model types, limits, validators, state transitions | `src/domain/` | `src/domain/notes.ts`, `src/domain/formatting.ts`, `src/domain/export-notes.ts`, `src/domain/share-link.ts` |
| Persistence contract | `src/data/` | `src/data/notes-repository.ts`, `firestore-driver.ts`, `auth-service.ts` |
| Persistence implementation | `src/data/` | `LocalGuestRepository.ts`, `FirebaseRepository.ts`, `firestore-web-driver.ts`, `share-repository.ts` |
| Integration with external SDKs (Firebase) | `src/data/` | `firebase-client.ts`, `firebase-auth.ts`, `firebase-app-check.ts`, `firebase-auth-domain.ts`, `backend.ts` |
| Global state, session, hydration, actions, optimistic DnD, theme, toasts | `src/store/` | `src/store/notes-store.ts` |
| Notes feature components | `src/components/notes/` | `NotesApp.tsx`, `Sidebar.tsx`, `Editor.tsx`, `FormattingToolbar.tsx`, `DragProvider.tsx`, `FolderInsertSlot.tsx`, `PoliciesPage.tsx` |
| Authentication components | `src/components/auth/` | `AuthDialog.tsx`, `EmailVerificationGate.tsx`, `VaultGate.tsx` |
| Suggestion inbox | `src/components/suggestions/` | `SuggestionFab.tsx` |
| Administration | `src/components/admin/` | `AdminSuggestionsPage.tsx`, `AdminUsersPage.tsx` |
| Reusable components without business logic | `src/components/ui/` | `Modal.tsx`, `ConfirmDialog.tsx`, `AppLogo.tsx`, `InfoHint.tsx` |
| PWA registration and service worker | `src/components/pwa/` and `public/` | `ServiceWorkerRegister.tsx`, `public/sw.js`, `public/icons/` |
| Apply the initial language in the layout | `src/components/i18n/` | `LanguageBootstrap.tsx` |
| Generic utilities | `src/lib/` | `src/lib/cn.ts`, `src/lib/clipboard-formatting.ts`, `src/lib/speech-dictation.ts`, `src/lib/dictation-cues.ts`, `src/lib/vault-secret-field.ts` |
| Routes, layout, metadata, global styles | `src/app/` | `layout.tsx`, `page.tsx`, `globals.css`, `manifest.ts` |
| Unit tests | Next to the source file | `src/domain/notes.test.ts` |
| Integration tests | Next to the module or in `src/data/` / `src/store/` | `src/store/notes-store.test.ts` |
| UI smoke (Playwright) | `e2e/` | `e2e/smoke.spec.ts` |
| GitHub Actions workflows | `.github/workflows/` | `smoke.yml`, `require-release.yml` |
| Documentation for agents and humans | `docs/` and `AGENTS.md` | this file |
| Skill for summarizing a `release` deploy | `.agents/skills/release-deploy-notes/` | `SKILL.md` |
| Skill for writing a SyncNote social post | `.agents/skills/marketing/` | `SKILL.md` |
| Pending items and backlog | `docs/todo.md` | living list of things to do |
| Retention, acquisition, and monetization | `docs/growth-plan.md` | living plan with statuses |

Placement rules:

- A new UI feature (for example authentication) goes in
  `src/components/<feature>/`, not mixed into `components/notes/`.
- A persistence implementation (`LocalGuestRepository`,
  `FirebaseRepository`) goes in `src/data/` and implements `NotesRepository`
  (and `GuestRepository`/`CloudNotesRepository` if it applies). The Firebase SDK
  may be imported only inside `src/data/` (`firebase-client.ts`,
  `firebase-auth.ts`, `firebase-analytics.ts`, `firestore-web-driver.ts`).
- `FirebaseRepository` does not import the SDK: it depends on `FirestoreDriver`.
  Tests use `MemoryFirestoreDriver`; production uses `WebFirestoreDriver`.
  Account writes go through a `NoteCipher` so Firestore stores ciphertext.
- Security Rules live in `firestore.rules` (root) and are configured with
  `firebase.json`.
- If a component starts owning business rules (limits, validations),
  move them to `src/domain/notes.ts` and add tests there.
- If a helper is used by only one component, leave it in that file; if two
  or more use it, consider `src/lib/` (generic) or `src/domain/` (pure rule).

## Names and exports

| Element | Convention | Example |
| --- | --- | --- |
| React components | `PascalCase.tsx`, named export | `export function Sidebar()` |
| Non-component modules | `camelCase.ts` / `kebab-case.ts` | `notes-store.ts`, `notes-repository.ts` |
| Classes / implementations | `PascalCase.ts` | `LocalGuestRepository.ts` |
| Tests | same as the source + `.test.ts` | `notes.test.ts` |
| Constants and limits | `UPPER_SNAKE_CASE` | `NOTE_LIMITS`, `GUEST_STORAGE_KEY` |
| Functions / variables | `camelCase` | `validateNewNote`, `moveNoteInList` |
| Types and interfaces | `PascalCase` | `NotesRepository`, `RuleResult` |

- Use **named exports** in components, store, domain, and data. The only
  exception is Next special files (`page.tsx`, `layout.tsx`), which
  require `export default`.
- User-visible messages (toasts, errors, UI text) come from
  `src/lib/i18n.ts`. With no saved preference, the initial language follows the
  browser: Spanish if the first supported language is `es`, and English in
  any other case. The chosen preference is saved in `mynotes:language`
  and wins over the browser.
- Repository language is English. Comments, identifiers, test names, and
  documentation are in English. The only Spanish text is the `es` locale
  catalog, assertions that check those strings, and the native language label.

## Client/server boundaries

- `"use client"` only in files that use hooks, events, browser APIs, or
  the store. Today: every component in `src/components/**`,
  `src/store/notes-store.ts`, and the `src/data/` modules that touch Web
  Storage/Firebase at runtime.
- `src/domain/**`, `src/data/notes-repository.ts`, `firestore-driver.ts`, and
  `auth-service.ts` must be server-safe: no `window`, `document`, or
  `localStorage` at module level.
- `LocalGuestRepository` receives `StorageLike` in the constructor; the singleton
  `getLocalGuestRepository()` touches `window.localStorage` lazily and
  is used only from `src/data/backend.ts` on the client.
- `firebase-client.ts` initializes app/auth/db lazily from
  `NEXT_PUBLIC_FIREBASE_*`; it must not run during SSR. Do not import
  `firebase-client.ts` from components or from the store.
- Public Firebase config lives in `.env.local` (template
  `.env.example`). Never write private keys in `NEXT_PUBLIC_*` variables.
- `src/app/layout.tsx` includes an inline script that applies `data-theme` before
  the first paint; do not remove it or move it into a React effect.

## Imports and aliases

- Use the `@/` alias for imports across layers and folders:
  `import { useNotesStore } from "@/store/notes-store";`.
- Relative imports are reserved for sibling files
  (`import { Sidebar } from "./Sidebar";`) and tests next to their source.
- Observed order in the repo: external dependencies, blank line, `@/`
  imports, blank line, relative imports. Type imports use
  `import type`.
- Do not import `LocalGuestRepository` or Firebase modules from components.
  The UI always goes through the store.
- The active backend is injected with `configureNotesBackend()` (tests) or
  `createFirebaseBackend()` (production); the store must not call
  `getLocalGuestRepository()` or construct `FirebaseRepository` directly
  outside `backend.ts`.

## State and UI

- Read the store with concrete selectors:
  `const hydrated = useNotesStore((state) => state.hydrated);`.
- Actions and orchestration logic live in the store; components
  only trigger actions and render state.
- **Optimistic updates with rollback:** save the previous state, apply
  the change, call the repository, and if it rejects, restore and show a toast
  (`moveNote`, `moveFolder`, `renameFolder`, `deleteFolder`, `deleteNote`,
  `restoreNote`, `restoreFolder`, `emptyTrash`).
- User feedback:
  - generic success/error → Sonner `toast` (`toast.error`, `toast.success`,
    `toast.info`);
  - guest limits → `GuestUpgradeModal` with `reason: "folders" | "notes" | "general"`; its CTA opens `AuthDialog` (`openAuthModal`);
  - session errors → `authError` in the store, shown inside `AuthDialog`;
  - destructive action → `ConfirmDialog`.
- Session and auth: `AuthDialog` only triggers store actions
  (`signInWithGoogle`, `signInWithEmail`, `signUpWithEmail`,
  `sendPasswordReset`). `EmailVerificationGate` uses
  `confirmEmailVerification`, `resendVerificationEmail`, and `signOut`. The
  store exposes `user`, `authStatus`, `authBusy`, `authError`, `authNotice`, and
  `openAuthModal`. The `Sidebar` account card shows the signed-in user
  or guest mode. `signOut` is offered in the settings menu
  and asks for confirmation in that same menu.
- “This browser” vs “your account” copy: use `authStatus === "authenticated"`
  (or `isGuest`) to choose the copy; do not assume a fixed guest mode. An
  unverified email does not count as an account ready for the cloud.
- Do not add new global state outside the store without justification.
- Theme is controlled with `data-theme="light" | "dark"` on `<html>` and semantic
  tokens defined in `src/app/globals.css` (`bg-canvas`, `text-ink`,
  `text-muted`, `bg-accent`, `text-success`, etc.). Prefer those tokens over
  arbitrary colors. The accent is the logo blue (`#2660EA`); sync
  green (`text-success`) is reserved for saved and
  confirmation states. Inline formatting uses its own tokens (`--mark-highlight-bg`,
  `--mark-highlight-ink`, `--code-bg`, `--code-line`, `--code-ink`,
  `--editor-selection`) that change by theme: in dark mode highlight is pastel
  mint with dark ink, not the yellow of the light theme.
- Combine conditional classes with `cn()` (`src/lib/cn.ts`).
- Icons with `lucide-react`; if they are decorative, `aria-hidden="true"`.

## Errors and validation

- The domain **does not throw** in validators: it returns `RuleResult` with
  `ruleOk()` / `ruleFail(code, message)`.
- The repository **throws** `DomainRuleError` (with `code` and `message`) when a
  rule is violated.
- In the store, check with `isDomainRuleError(error)` and decide between
  `upgradeModal` or `toast.error`. Never leave a rule error without feedback.
- Current codes in `RuleErrorCode`: `GUEST_FOLDER_LIMIT`,
  `GUEST_NOTE_LIMIT`, `GUEST_TRASH_LIMIT`, `ACCOUNT_FOLDER_LIMIT`,
  `ACCOUNT_NOTE_LIMIT`, `ACCOUNT_TRASH_LIMIT`, `FOLDER_DEPTH_LIMIT`,
  `EMPTY_FOLDER_NAME`, `FOLDER_NAME_TOO_LONG`, `FOLDER_NOT_FOUND`,
  `NOTE_NOT_FOUND`, `INVALID_SAVE`.
- For new rules: add the code to the union, implement the pure validator in
  `domain`, revalidate it in the repository if it applies, and add tests on both sides.

## Hard rules (do not break)

- Do not persist an empty draft: a note exists in storage only after
  the first real character.
- The note body is plain text: do not persist rich HTML. Inline
  formatting is stored separately as `marks` (`{ type, start, end }[]` over
  `content`); the UI renders it with spans and reconciles ranges while editing. The
  editor copies and pastes supported formats through semantic HTML on the
  clipboard, and converts that HTML to `marks` on paste. It also reads
  Slack marks and clipboard markdown. HTML is not persisted.
  Indentation writes a `\t` per level at the start of the paragraph; `• `
  bullets and `☐ ` / `☑ ` checklists are separate prefixes, chosen in the
  format menu. A checked checklist strikes through the rest of that
  paragraph.
- Inline formatting rules (normalize, toggle, clear a range,
  caret marks, reconcile edits, build segments, indent
  paragraphs, bulleted lists, and checklists) live in `src/domain/formatting.ts`,
  are pure, and are tested in `formatting.test.ts`.
  The editor must not build the note DOM with `innerHTML`. Clipboard
  HTML is parsed into text and `marks`; it is not inserted into the note.
  Without a selection, turning a format on leaves that style ready for the next
  typed text; “Clear formatting” without a selection clears the whole note.
- When deleting a folder, its notes stay at the root (“Outside folders”).
- Business limits live in `NOTE_LIMITS` (`src/domain/notes.ts`):
  depth 5, guest 1 folder / 2 notes / 2 in the trash, account
  20 folders / 100 notes in total / 100 in the trash,
  folder name 80, title 120, note body 20,000 characters.
- The store uses the injected active repository; never `localStorage` directly
  for notes/folders. Local guest persistence still goes through
  `LocalGuestRepository`.
- With a session (`authStatus === "authenticated"`) guest quotas do not
  apply; 20 folders, 100 notes in total with no per-folder cap,
  100 in the trash, and depth 5 apply. Without a session, guest 1 folder / 2 notes / 2 in the trash.
- Guest → cloud migration: only after verifying the email. If the
  account is empty, snapshot in a single
  atomic batch and local `clear()` only after success. If the account already has
  data, ask and upload only what fits; anything that exceeds a limit
  stays in the browser. If it fails, keep the local data and notify.
- Do not expose private keys or service accounts in `NEXT_PUBLIC_*`; only the
  public config documented in `.env.example`.
- If you change a domain rule that affects persisted fields, update
  `firestore.rules` (and republish it in Firebase). Unit tests must never
  touch real Firebase.
- Before touching Next.js APIs, check `node_modules/next/dist/docs/`
  (this Next version has changes from earlier versions).

## Checklist for a new feature

1. Pure rules? → `src/domain/notes.ts` + tests in `notes.test.ts`.
2. New persistence? → extend `NotesRepository` and all of its
   implementations + tests.
3. Global state? → action in `src/store/notes-store.ts` + test in
   `notes-store.test.ts`.
4. UI? → component in `src/components/notes/`, `src/components/auth/`
   (if it is session-related) or `ui/` if it is generic.
5. Route/API? → `src/app/`.
6. Relevant decision? → ADR in `docs/decisions/`.
7. If a persisted rule changes, update `firestore.rules` and republish it.
8. Run `npm test`, `npm run typecheck`, and `npm run lint` (and `npm run build`
   if you touched `src/app/` or Next config).

## Branches and pull requests

For now, every piece of work that goes to a pull request joins the
`release` branch, targeting `master`. If the `release` pull request is already
open, its description is updated with the new work. A different branch
is created only when it is explicitly requested. The detail is in
`AGENTS.md`. To summarize what will deploy on merge, use the skill
`.agents/skills/release-deploy-notes/SKILL.md`. To write a social post,
use the skill `.agents/skills/marketing/SKILL.md`.
