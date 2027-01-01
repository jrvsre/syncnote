# Testing

Runner: **Vitest**. Config in `vitest.config.mts`:

- `environment: "node"` (no real DOM).
- `include: ["src/**/*.test.ts"]`.
- Alias `@` → `./src`.

## Commands

```bash
npm test           # Vitest in one pass
npm run test:smoke # Playwright: UI smoke (after npm run build)
npm run typecheck  # tsc --noEmit
npm run lint       # ESLint
npm run build      # production build
```

Before calling a change finished: `npm test`, `npm run typecheck`, and
`npm run lint`. Also run `npm run build` if you touched `src/app/`,
`next.config.ts`, or dependencies. If the change affects a critical UI
flow, also run `npm run build && npm run test:smoke`.

## Where tests go

Tests sit **next to the file they cover** (same folder):

```
src/domain/notes.test.ts                     Pure rules, queries, and transitions
src/domain/formatting.test.ts                Inline marks: normalize, toggle, clear, reconcile, segments
src/lib/clipboard-formatting.test.ts         Clipboard HTML: serialize and read supported formats
src/lib/account-avatar.test.ts               Single initial for the account avatar
src/lib/site-metadata.test.ts                Public name, title, and description
src/data/firebase-auth-domain.test.ts        authDomain host in production and elsewhere
src/data/firebase-app-check.test.ts          App Check key, provider, and local debug token
src/data/LocalGuestRepository.test.ts        Local persistence + limits + migration
src/data/FirebaseRepository.test.ts          Fake Firestore: account limits, batch, snapshot
src/data/live-collection-driver.test.ts      Reads from the live snapshot and the cache
src/data/pending-edit-journal.test.ts        Local copy of pending edits
src/data/retention-tracker.test.ts           Retention events and their deduplication
src/store/note-save-scheduler.test.ts        Save batching
src/data/suggestions-repository.test.ts      Suggestion inbox: create, trash, and purge
src/data/admin-accounts.test.ts              Only accounts inactive for 12 months and the admin flag
src/domain/password.test.ts                  New password: length, letter, and number
src/domain/suggestions.test.ts               Search, pagination, and inbox validation
src/data/MemoryFirestoreDriver.ts            In-memory Firestore driver for tests
src/data/notes-repository.contract.ts        Shared contract suite (not *.test.ts)
src/store/notes-store.test.ts                Store: session, migration, DnD, draft, theme
src/domain/export-notes.test.ts              Export one note or the library as text or Markdown
src/domain/share-link.test.ts                Share URL, hash key, and three-day expiry
src/data/share-repository.test.ts            Encrypted share documents, expiry, and deletion
src/lib/document-title.test.ts               Localized tab titles for public and app routes
```

| Kind | File pattern | Location | Available today? |
| --- | --- | --- | --- |
| Unit | `*.test.ts` | Next to the module (`src/<layer>/`) | Yes |
| Integration | `*.integration.test.ts` | Next to the module or in `src/data/` / `src/store/` | Yes, via tests that integrate the store + real/fake repositories |
| Components / UI | `*.test.tsx` | Next to the component | No (see below) |
| UI smoke | `e2e/*.spec.ts` | `e2e/` | Yes, Playwright |

Notes:

- `*.integration.test.ts` already matches the current `include` (`src/**/*.test.ts`)
  because it ends in `.test.ts`; there is no need to change the config to add them.
- Do not create a parallel `tests/` folder: the repo follows the colocated-test
  convention.
- Test files are included in `tsconfig.json`, so
  `npm run typecheck` also validates them.

## How tests are written (repo patterns)

- **Be deterministic:** `LocalGuestRepository` accepts `storage`, `now`, and `newId`
  in the constructor. `FirebaseRepository` accepts an injected `FirestoreDriver`
  (in tests `MemoryFirestoreDriver`) plus fixed `now` and `newId`, instead of
  using `Date.now()`, `Math.random()`, or real Firebase.
- **Replace the browser, not the logic:** `notes-store.test.ts` uses
  `vi.stubGlobal("window" | "document", ...)`, its own `MemoryStorage`, and
  resets the store in `beforeEach`. Domain and
  repositories are not mocked in the store tests.
- **Fake backend through the contract:** to test session and migration the store uses
  `configureNotesBackend({ auth, getGuestRepository, createCloudRepository })`.
  The auth fake can simulate login, logout, and errors (`failNext`), and the
  cloud repository is a real `FirebaseRepository` against
  `MemoryFirestoreDriver`. Tests never instantiate the Firebase SDK or
  call the real project.
- **Mock only the external edge:** `sonner` is mocked with `vi.mock("sonner", ...)`
  so assertions can see which toasts fired without mounting React.
- **Assertions on observable effects:** store state, result of
  pure functions, raw snapshot at the `mynotes:guest:v1` key, or a
  `DomainRuleError` with its `code`.
- **No snapshots** of whole files and no tests that depend on real time.
- Current tests use `describe`/`it` in English; keep that style.

## What to cover in each layer

| Layer | What to cover |
| --- | --- |
| `src/domain/notes.ts` | Limits (`NOTE_LIMITS`), validators (`validateCreateFolder`, `validateNewNote`, `validateMoveNote`, `validateMoveFolder`, `validateFolderName`), transitions (`moveNoteInList`, `applyFolderDeletion`, `applyFolderMove`, including placing a root folder last), trash (`isTrashExpired`), and queries (`getFolderPath`, `deriveNoteTitle`, etc.) including edge cases and invalid inputs, and `planGuestMerge`. |
| `src/domain/formatting.ts` | `normalizeMarks`, `parseStoredMarks`, `toggleMark`, `clearMarksInRange`, `getActiveMarkTypes`, `getMarkTypesAtOffset`, `applyMarksForEdit` (including explicit caret inheritance), `reconcileMarksAfterTextChange`, `diffTextEdit`, `buildTextSegments`, `sliceMarks`, paragraph indentation (`indentParagraphs`, `outdentParagraphs`), bulleted lists (`toggleParagraphBullets`, continue/remove the bullet), checklists (`toggleParagraphChecklists`, `toggleParagraphChecklistChecked`, continue/remove the box), and `marks` limits, including out-of-range ranges, overlaps, splits, and paste without inheritance. |
| `src/lib/clipboard-formatting.ts` | Serialize marks to semantic HTML, read code/bold/italic/underline/highlight from Slack HTML (including `c-mrkdwn__code` and `data-stringify-type`), clipboard markdown, code backticks in plain text, line breaks, and the plain-text fallback. |
| `src/lib/account-avatar.ts` | Single initial from the name or the email. |
| `src/lib/vault-secret-field.ts` | Vault passphrase fields stay out of the browser login password manager. |
| `src/domain/email-domain.ts` | Any valid email domain is accepted when creating an account. |
| `src/domain/account-activity.ts` | Warning after 10 months and a keep-or-delete choice after 12 months. |
| `src/data/account-activity.ts` | `lastActiveAt` in `accountProfiles`; expired accounts keep their notes until the person decides. |
| `src/domain/export-notes.ts` | Plain-text and Markdown export for one note or the library. |
| `src/domain/share-link.ts` | Share path, key in the URL hash, and three-day expiry. |
| `src/data/share-repository.ts` | Public ciphertext share documents, decryption with the hash key, and deletion after expiry. |
| `src/lib/document-title.ts` | Tab titles for home, FAQ, policies, share, SEO pages, and 404. |
| `src/data/LocalGuestRepository.ts` | Persistence across instances, duplicated rule validation with `DomainRuleError`, corrupt/missing storage, older notes without `marks`, `dump` / `bulkInsert` / `clear`. Shares the contract suite. |
| `src/data/FirebaseRepository.ts` | Contract suite + account quota (20 folders, 100 notes in total, 100 in the trash), `loadLibrary`, `loadLibraryFromCache`, `saveNotePlacements`, write serialization, batch rollback when deleting a folder, encrypted document shape (no plaintext `content`, `marks`, or folder `name`), older notes without `marks`, corrupt `marks`, corrupt documents, `importGuestSnapshot` (atomic success with `marks`, failure with no effects, prior validation), and `subscribeLibrary`. |
| `src/domain/vault.ts` | Vault passphrase strength and recovery-key format/normalization. |
| `src/data/vault-crypto.ts` | Note encrypt/decrypt round-trip, AAD binding, and wrapping the vault key with a passphrase or recovery key. |
| `src/data/firestore-vault.ts` | Vault setup, device-key reopen, passphrase unlock, recovery-key unlock, and passphrase change. |
| `src/lib/i18n.ts` | English/Spanish dictionary, interpolation, and initial language from the saved preference or the browser |
| `src/lib/site-metadata.ts` | Public site name, title, description, and `https://syncnote.click` |
| `src/app/manifest.ts` | Installable manifest: name, `display`, and 192 and 512 icons |
| `src/lib/device.ts` | Phone detection for the undo/redo buttons |
| `src/lib/speech-dictation.ts` | Browser language for dictation, English/Spanish override, transcript spacing, recognition errors, start/stop, restart after silence, and the Ctrl+Alt+X shortcut |
| `src/lib/dictation-cues.ts` | Start and cancel dictation cues, including a single cancel per session and a silent fallback without audio |
| `src/data/MemoryFirestoreDriver.ts` | Test infrastructure: not tested in isolation; it mirrors `list`/`listFromCache`/`set`/`delete`/atomic `commit` and simulated failures. |
| `src/store/notes-store.ts` | Hydration, ephemeral draft (empty drafts are not persisted), optimistic CRUD with rollback, `marks` when materializing/editing/clearing, persisted editor text size, DnD and reorder (including moving a root folder to the end), persisted theme/sidebar, guest quotas, login/logout, password recovery, email verification (no migration or cloud load until confirmed), vault setup/unlock before cloud notes load, first-visit privacy notice, account note load (cached paint before the server refresh, empty cache waits, deferred inactivity and admin checks), realtime remote changes, batched saves, local→cloud migration (success, failure, cloud with data, and partial upload), auth errors, and opening the auth dialog from limits. |
| `src/data/firebase-app-check.ts` | Without a site key there is no App Check; in production the debug token is ignored; on localhost it is enabled. |
| `src/app/**` | Route handlers, server actions, or metadata with their own logic (`manifest.ts`). Note rules still live in `domain`. |

## Integration tests

Current patterns:

- **Repository contract suite:** `notes-repository.contract.ts`
  exports `runNotesRepositoryContract(name, { createRepository, reset })` and
  validates the same behavior against `LocalGuestRepository` and
  `FirebaseRepository` (persistence, validations, CRUD, move, folder
  delete, orphan notes).
- **Store + real/fake repository:** `notes-store.test.ts` runs the real store
  against `LocalGuestRepository` (in-memory storage), `FirebaseRepository` and
  `MemoryFirestoreDriver`, and a fake `AuthService` injected with
  `configureNotesBackend`.
- **Local → cloud migration:** `dump()` →
  `importGuestSnapshot()` → `clear()` is tested with no data loss, batch failure
  with no partial state or local delete, and the case of an account with its own notes.

Real Firebase is not used in unit tests. If a
`*.integration.test.ts` is added later, it must match the same `include` and still avoid
production (emulator or in-memory driver).

## UI smoke

Critical interface flows are covered with Playwright in `e2e/smoke.spec.ts`.
They run against the production build in guest mode, with no real Firebase.

Current scenarios:

- Load the empty workspace.
- Create a note and keep it after reload.
- Create a folder and keep the “Outside folders” section visible.
- Move a note into a folder and move it back out.
- Move a root folder below the other folders and keep it outside them.
- Send a note to the trash and restore it.
- Choose a dictation language in Settings and keep it after reload.
- Show the welcome notice once, then open Policies from Settings.

`npm run test:smoke` starts `next start`. Run `npm run build` first.
The `.github/workflows/smoke.yml` workflow runs every day at 03:00
Colombia time and can also be started by hand by choosing the branch.

These tests must stay short: the GitHub Actions job has a
5-minute cap. Do not add slow scenarios or account/Firebase flows to the smoke.

## Component tests (not available yet)

There is no support for rendering React in unit tests:

- `environment` is `"node"`.
- `jsdom` / `happy-dom` and `@testing-library/react` are not installed.

If you need component tests, first add those dependencies and
configure the environment (per file with `// @vitest-environment jsdom` or
by creating a separate project/config in `vitest.config.mts`). Update this
document and `package.json` in the same change. Do not write component tests
that assume a real `document` exists. UI smoke does not replace that layer:
it uses Playwright against the running app.

## Maintenance

- If you change the Vitest config (`include`, `environment`, alias) or
  Playwright (`playwright.config.ts`, `e2e/`), update this document.
- If you add a new layer or folder, add its row to the “Where tests go”
  table.
