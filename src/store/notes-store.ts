"use client";

import { toast } from "sonner";
import { create } from "zustand";

import type { AuthUser } from "@/data/auth-service";
import { createFirebaseBackend } from "@/data/backend";
import type { NotesBackend } from "@/data/backend";
import type { VaultPrepareStatus } from "@/data/vault-service";
import type {
  CloudLibrarySnapshot,
  CloudNotesRepository,
  GuestSnapshot,
  NotesRepository,
} from "@/data/notes-repository";
import {
  EDITOR_TEXT_SIZES,
  hasSubstantiveNoteText,
  normalizeMarks,
  reconcileMarksAfterTextChange,
} from "@/domain/formatting";
import type { EditorTextSize } from "@/domain/formatting";
import {
  activeNotes,
  applyFolderDeletion,
  applyFolderMove,
  applyFolderRestore,
  createClientId,
  getFolderPath,
  getNotesInFolder,
  isDomainRuleError,
  isNotePinned,
  limitNoteContent,
  moveNoteInList,
  planGuestMerge,
  nextNotePosition,
  NOTE_LIMITS,
  trashedFolders,
  trashedNotes,
  validateCreateFolder,
  validateDeleteFolder,
  validateFolderName,
  validateMoveFolder,
  validateMoveNote,
  validateNewNote,
  validateRestoreFolder,
  validateRestoreNote,
  validateTrashNote,
} from "@/domain/notes";
import type {
  EphemeralDraft,
  Folder,
  Note,
  RuleErrorCode,
  TextMark,
  Theme,
  UpgradeReason,
} from "@/domain/notes";
import { applyDocumentTitle } from "@/lib/document-title";
import {
  applyLanguageToDocument,
  persistLanguagePreference,
  readLanguagePreference,
  t,
} from "@/lib/i18n";
import type { Locale, MessageKey } from "@/lib/i18n";
import {
  persistDictationLanguagePreference,
  readDictationLanguagePreference,
} from "@/lib/speech-dictation";
import type { DictationLanguagePreference } from "@/lib/speech-dictation";
import type { InactiveAccount } from "@/domain/account-activity";
import { emailDomain, isAllowedSignupEmail } from "@/domain/email-domain";
import { isAcceptableSignupPassword } from "@/domain/password";
import {
  isAcceptableVaultPassphrase,
  isValidRecoveryKey,
} from "@/domain/vault";
import { buildShareUrl } from "@/domain/share-link";
import { validateSuggestionDraft } from "@/domain/suggestions";
import type { Suggestion } from "@/domain/suggestions";
import { shouldReplayEdit } from "@/data/pending-edit-journal";
import type { JournaledEdit } from "@/data/pending-edit-journal";
import { RetentionTracker } from "@/data/retention-tracker";

import { NoteSaveScheduler } from "./note-save-scheduler";

export const THEME_STORAGE_KEY = "mynotes:theme";
export const SIDEBAR_STORAGE_KEY = "mynotes:sidebar";
export const EDITOR_TEXT_SIZE_STORAGE_KEY = "mynotes:editor-text-size";
export const REMEMBER_LAST_NOTE_STORAGE_KEY = "mynotes:remember-last-note";
export const LAST_NOTE_STORAGE_KEY = "mynotes:last-note-id";
export const PRIVACY_NOTICE_STORAGE_KEY = "mynotes:privacy-notice-seen";
export { LANGUAGE_STORAGE_KEY } from "@/lib/i18n";
export { DICTATION_LANGUAGE_STORAGE_KEY } from "@/lib/speech-dictation";

export type AuthStatus =
  | "initializing"
  | "guest"
  | "unverified"
  | "locked"
  | "authenticated";
export type AuthModalMode = "signin" | "signup" | "reset";
export type SyncStatus = "guest" | "synced" | "offline";

export interface NotesState {
  hydrated: boolean;
  folders: Folder[];
  notes: Note[];
  trashedNotes: Note[];
  trashedFolders: Folder[];
  selectedNoteId: string | null;
  selectedFolderId: string | null;
  draft: EphemeralDraft | null;
  expandedFolderIds: Record<string, boolean>;
  sidebarOpen: boolean;
  theme: Theme;
  language: Locale;
  /** Speech recognition language. Independent from the interface language. */
  dictationLanguage: DictationLanguagePreference;
  /** Preferred reading/typing size of the note editor (3 steps). */
  editorTextSize: EditorTextSize;
  /** When true, opening or reloading the site reopens the last selected note. */
  rememberLastNote: boolean;
  upgradeModal: { reason: UpgradeReason } | null;
  /** Folder currently showing its inline rename input in the sidebar. */
  renamingFolderId: string | null;

  user: AuthUser | null;
  authStatus: AuthStatus;
  /** Account sync state. Guests stay local; accounts go offline without losing writes. */
  syncStatus: SyncStatus;
  authModalOpen: boolean;
  authModalMode: AuthModalMode;
  authError: string | null;
  /** Success copy for password reset; shown inside `AuthDialog`. */
  authNotice: string | null;
  authBusy: boolean;
  /** Guest notes still stored in this browser after signing in. */
  guestNotesPending: boolean;
  guestMergePromptOpen: boolean;
  /** True when the signed-in user has an `admins/{uid}` document. */
  isAdmin: boolean;
  /** False while the signed-in admin check is still in flight. */
  adminReady: boolean;
  /** First-visit privacy notice, also reopenable from Settings. */
  privacyNoticeOpen: boolean;
  /** Approaching or expired inactivity, shown after the account library paints. */
  inactivityStatus: "approaching" | "expired" | null;
  /** Whether the encrypted library needs first-time setup or an unlock. */
  vaultMode: Exclude<VaultPrepareStatus, "open"> | null;
  vaultBusy: boolean;
  vaultError: string | null;
  /** Recovery key shown once after vault setup, before cloud notes open. */
  vaultRecoveryKey: string | null;

  hydrate: () => Promise<void>;
  toggleSidebar: () => void;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  setLanguage: (language: Locale) => void;
  setDictationLanguage: (language: DictationLanguagePreference) => void;
  setEditorTextSize: (size: EditorTextSize) => void;
  setRenamingFolderId: (folderId: string | null) => void;

  toggleFolderExpanded: (folderId: string, expanded?: boolean) => void;
  selectFolder: (folderId: string | null) => void;
  selectNote: (noteId: string) => void;
  /** Returns to the empty home view and clears the open note, folder, and draft. */
  goHome: () => void;
  setRememberLastNote: (remember: boolean) => void;
  dismissPrivacyNotice: () => void;
  toggleNotePin: (noteId: string) => Promise<void>;

  /** FAB "+": creates an in-memory blank buffer without touching storage. */
  startNewNote: () => void;
  updateDraftContent: (content: string, marks?: TextMark[]) => void;
  updateNoteContent: (noteId: string, content: string, marks?: TextMark[]) => void;
  /** Saves any account edits still waiting for the autosave delay. */
  flushPendingSaves: () => Promise<void>;
  deleteNote: (noteId: string) => Promise<void>;
  restoreNote: (noteId: string) => Promise<void>;
  restoreFolder: (folderId: string) => Promise<void>;
  deleteNoteForever: (noteId: string) => Promise<void>;
  deleteFolderForever: (folderId: string) => Promise<void>;
  emptyTrash: () => Promise<void>;

  createFolder: (parentId: string | null, name?: string) => Promise<string | null>;
  renameFolder: (folderId: string, name: string) => Promise<boolean>;
  deleteFolder: (folderId: string) => Promise<void>;

  /** Drag & drop: move to `targetFolderId` and optionally insert before a note. */
  moveNote: (
    noteId: string,
    targetFolderId: string | null,
    targetNoteId?: string | null,
  ) => Promise<void>;
  moveFolder: (
    folderId: string,
    parentId: string | null,
    beforeFolderId?: string | null,
  ) => Promise<void>;

  archiveEmptyDraft: () => void;
  openUpgradeModal: (reason?: UpgradeReason) => void;
  closeUpgradeModal: () => void;

  openAuthModal: (mode?: AuthModalMode) => void;
  closeAuthModal: () => void;
  setAuthModalMode: (mode: AuthModalMode) => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  confirmEmailVerification: (quiet?: boolean) => Promise<void>;
  signOut: () => Promise<void>;
  startVaultSetup: (passphrase: string, confirm: string) => Promise<void>;
  confirmVaultRecovery: () => Promise<void>;
  unlockVault: (passphrase: string) => Promise<void>;
  unlockVaultWithRecovery: (recoveryKey: string) => Promise<void>;
  changeVaultPassphrase: (
    currentPassphrase: string,
    nextPassphrase: string,
    confirm: string,
  ) => Promise<boolean>;
  shareSelectedNote: () => Promise<string | null>;
  loadSharedNote: (
    shareId: string,
    key: Uint8Array,
  ) => Promise<{ content: string; marks: TextMark[] } | null>;
  createNoteFromShared: (content: string, marks: TextMark[]) => boolean;
  keepInactiveAccount: () => Promise<void>;
  deleteExpiredAccount: () => Promise<void>;
  dismissInactivityWarning: () => void;
  keepGuestNotesLocal: () => void;
  uploadFittingGuestNotes: () => Promise<void>;
  submitSuggestion: (topic: string, body: string) => Promise<boolean>;
  listSuggestions: () => Promise<Suggestion[]>;
  moveSuggestionsToTrash: (ids: string[]) => Promise<void>;
  restoreSuggestions: (ids: string[]) => Promise<void>;
  deleteSuggestionsForever: (ids: string[]) => Promise<void>;
  listInactiveAccounts: () => Promise<InactiveAccount[]>;
  deleteInactiveAccount: (uid: string) => Promise<void>;
}

/* -------------------------------------------------------------------------- */
/*                         Backend / session plumbing                         */
/* -------------------------------------------------------------------------- */

let backend: NotesBackend = createFirebaseBackend();
let activeRepository: NotesRepository | null = null;
let hydrationPromise: Promise<void> | null = null;
let authUnsubscribe: (() => void) | null = null;
let cloudUnsubscribe: (() => void) | null = null;
let sessionEpoch = 0;
let hasSession = false;
let activeUserId: string | null = null;
let activeEmailVerified: boolean | null = null;
let currentLoadPromise: Promise<void> | null = null;
const pendingNoteSaves = new Map<string, number>();
const seenRemoteFolderIds = new Set<string>();
let connectivityBound = false;
/**
 * A folder reorder is optimistic. An older realtime snapshot can finish
 * decrypting after that update and would otherwise put the folders back.
 * Keep the local folder list until the remote snapshot matches it.
 */
let holdLocalFoldersUntilRemoteMatch = false;

function folderLibrarySignature(folders: readonly Folder[]): string {
  return folders
    .map((folder) =>
      [
        folder.id,
        folder.parentId ?? "",
        String(folder.depth),
        folder.position === undefined ? "" : String(folder.position),
        folder.deletedAt ?? "",
        folder.name,
      ].join("\u0001"),
    )
    .sort()
    .join("\u0002");
}

interface PendingEdit {
  repo: NotesRepository;
  baseline: Note;
  content: string;
  marks: TextMark[];
  userId: string | null;
  journaled: JournaledEdit | null;
}

function journalEdit(noteId: string, edit: PendingEdit, updatedAt: string): void {
  if (!edit.userId || !backend.pendingEdits) return;
  edit.journaled = {
    noteId,
    content: edit.content,
    marks: edit.marks,
    updatedAt,
    baseContent: edit.baseline.content,
  };
  backend.pendingEdits.put(edit.userId, edit.journaled);
}

function forgetEdit(edit: PendingEdit): void {
  if (edit.userId && edit.journaled) {
    backend.pendingEdits?.remove(edit.userId, edit.journaled);
  }
}

const pendingEdits = new NoteSaveScheduler<PendingEdit>();
const SIGN_OUT_FLUSH_TIMEOUT_MS = 2000;

function createRetentionTracker(target: NotesBackend): RetentionTracker | null {
  if (!target.analytics) return null;
  return new RetentionTracker(target.analytics, () =>
    typeof window === "undefined" ? null : window.localStorage,
  );
}

let retention = createRetentionTracker(backend);

/**
 * Injects the backend used by the store.
 *
 * Production uses `createFirebaseBackend()`; tests pass a deterministic fake
 * (no real Firebase calls). It also tears down any active auth subscription.
 */
export function configureNotesBackend(nextBackend: NotesBackend): void {
  authUnsubscribe?.();
  authUnsubscribe = null;
  hydrationPromise = null;
  sessionEpoch += 1;
  hasSession = false;
  activeUserId = null;
  activeEmailVerified = null;
  currentLoadPromise = null;
  activeRepository = null;
  stopCloudSync();
  pendingEdits.clear();
  pendingNoteSaves.clear();
  seenRemoteFolderIds.clear();
  holdLocalFoldersUntilRemoteMatch = false;
  backend = nextBackend;
  backend.vault?.lock();
  retention = createRetentionTracker(nextBackend);
}

function stopCloudSync(): void {
  cloudUnsubscribe?.();
  cloudUnsubscribe = null;
  seenRemoteFolderIds.clear();
  holdLocalFoldersUntilRemoteMatch = false;
}

function isBrowserOnline(): boolean {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine !== false;
}

function currentSyncStatus(authStatus: AuthStatus): SyncStatus {
  if (authStatus !== "authenticated") return "guest";
  return isBrowserOnline() ? "synced" : "offline";
}

function bindConnectivity(): void {
  if (connectivityBound) return;
  if (
    typeof window === "undefined" ||
    typeof window.addEventListener !== "function"
  ) {
    return;
  }
  connectivityBound = true;
  const refresh = () => {
    const state = useNotesStore.getState();
    useNotesStore.setState({ syncStatus: currentSyncStatus(state.authStatus) });
  };
  window.addEventListener("online", refresh);
  window.addEventListener("offline", refresh);
  const flush = () => {
    void pendingEdits.flushAll();
  };
  window.addEventListener("pagehide", flush);
  if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") flush();
    });
  }
}

function beginNoteSave(noteId: string): void {
  pendingNoteSaves.set(noteId, (pendingNoteSaves.get(noteId) ?? 0) + 1);
}

function endNoteSave(noteId: string): void {
  const next = (pendingNoteSaves.get(noteId) ?? 1) - 1;
  if (next <= 0) pendingNoteSaves.delete(noteId);
  else pendingNoteSaves.set(noteId, next);
}

function mergeRemoteLibrary(
  localFolders: Folder[],
  localNotes: Note[],
  localTrashedFolders: Folder[],
  localTrashedNotes: Note[],
  snapshot: CloudLibrarySnapshot,
): { folders: Folder[]; notes: Note[] } {
  const localNoteById = new Map(
    [...localNotes, ...localTrashedNotes].map((note) => [note.id, note]),
  );

  for (const folder of snapshot.folders) seenRemoteFolderIds.add(folder.id);

  const folders = snapshot.folders.map((folder) => ({ ...folder }));
  for (const folder of [...localFolders, ...localTrashedFolders]) {
    if (
      !seenRemoteFolderIds.has(folder.id) &&
      !folders.some((item) => item.id === folder.id)
    ) {
      folders.push(folder);
    }
  }

  const notes = snapshot.notes.map((remote) => {
    const local = localNoteById.get(remote.id);
    if (!local) return remote;
    if (pendingNoteSaves.has(local.id)) return local;
    if (local.updatedAt > remote.updatedAt) return local;
    return remote;
  });
  for (const note of [...localNotes, ...localTrashedNotes]) {
    if (
      pendingNoteSaves.has(note.id) &&
      !notes.some((item) => item.id === note.id)
    ) {
      notes.push(note);
    }
  }

  return { folders, notes };
}

function mergeLimitMessage(
  blockedBy: readonly string[],
): "toastGuestLimitFolders" | "toastGuestLimitNotes" | "toastGuestLimitTrash" {
  if (blockedBy.includes("folders")) return "toastGuestLimitFolders";
  if (blockedBy.includes("trash")) return "toastGuestLimitTrash";
  return "toastGuestLimitNotes";
}

function requireRepository(): NotesRepository {
  if (!activeRepository) {
    throw new Error("The notes repository is not initialized yet.");
  }
  return activeRepository;
}

function isGuestSession(state: Pick<NotesState, "authStatus">): boolean {
  return state.authStatus !== "authenticated";
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message.trim().length > 0
    ? error.message
    : fallback;
}

function isSmallViewport(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(max-width: 767px)").matches
  );
}

function readSidebarPreference(): boolean {
  try {
    const stored = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (stored === "true") return true;
    if (stored === "false") return false;
  } catch {
    // Storage unavailable: fall back to viewport heuristic.
  }
  return typeof window !== "undefined" ? window.innerWidth >= 768 : true;
}

function persistSidebarPreference(open: boolean): void {
  try {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(open));
  } catch {
    // Ignore storage errors for a UI preference.
  }
}

function isEditorTextSize(value: unknown): value is EditorTextSize {
  return (
    typeof value === "string" &&
    (EDITOR_TEXT_SIZES as readonly string[]).includes(value)
  );
}

function readEditorTextSizePreference(): EditorTextSize {
  try {
    const stored = window.localStorage.getItem(EDITOR_TEXT_SIZE_STORAGE_KEY);
    if (isEditorTextSize(stored)) return stored;
  } catch {
    // Storage unavailable: fall back to the default size.
  }
  return "md";
}

function persistEditorTextSizePreference(size: EditorTextSize): void {
  try {
    window.localStorage.setItem(EDITOR_TEXT_SIZE_STORAGE_KEY, size);
  } catch {
    // Ignore storage errors for a UI preference.
  }
}

function readRememberLastNotePreference(): boolean {
  try {
    return window.localStorage.getItem(REMEMBER_LAST_NOTE_STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

function readPrivacyNoticeSeen(): boolean {
  try {
    return window.localStorage.getItem(PRIVACY_NOTICE_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function persistPrivacyNoticeSeen(): void {
  try {
    window.localStorage.setItem(PRIVACY_NOTICE_STORAGE_KEY, "true");
  } catch {
    // Ignore storage errors for a UI preference.
  }
}

function persistRememberLastNotePreference(remember: boolean): void {
  try {
    window.localStorage.setItem(
      REMEMBER_LAST_NOTE_STORAGE_KEY,
      String(remember),
    );
  } catch {
    // Ignore storage errors for a UI preference.
  }
}

function readLastNoteId(): string | null {
  try {
    const stored = window.localStorage.getItem(LAST_NOTE_STORAGE_KEY);
    return stored && stored.length > 0 ? stored : null;
  } catch {
    return null;
  }
}

function persistLastNoteId(noteId: string | null): void {
  try {
    if (noteId) window.localStorage.setItem(LAST_NOTE_STORAGE_KEY, noteId);
    else window.localStorage.removeItem(LAST_NOTE_STORAGE_KEY);
  } catch {
    // Ignore storage errors for a UI preference.
  }
}

function rememberedSelection(notes: readonly Note[]): {
  selectedNoteId: string | null;
  selectedFolderId: string | null;
  expandedFolderIds?: Record<string, boolean>;
} {
  if (!readRememberLastNotePreference()) {
    return { selectedNoteId: null, selectedFolderId: null };
  }
  const lastNoteId = readLastNoteId();
  const note = lastNoteId
    ? notes.find((item) => item.id === lastNoteId && !item.deletedAt)
    : undefined;
  if (!note) return { selectedNoteId: null, selectedFolderId: null };
  return {
    selectedNoteId: note.id,
    selectedFolderId: note.folderId,
  };
}

function applyThemeToDocument(theme: Theme): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
}

function uiText(
  locale: Locale,
  key: MessageKey,
  vars?: Record<string, string | number>,
): string {
  return t(locale, key, vars);
}

function ruleFailureToUi(
  code: RuleErrorCode,
  locale: Locale,
): { upgradeReason?: UpgradeReason; toastMessage?: string } {
  retention?.limitReached(code, useNotesStore.getState().user);
  if (code === "GUEST_FOLDER_LIMIT") return { upgradeReason: "folders" };
  if (code === "GUEST_NOTE_LIMIT") return { upgradeReason: "notes" };
  if (code === "GUEST_TRASH_LIMIT") return { upgradeReason: "trash" };
  if (code === "ACCOUNT_FOLDER_LIMIT") return { upgradeReason: "folders" };
  if (code === "ACCOUNT_TRASH_LIMIT") return { upgradeReason: "trash" };
  if (code === "ACCOUNT_NOTE_LIMIT") return { upgradeReason: "notes" };
  if (code === "EMPTY_FOLDER_NAME") {
    return { toastMessage: uiText(locale, "errorEmptyFolderName") };
  }
  if (code === "FOLDER_NAME_TOO_LONG") {
    return {
      toastMessage: uiText(locale, "errorFolderNameTooLong", {
        max: NOTE_LIMITS.MAX_FOLDER_NAME_LENGTH,
      }),
    };
  }
  if (code === "FOLDER_NOT_FOUND") {
    return { toastMessage: uiText(locale, "errorFolderNotFound") };
  }
  if (code === "NOTE_NOT_FOUND") {
    return { toastMessage: uiText(locale, "errorNoteNotFound") };
  }
  if (code === "FOLDER_DEPTH_LIMIT") {
    return {
      toastMessage: uiText(locale, "errorFolderDepth", {
        max: NOTE_LIMITS.MAX_FOLDER_DEPTH,
      }),
    };
  }
  if (code === "FOLDER_MOVE_CYCLE") {
    return { toastMessage: uiText(locale, "errorFolderMoveCycle") };
  }
  if (code === "NOTE_CONTENT_TOO_LONG") {
    return {
      toastMessage: uiText(locale, "errorNoteContentTooLong", {
        max: NOTE_LIMITS.MAX_NOTE_CONTENT_LENGTH,
      }),
    };
  }
  return { toastMessage: uiText(locale, "errorInvalidSave") };
}

function expandAncestors(
  expanded: Record<string, boolean>,
  folderId: string | null,
  folders: readonly Folder[],
): Record<string, boolean> {
  if (!folderId) return expanded;
  const path = getFolderPath(folderId, folders);
  if (path.every((folder) => expanded[folder.id])) return expanded;
  const next = { ...expanded };
  for (const folder of path) next[folder.id] = true;
  return next;
}

function loadedState(
  folders: Folder[],
  notes: Note[],
  auth: { user: AuthUser | null; authStatus: AuthStatus },
  initial: boolean,
): Partial<NotesState> {
  const liveFolders = folders.filter((folder) => !folder.deletedAt);
  const liveNotes = activeNotes(notes);
  const expandedFolderIds: Record<string, boolean> = {};
  for (const folder of liveFolders) expandedFolderIds[folder.id] = true;
  const remembered = rememberedSelection(liveNotes);
  if (remembered.selectedFolderId) {
    for (const folder of getFolderPath(remembered.selectedFolderId, liveFolders)) {
      expandedFolderIds[folder.id] = true;
    }
  }

  const next: Partial<NotesState> = {
    folders: liveFolders,
    notes: liveNotes,
    trashedNotes: trashedNotes(notes),
    trashedFolders: trashedFolders(folders),
    selectedNoteId: remembered.selectedNoteId,
    selectedFolderId: remembered.selectedFolderId,
    draft: null,
    expandedFolderIds,
    renamingFolderId: null,
    upgradeModal: null,
    user: auth.user,
    authStatus: auth.authStatus,
    isAdmin: false,
    adminReady: auth.authStatus !== "authenticated",
    vaultMode: null,
    vaultBusy: false,
    vaultError: null,
    vaultRecoveryKey: null,
    syncStatus: currentSyncStatus(auth.authStatus),
    authModalOpen: false,
    authError: null,
    authNotice: null,
    authBusy: false,
    hydrated: true,
    guestNotesPending: false,
    guestMergePromptOpen: false,
    privacyNoticeOpen:
      (auth.authStatus === "guest" || auth.authStatus === "authenticated") &&
      !readPrivacyNoticeSeen(),
  };

  if (initial) {
    next.theme =
      typeof document !== "undefined" &&
      document.documentElement.dataset.theme === "dark"
        ? "dark"
        : "light";
    next.sidebarOpen = readSidebarPreference();
    next.editorTextSize = readEditorTextSizePreference();
    next.rememberLastNote = readRememberLastNotePreference();
    next.language = readLanguagePreference();
    next.dictationLanguage = readDictationLanguagePreference();
    applyLanguageToDocument(next.language);
  }

  return next;
}

export const useNotesStore = create<NotesState>()((set, get) => {
  async function loadGuestSession(epoch: number): Promise<void> {
    stopCloudSync();
    backend.vault?.lock();
    retention?.guestSession();
    const guestRepo = backend.getGuestRepository();
    activeRepository = guestRepo;
    const initial = get().authStatus === "initializing";
    // Keep any auth error surfaced by the backend (e.g. a failed Google
    // redirect) visible even if this guest load resolves right after it.
    const authDialog = {
      authModalOpen: get().authModalOpen,
      authError: get().authError,
      authNotice: get().authNotice,
    };

    try {
      await guestRepo.purgeExpiredTrash();
      const [folders, trashedFolderList, notes, trash] = await Promise.all([
        guestRepo.getFolders(),
        guestRepo.getTrashedFolders(),
        guestRepo.getNotes(),
        guestRepo.getTrashedNotes(),
      ]);
      if (epoch !== sessionEpoch) return;
      set({
        ...loadedState(
          [...folders, ...trashedFolderList],
          [...notes, ...trash],
          { user: null, authStatus: "guest" },
          initial,
        ),
        ...authDialog,
      });
    } catch (error) {
      if (epoch !== sessionEpoch) return;
      console.error("Could not load local notes.", error);
      toast.error(t(readLanguagePreference(), "toastLoadLocal"));
      set({
        ...loadedState(
          [],
          [],
          { user: null, authStatus: "guest" },
          initial,
        ),
        ...authDialog,
      });
    }
  }

  async function loadUnverifiedSession(
    authUser: AuthUser,
    epoch: number,
    signedInNow: boolean,
  ): Promise<void> {
    stopCloudSync();
    backend.vault?.lock();
    const guestRepo = backend.getGuestRepository();
    activeRepository = guestRepo;
    const initial = get().authStatus === "initializing";

    try {
      await guestRepo.purgeExpiredTrash();
      const [folders, trashedFolderList, notes, trash] = await Promise.all([
        guestRepo.getFolders(),
        guestRepo.getTrashedFolders(),
        guestRepo.getNotes(),
        guestRepo.getTrashedNotes(),
      ]);
      if (epoch !== sessionEpoch) return;
      set({
        ...loadedState(
          [...folders, ...trashedFolderList],
          [...notes, ...trash],
          { user: authUser, authStatus: "unverified" },
          initial,
        ),
      });
    } catch (error) {
      if (epoch !== sessionEpoch) return;
      console.error("Could not load local notes.", error);
      set({
        ...loadedState(
          [],
          [],
          { user: authUser, authStatus: "unverified" },
          initial,
        ),
      });
    }

    if (epoch !== sessionEpoch) return;
    retention?.accountSession(authUser, { hadCloudData: false, signedInNow });
  }

  async function applyAuthState(authUser: AuthUser | null): Promise<void> {
    const signedInNow =
      get().authStatus === "guest" ||
      get().authStatus === "unverified" ||
      get().authStatus === "locked";
    void pendingEdits.flushAll();
    const epoch = ++sessionEpoch;
    if (get().hydrated) set({ hydrated: false });

    if (!authUser) {
      await loadGuestSession(epoch);
      return;
    }

    if (!authUser.emailVerified) {
      await loadUnverifiedSession(authUser, epoch, signedInNow);
      return;
    }

    stopCloudSync();

    if (backend.vault) {
      try {
        const prepared = await backend.vault.prepare(authUser.uid);
        if (epoch !== sessionEpoch) return;
        if (prepared.status !== "open") {
          const initial = get().authStatus === "initializing";
          set({
            ...loadedState(
              [],
              [],
              { user: authUser, authStatus: "locked" },
              initial,
            ),
            vaultMode: prepared.status,
          });
          return;
        }
      } catch (error) {
        if (epoch !== sessionEpoch) return;
        console.error("Could not prepare the note vault.", error);
        toast.error(t(readLanguagePreference(), "toastVaultPrepare"));
        set({
          ...loadedState(
            [],
            [],
            { user: authUser, authStatus: "locked" },
            get().authStatus === "initializing",
          ),
          vaultMode: "unlock",
          vaultError: t(readLanguagePreference(), "toastVaultPrepare"),
        });
        return;
      }
    }

    const cloudRepo = backend.createCloudRepository(authUser.uid);
    activeRepository = cloudRepo;

    const cachedLibrary = await readCachedLibrary(cloudRepo);
    if (epoch !== sessionEpoch) return;
    if (cachedLibrary && libraryHasData(cachedLibrary)) {
      await paintAccountLibrary({
        authUser,
        epoch,
        cloudRepo,
        library: cachedLibrary,
        signedInNow,
        migrateGuest: false,
      });
      if (epoch !== sessionEpoch) return;
      void refreshAccountSession({
        authUser,
        epoch,
        cloudRepo,
        signedInNow,
        paintedFromCache: true,
      });
      return;
    }

    await refreshAccountSession({
      authUser,
      epoch,
      cloudRepo,
      signedInNow,
      paintedFromCache: false,
    });
  }

  function libraryHasData(library: GuestSnapshot): boolean {
    return library.folders.length > 0 || library.notes.length > 0;
  }

  async function readCachedLibrary(
    cloudRepo: CloudNotesRepository,
  ): Promise<GuestSnapshot | null> {
    if (!cloudRepo.loadLibraryFromCache) return null;
    try {
      return await cloudRepo.loadLibraryFromCache();
    } catch (error) {
      console.error("Could not read the cached account notes.", error);
      return null;
    }
  }

  async function readServerLibrary(cloudRepo: CloudNotesRepository): Promise<{
    folders: Folder[];
    notes: Note[];
  }> {
    if (cloudRepo.loadLibrary) {
      return cloudRepo.loadLibrary();
    }
    await cloudRepo.purgeExpiredTrash();
    const [folders, trashedFolderList, notes, trash] = await Promise.all([
      cloudRepo.getFolders(),
      cloudRepo.getTrashedFolders(),
      cloudRepo.getNotes(),
      cloudRepo.getTrashedNotes(),
    ]);
    return {
      folders: [...folders, ...trashedFolderList],
      notes: [...notes, ...trash],
    };
  }

  async function paintAccountLibrary(options: {
    authUser: AuthUser;
    epoch: number;
    cloudRepo: CloudNotesRepository;
    library: GuestSnapshot;
    signedInNow: boolean;
    migrateGuest: boolean;
  }): Promise<void> {
    const { authUser, epoch, cloudRepo, signedInNow, migrateGuest } = options;
    let folders = options.library.folders;
    let notes = options.library.notes;
    const guestRepo = backend.getGuestRepository();
    let guestSnapshot: GuestSnapshot | null = null;
    try {
      guestSnapshot = await guestRepo.dump();
    } catch {
      guestSnapshot = null;
    }
    if (epoch !== sessionEpoch) return;

    const hasGuestData =
      guestSnapshot !== null &&
      (guestSnapshot.folders.length > 0 || guestSnapshot.notes.length > 0);
    const cloudEmpty = !libraryHasData({ folders, notes });

    if (migrateGuest && hasGuestData && guestSnapshot && cloudEmpty) {
      let migrated = false;
      try {
        await cloudRepo.importGuestSnapshot(guestSnapshot);
        migrated = true;
      } catch (error) {
        console.error("Could not migrate the local notes.", error);
        if (epoch === sessionEpoch) {
          toast.error(t(readLanguagePreference(), "toastMigrateFail"));
        }
      }

      if (migrated) {
        if (epoch !== sessionEpoch) return;
        try {
          await guestRepo.clear();
        } catch (error) {
          console.error("Could not clear local storage.", error);
        }
        folders = guestSnapshot.folders.map((folder) => ({ ...folder }));
        notes = guestSnapshot.notes.map((note) => ({ ...note }));
        guestSnapshot = { folders: [], notes: [] };
        if (epoch === sessionEpoch) {
          toast.success(t(readLanguagePreference(), "toastMigrated"));
        }
      }
    }

    if (epoch !== sessionEpoch) return;
    const guestStillLocal =
      guestSnapshot !== null &&
      (guestSnapshot.folders.length > 0 || guestSnapshot.notes.length > 0) &&
      libraryHasData({ folders, notes });
    set({
      ...loadedState(
        folders,
        notes,
        { user: authUser, authStatus: "authenticated" },
        get().authStatus === "initializing",
      ),
      guestNotesPending: guestStillLocal,
      guestMergePromptOpen: guestStillLocal,
    });
    retention?.accountSession(authUser, {
      hadCloudData: libraryHasData({ folders, notes }),
      signedInNow,
    });
    startCloudSync(cloudRepo, epoch);
    replayPendingEdits(authUser.uid);
    void resolveAdmin(authUser.uid, epoch);
  }

  async function refreshAccountSession(options: {
    authUser: AuthUser;
    epoch: number;
    cloudRepo: CloudNotesRepository;
    signedInNow: boolean;
    paintedFromCache: boolean;
  }): Promise<void> {
    const { authUser, epoch, cloudRepo, signedInNow, paintedFromCache } =
      options;
    if (paintedFromCache) {
      await enforceAccountActivity(authUser, epoch);
      if (epoch !== sessionEpoch) return;
      if (get().authStatus !== "authenticated") return;
    }

    let library: GuestSnapshot;
    try {
      library = await readServerLibrary(cloudRepo);
    } catch (error) {
      if (epoch !== sessionEpoch) return;
      if (paintedFromCache) {
        console.error("Could not refresh the account notes.", error);
        return;
      }
      console.error("Could not load the account notes.", error);
      toast.error(t(readLanguagePreference(), "toastLoadCloud"));
      set({
        ...loadedState(
          [],
          [],
          { user: authUser, authStatus: "authenticated" },
          get().authStatus === "initializing",
        ),
        trashedNotes: [],
        trashedFolders: [],
      });
      void resolveAdmin(authUser.uid, epoch);
      void enforceAccountActivity(authUser, epoch);
      return;
    }
    if (epoch !== sessionEpoch) return;

    if (paintedFromCache) {
      const guestRepo = backend.getGuestRepository();
      let guestSnapshot: GuestSnapshot | null = null;
      try {
        guestSnapshot = await guestRepo.dump();
      } catch {
        guestSnapshot = null;
      }
      if (epoch !== sessionEpoch) return;
      const guestStillLocal =
        guestSnapshot !== null &&
        libraryHasData(guestSnapshot) &&
        libraryHasData(library);
      if (guestStillLocal) {
        set({
          guestNotesPending: true,
          guestMergePromptOpen: true,
        });
      }
      return;
    }

    await paintAccountLibrary({
      authUser,
      epoch,
      cloudRepo,
      library,
      signedInNow,
      migrateGuest: true,
    });
    if (epoch !== sessionEpoch) return;
    void enforceAccountActivity(authUser, epoch);
  }

  async function resolveAdmin(uid: string, epoch: number): Promise<void> {
    let isAdmin = false;
    if (backend.adminAccounts) {
      try {
        isAdmin = await backend.adminAccounts.isAdmin(uid);
      } catch {
        isAdmin = false;
      }
    }
    if (epoch !== sessionEpoch) return;
    if (get().authStatus !== "authenticated") return;
    set({ isAdmin, adminReady: true });
  }

  async function enforceAccountActivity(
    authUser: AuthUser,
    epoch: number,
  ): Promise<void> {
    if (!backend.accountActivity) return;
    try {
      const status = await backend.accountActivity.inspectAndRecord(
        authUser.uid,
        undefined,
        authUser.email,
      );
      if (epoch !== sessionEpoch) return;
      if (status === "approaching" || status === "expired") {
        set({ inactivityStatus: status });
      } else {
        set({ inactivityStatus: null });
      }
    } catch (error) {
      console.error("Could not check account activity.", error);
    }
  }

  function replayPendingEdits(userId: string): void {
    const journal = backend.pendingEdits;
    if (!journal) return;
    for (const edit of journal.list(userId)) {
      journal.remove(userId, edit);
      const saved = get().notes.find((note) => note.id === edit.noteId);
      if (!saved || !shouldReplayEdit(edit, saved)) continue;
      if (
        saved.content === edit.content &&
        JSON.stringify(saved.marks) === JSON.stringify(edit.marks)
      ) {
        continue;
      }
      get().updateNoteContent(edit.noteId, edit.content, edit.marks);
    }
    void pendingEdits.flushAll();
  }

  function startCloudSync(cloudRepo: CloudNotesRepository, epoch: number): void {
    if (!cloudRepo.subscribeLibrary) return;
    cloudUnsubscribe = cloudRepo.subscribeLibrary(
      (snapshot) => {
        if (epoch !== sessionEpoch) return;
        if (get().authStatus !== "authenticated") return;
        const state = get();
        const localFolders = [...state.folders, ...state.trashedFolders];
        if (
          holdLocalFoldersUntilRemoteMatch &&
          folderLibrarySignature(localFolders) !==
            folderLibrarySignature(snapshot.folders)
        ) {
          const mergedNotes = mergeRemoteLibrary(
            state.folders,
            state.notes,
            state.trashedFolders,
            state.trashedNotes,
            snapshot,
          ).notes;
          const liveNotes = activeNotes(mergedNotes);
          set({
            notes: liveNotes,
            trashedNotes: trashedNotes(mergedNotes),
            syncStatus: currentSyncStatus("authenticated"),
          });
          return;
        }
        holdLocalFoldersUntilRemoteMatch = false;
        const merged = mergeRemoteLibrary(
          state.folders,
          state.notes,
          state.trashedFolders,
          state.trashedNotes,
          snapshot,
        );
        const liveFolders = merged.folders.filter((folder) => !folder.deletedAt);
        const liveNotes = activeNotes(merged.notes);
        const selectedNoteId =
          state.selectedNoteId &&
          liveNotes.some((note) => note.id === state.selectedNoteId)
            ? state.selectedNoteId
            : null;
        const selectedFolderId =
          state.selectedFolderId &&
          liveFolders.some((folder) => folder.id === state.selectedFolderId)
            ? state.selectedFolderId
            : selectedNoteId
              ? (liveNotes.find((note) => note.id === selectedNoteId)?.folderId ??
                null)
              : null;
        set({
          folders: liveFolders,
          notes: liveNotes,
          trashedNotes: trashedNotes(merged.notes),
          trashedFolders: trashedFolders(merged.folders),
          selectedNoteId,
          selectedFolderId,
          syncStatus: currentSyncStatus("authenticated"),
        });
      },
      (error) => {
        console.error("Could not sync the account in real time.", error);
      },
    );
  }

  function handleAuthCallback(authUser: AuthUser | null): Promise<void> {
    const nextUid = authUser?.uid ?? null;
    const nextVerified = authUser ? authUser.emailVerified : null;
    // Ignore duplicate callbacks (e.g. token refreshes for the same user).
    // A verified email on the same uid must reload the cloud library.
    if (
      hasSession &&
      nextUid === activeUserId &&
      nextVerified === activeEmailVerified
    ) {
      return currentLoadPromise ?? Promise.resolve();
    }
    hasSession = true;
    activeUserId = nextUid;
    activeEmailVerified = nextVerified;
    const load = applyAuthState(authUser);
    currentLoadPromise = load;
    return load;
  }

  return {
    hydrated: false,
    folders: [],
    notes: [],
    trashedNotes: [],
    trashedFolders: [],
    selectedNoteId: null,
    selectedFolderId: null,
    draft: null,
    expandedFolderIds: {},
    sidebarOpen: true,
    theme: "light",
    language: "en",
    dictationLanguage: "browser",
    editorTextSize: "md",
    rememberLastNote: true,
    upgradeModal: null,
    renamingFolderId: null,
    user: null,
    authStatus: "initializing",
    syncStatus: "guest",
    authModalOpen: false,
    authModalMode: "signup",
    authError: null,
    authNotice: null,
    authBusy: false,
    guestNotesPending: false,
    guestMergePromptOpen: false,
    isAdmin: false,
    adminReady: true,
    vaultMode: null,
    vaultBusy: false,
    vaultError: null,
    vaultRecoveryKey: null,
    privacyNoticeOpen: false,
    inactivityStatus: null,

    /* ------------------------------ lifecycle ------------------------------ */

    hydrate: () => {
      if (get().hydrated) return Promise.resolve();
      if (hydrationPromise) return hydrationPromise;

      hydrationPromise = new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (!settled) {
            settled = true;
            resolve();
          }
        };

        hasSession = false;
        activeUserId = null;
        activeEmailVerified = null;
        currentLoadPromise = null;
        authUnsubscribe?.();
        bindConnectivity();
        retention?.start();
        try {
          authUnsubscribe = backend.auth.subscribe(
            (authUser) => {
              const load = handleAuthCallback(authUser);
              void load.finally(finish);
            },
            (message) => {
              set({
                authError: message,
                authNotice: null,
                authModalOpen: true,
                authBusy: false,
              });
              toast.error(message);
            },
          );
        } catch (error) {
          console.error("Could not start Firebase Auth.", error);
          toast.error(t(readLanguagePreference(), "toastFirebaseGuest"));
          void loadGuestSession(++sessionEpoch).finally(finish);
        }
      }).finally(() => {
        hydrationPromise = null;
      });

      return hydrationPromise;
    },

    toggleSidebar: () => {
      const next = !get().sidebarOpen;
      persistSidebarPreference(next);
      set({ sidebarOpen: next });
    },

    setTheme: (theme) => {
      applyThemeToDocument(theme);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, theme);
      } catch {
        // Preference persistence is best-effort.
      }
      set({ theme });
    },

    toggleTheme: () => {
      get().setTheme(get().theme === "dark" ? "light" : "dark");
    },

    setLanguage: (language) => {
      const next = language === "es" ? "es" : "en";
      persistLanguagePreference(next);
      applyLanguageToDocument(next);
      applyDocumentTitle(
        next,
        typeof window === "undefined" ? "/" : window.location.pathname,
      );
      set({ language: next });
    },

    setDictationLanguage: (language) => {
      const next: DictationLanguagePreference =
        language === "en" || language === "es" ? language : "browser";
      persistDictationLanguagePreference(next);
      set({ dictationLanguage: next });
    },

    setEditorTextSize: (size) => {
      const next: EditorTextSize = isEditorTextSize(size) ? size : "md";
      persistEditorTextSizePreference(next);
      set({ editorTextSize: next });
    },

    setRenamingFolderId: (folderId) => {
      set({ renamingFolderId: folderId });
    },

    /* ------------------------------ navigation ----------------------------- */

    toggleFolderExpanded: (folderId, expanded) => {
      set((state) => ({
        expandedFolderIds: {
          ...state.expandedFolderIds,
          [folderId]: expanded ?? !state.expandedFolderIds[folderId],
        },
      }));
    },

    archiveEmptyDraft: () => {
      const { draft } = get();
      if (draft && !hasSubstantiveNoteText(draft.content)) {
        set({ draft: null });
      }
    },

    selectFolder: (folderId) => {
      const state = get();
      if (folderId !== null && !state.folders.some((f) => f.id === folderId)) {
        return;
      }
      void pendingEdits.flushAll();
      // Blank draft is discarded before navigating anywhere else.
      const draft =
        state.draft && hasSubstantiveNoteText(state.draft.content)
          ? state.draft
          : null;
      set({
        draft,
        selectedFolderId: folderId,
        selectedNoteId: null,
        renamingFolderId: null,
        expandedFolderIds:
          folderId !== null
            ? expandAncestors(state.expandedFolderIds, folderId, state.folders)
            : state.expandedFolderIds,
        sidebarOpen: isSmallViewport() ? false : state.sidebarOpen,
      });
    },

    selectNote: (noteId) => {
      const state = get();
      const note = state.notes.find((item) => item.id === noteId);
      if (!note) return;
      void pendingEdits.flushAll();

      const draft =
        state.draft && hasSubstantiveNoteText(state.draft.content)
          ? state.draft
          : null;

      persistLastNoteId(note.id);
      set({
        draft,
        selectedNoteId: note.id,
        selectedFolderId: note.folderId,
        renamingFolderId: null,
        expandedFolderIds: expandAncestors(
          state.expandedFolderIds,
          note.folderId,
          state.folders,
        ),
        sidebarOpen: isSmallViewport() ? false : state.sidebarOpen,
      });
    },

    goHome: () => {
      const state = get();
      void pendingEdits.flushAll();
      set({
        draft: null,
        selectedNoteId: null,
        selectedFolderId: null,
        renamingFolderId: null,
        sidebarOpen: isSmallViewport() ? false : state.sidebarOpen,
      });
    },

    setRememberLastNote: (remember) => {
      persistRememberLastNotePreference(remember);
      const selectedNoteId = get().selectedNoteId;
      if (remember && selectedNoteId) persistLastNoteId(selectedNoteId);
      set({ rememberLastNote: remember });
    },

    dismissPrivacyNotice: () => {
      persistPrivacyNoticeSeen();
      set({ privacyNoticeOpen: false });
    },

    toggleNotePin: async (noteId) => {
      const state = get();
      const existing = state.notes.find((note) => note.id === noteId);
      if (!existing) return;
      const pinned = !isNotePinned(existing);
      const previous = state.notes;
      set({
        notes: state.notes.map((note) =>
          note.id === noteId ? { ...note, pinned } : note,
        ),
      });
      try {
        const saved = await requireRepository().saveNote({ id: noteId, pinned });
        set({
          notes: get().notes.map((note) =>
            note.id === noteId ? { ...note, pinned: isNotePinned(saved) } : note,
          ),
        });
      } catch (error: unknown) {
        set({ notes: previous });
        if (isDomainRuleError(error)) {
          const ui = ruleFailureToUi(error.code, get().language);
          if (ui.toastMessage) toast.error(ui.toastMessage);
          return;
        }
        toast.error(
          uiText(
            get().language,
            state.user ? "toastSaveNoteCloud" : "toastSaveNoteLocal",
          ),
        );
      }
    },

    /* -------------------------------- notes -------------------------------- */

    startNewNote: () => {
      void pendingEdits.flushAll();
      const state = get();

      // Clicking "+" with a blank draft already open just focuses that buffer.
      if (state.draft && !hasSubstantiveNoteText(state.draft.content)) {
        set({
          selectedNoteId: null,
          renamingFolderId: null,
          sidebarOpen: isSmallViewport() ? false : state.sidebarOpen,
        });
        return;
      }

      const targetFolderId =
        state.selectedFolderId &&
        state.folders.some((folder) => folder.id === state.selectedFolderId)
          ? state.selectedFolderId
          : null;

      const rule = validateNewNote({
        folders: state.folders,
        notes: state.notes,
        folderId: targetFolderId,
        isGuest: isGuestSession(state),
      });

      if (!rule.ok) {
        const ui = ruleFailureToUi(rule.code, state.language);
        if (ui.upgradeReason) {
          set({ upgradeModal: { reason: ui.upgradeReason } });
        } else if (ui.toastMessage) {
          toast.error(ui.toastMessage);
        }
        return;
      }

      set({
        draft: { folderId: targetFolderId, content: "", marks: [] },
        selectedNoteId: null,
        selectedFolderId: targetFolderId,
        renamingFolderId: null,
        expandedFolderIds:
          targetFolderId !== null
            ? expandAncestors(
                state.expandedFolderIds,
                targetFolderId,
                state.folders,
              )
            : state.expandedFolderIds,
        sidebarOpen: isSmallViewport() ? false : state.sidebarOpen,
      });
    },

    updateDraftContent: (content, marks) => {
      const state = get();
      const draft = state.draft;
      if (!draft) return;

      const limited = limitNoteContent(content, draft.content);
      const nextMarks: TextMark[] =
        marks !== undefined
          ? normalizeMarks(marks, limited.length)
          : reconcileMarksAfterTextChange(draft.marks, draft.content, limited);
      const nextDraft: EphemeralDraft = {
        ...draft,
        content: limited,
        marks: nextMarks,
      };
      content = limited;

      // Keep the buffer in memory while there is no real text yet.
      if (!hasSubstantiveNoteText(content)) {
        set({ draft: nextDraft });
        return;
      }

      const isGuest = isGuestSession(state);

      // First real text: validate again, then materialize the note optimistically.
      const rule = validateNewNote({
        folders: state.folders,
        notes: state.notes,
        folderId: draft.folderId,
        isGuest,
      });

      if (!rule.ok) {
        const ui = ruleFailureToUi(rule.code, state.language);
        set({ draft: nextDraft });
        if (ui.upgradeReason) {
          set({ upgradeModal: { reason: ui.upgradeReason } });
        } else if (ui.toastMessage) {
          toast.error(ui.toastMessage);
        }
        return;
      }

      const timestamp = new Date().toISOString();
      const note: Note = {
        id: createClientId(),
        folderId: draft.folderId,
        content,
        marks: nextMarks,
        pinned: false,
        position: nextNotePosition(state.notes, draft.folderId),
        createdAt: timestamp,
        updatedAt: timestamp,
      };

      persistLastNoteId(note.id);
      set({
        notes: [...state.notes, note],
        draft: null,
        selectedNoteId: note.id,
        selectedFolderId: note.folderId,
        expandedFolderIds:
          note.folderId !== null
            ? expandAncestors(
                state.expandedFolderIds,
                note.folderId,
                state.folders,
              )
            : state.expandedFolderIds,
      });

      const repo = requireRepository();
      beginNoteSave(note.id);
      const isFirstNote = state.notes.length === 0 && state.trashedNotes.length === 0;
      repo.saveNote(note).then(() => {
        retention?.noteWritten(state.user, isFirstNote);
      }).catch((error: unknown) => {
        const waiting = pendingEdits.get(note.id);
        if (waiting) {
          forgetEdit(waiting);
          pendingEdits.discard(note.id);
          endNoteSave(note.id);
        }
        const current = get();
        const currentNote = current.notes.find((item) => item.id === note.id);
        set({
          notes: current.notes.filter((item) => item.id !== note.id),
          selectedNoteId: null,
          selectedFolderId: note.folderId,
          draft: {
            folderId: note.folderId,
            content: currentNote?.content ?? content,
            marks: currentNote?.marks ?? nextMarks,
          },
        });
        if (isDomainRuleError(error)) {
          retention?.limitReached(error.code, state.user);
          if (error.code === "GUEST_NOTE_LIMIT") {
            set({ upgradeModal: { reason: "notes" } });
            return;
          }
          if (error.code === "GUEST_FOLDER_LIMIT") {
            set({ upgradeModal: { reason: "folders" } });
            return;
          }
          if (error.code === "ACCOUNT_NOTE_LIMIT") {
            set({ upgradeModal: { reason: "notes" } });
            return;
          }
          toast.error(error.message);
          return;
        }
        toast.error(
          t(get().language, isGuest ? "toastSaveNoteLocal" : "toastSaveNoteCloud"),
        );
      }).finally(() => {
        endNoteSave(note.id);
      });
    },

    updateNoteContent: (noteId, content, marks) => {
      const state = get();
      const existing = state.notes.find((note) => note.id === noteId);
      if (!existing) return;

      const limited = limitNoteContent(content, existing.content);
      content = limited;

      const nextMarks: TextMark[] =
        marks !== undefined
          ? normalizeMarks(marks, content.length)
          : reconcileMarksAfterTextChange(
              existing.marks,
              existing.content,
              content,
            );
      const timestamp = new Date().toISOString();
      const updated: Note = {
        ...existing,
        content,
        marks: nextMarks,
        updatedAt: timestamp,
      };

      set({
        notes: state.notes.map((note) =>
          note.id === noteId ? updated : note,
        ),
      });

      retention?.noteWritten(state.user, false);

      const repo = requireRepository();
      const waiting = pendingEdits.get(noteId);
      if (!waiting) beginNoteSave(noteId);
      const edit: PendingEdit = {
        repo,
        baseline: waiting?.baseline ?? existing,
        content,
        marks: nextMarks,
        userId: state.user?.uid ?? null,
        journaled: null,
      };
      const save = (pending: PendingEdit) =>
        pending.repo
          .saveNote({ id: noteId, content: pending.content, marks: pending.marks })
          .then(() => {
            forgetEdit(pending);
            const newer = pendingEdits.get(noteId);
            if (newer?.journaled && newer.repo === pending.repo) {
              newer.baseline = { ...newer.baseline, content: pending.content, marks: pending.marks };
              journalEdit(noteId, newer, newer.journaled.updatedAt);
            }
          })
          .catch((error: unknown) => {
            if (activeRepository !== pending.repo) return;
            forgetEdit(pending);
            const current = get();
            const currentNote = current.notes.find((note) => note.id === noteId);
            const newer = pendingEdits.get(noteId);
            if (newer) {
              newer.baseline = pending.baseline;
              if (newer.journaled) journalEdit(noteId, newer, newer.journaled.updatedAt);
            } else if (
              // Only roll back if the user has not typed something newer meanwhile.
              currentNote &&
              currentNote.content === pending.content &&
              currentNote.marks === pending.marks
            ) {
              set({
                notes: current.notes.map((note) =>
                  note.id === noteId
                    ? {
                        ...note,
                        content: pending.baseline.content,
                        marks: pending.baseline.marks,
                        updatedAt: pending.baseline.updatedAt,
                      }
                    : note,
                ),
              });
            }
            if (isDomainRuleError(error)) {
              const ui = ruleFailureToUi(error.code, get().language);
              if (ui.upgradeReason) {
                set({ upgradeModal: { reason: ui.upgradeReason } });
              } else {
                toast.error(ui.toastMessage ?? error.message);
              }
            } else {
              toast.error(t(get().language, "toastSaveChange"));
            }
          })
          .finally(() => {
            endNoteSave(noteId);
          });

      if (isGuestSession(state)) {
        void save(edit);
        return;
      }
      journalEdit(noteId, edit, timestamp);
      pendingEdits.schedule(noteId, edit, save);
    },

    flushPendingSaves: () => pendingEdits.flushAll(),

    deleteNote: async (noteId) => {
      const state = get();
      void pendingEdits.flushAll();
      const note = state.notes.find((item) => item.id === noteId);
      if (!note) return;

      const trashRule = validateTrashNote({
        notes: state.trashedNotes,
        isGuest: isGuestSession(state),
      });
      if (!trashRule.ok) {
        const ui = ruleFailureToUi(trashRule.code, state.language);
        if (ui.upgradeReason) {
          set({ upgradeModal: { reason: ui.upgradeReason } });
        } else if (ui.toastMessage) {
          toast.error(ui.toastMessage);
        }
        return;
      }

      const repo = requireRepository();

      const siblings = getNotesInFolder(state.notes, note.folderId);
      const index = siblings.findIndex((item) => item.id === noteId);
      const remaining = siblings.filter((item) => item.id !== noteId);
      const nextSelected =
        state.selectedNoteId === noteId
          ? (remaining[Math.min(index, remaining.length - 1)]?.id ?? null)
          : state.selectedNoteId;
      const nextFolderId =
        state.selectedNoteId === noteId && remaining.length === 0
          ? note.folderId
          : state.selectedFolderId;

      const timestamp = new Date().toISOString();
      const trashed: Note = {
        ...note,
        deletedAt: timestamp,
        updatedAt: timestamp,
      };

      const previous = {
        notes: state.notes,
        trashedNotes: state.trashedNotes,
        selectedNoteId: state.selectedNoteId,
        selectedFolderId: state.selectedFolderId,
      };

      persistLastNoteId(nextSelected);
      set({
        notes: state.notes.filter((item) => item.id !== noteId),
        trashedNotes: [trashed, ...state.trashedNotes],
        selectedNoteId: nextSelected,
        selectedFolderId: nextFolderId,
        draft: state.draft,
      });

      try {
        await repo.deleteNote(noteId);
      } catch (error: unknown) {
        set(previous);
        if (isDomainRuleError(error)) {
          const ui = ruleFailureToUi(error.code, get().language);
          if (ui.upgradeReason) {
            set({ upgradeModal: { reason: ui.upgradeReason } });
            return;
          }
          toast.error(ui.toastMessage ?? t(get().language, "toastDeleteNote"));
          return;
        }
        toast.error(t(get().language, "toastDeleteNote"));
      }
    },

    restoreNote: async (noteId) => {
      const state = get();
      void pendingEdits.flushAll();
      const note = state.trashedNotes.find((item) => item.id === noteId);
      if (!note) return;
      const repo = requireRepository();

      const rule = validateRestoreNote({
        folders: [...state.folders, ...state.trashedFolders],
        notes: [...state.notes, ...state.trashedNotes],
        noteId,
        isGuest: isGuestSession(state),
      });
      if (!rule.ok) {
        const ui = ruleFailureToUi(rule.code, state.language);
        if (ui.upgradeReason) {
          set({ upgradeModal: { reason: ui.upgradeReason } });
        } else if (ui.toastMessage) {
          toast.error(ui.toastMessage);
        }
        return;
      }

      const previous = {
        notes: state.notes,
        trashedNotes: state.trashedNotes,
        selectedNoteId: state.selectedNoteId,
        selectedFolderId: state.selectedFolderId,
      };

      try {
        const restored = await repo.restoreNote(noteId);
        set({
          // Realtime sync may already have delivered the restored note.
          notes: [
            ...get().notes.filter((item) => item.id !== restored.id),
            restored,
          ],
          trashedNotes: get().trashedNotes.filter((item) => item.id !== noteId),
          selectedNoteId: restored.id,
          selectedFolderId: restored.folderId,
        });
      } catch (error: unknown) {
        set(previous);
        if (isDomainRuleError(error)) {
          const ui = ruleFailureToUi(error.code, get().language);
          if (ui.upgradeReason) {
            set({ upgradeModal: { reason: ui.upgradeReason } });
            return;
          }
        }
        toast.error(t(get().language, "toastRestoreNote"));
      }
    },

    restoreFolder: async (folderId) => {
      const state = get();
      void pendingEdits.flushAll();
      if (!state.trashedFolders.some((folder) => folder.id === folderId)) return;
      const repo = requireRepository();
      const allFolders = [...state.folders, ...state.trashedFolders];
      const allNotes = [...state.notes, ...state.trashedNotes];
      const rule = validateRestoreFolder({
        folders: allFolders,
        notes: allNotes,
        folderId,
        isGuest: isGuestSession(state),
      });
      if (!rule.ok) {
        const ui = ruleFailureToUi(rule.code, state.language);
        if (ui.upgradeReason) {
          set({ upgradeModal: { reason: ui.upgradeReason } });
        } else if (ui.toastMessage) {
          toast.error(ui.toastMessage);
        }
        return;
      }

      const result = applyFolderRestore(allFolders, allNotes, folderId);
      const previous = {
        folders: state.folders,
        notes: state.notes,
        trashedFolders: state.trashedFolders,
        trashedNotes: state.trashedNotes,
        expandedFolderIds: state.expandedFolderIds,
      };
      const expandedFolderIds = { ...state.expandedFolderIds };
      for (const id of result.restoredFolderIds) expandedFolderIds[id] = true;
      set({
        folders: result.folders.filter((folder) => !folder.deletedAt),
        trashedFolders: trashedFolders(result.folders),
        notes: activeNotes(result.notes),
        trashedNotes: trashedNotes(result.notes),
        expandedFolderIds,
      });
      try {
        await repo.restoreFolder(folderId);
      } catch (error: unknown) {
        set(previous);
        if (isDomainRuleError(error)) {
          const ui = ruleFailureToUi(error.code, get().language);
          if (ui.upgradeReason) {
            set({ upgradeModal: { reason: ui.upgradeReason } });
            return;
          }
        }
        toast.error(t(get().language, "toastRestoreFolder"));
      }
    },

    deleteNoteForever: async (noteId) => {
      const state = get();
      void pendingEdits.flushAll();
      if (!state.trashedNotes.some((item) => item.id === noteId)) return;
      const repo = requireRepository();
      const previous = {
        trashedNotes: state.trashedNotes,
        trashedFolders: state.trashedFolders,
      };
      const nextTrashedNotes = state.trashedNotes.filter((item) => item.id !== noteId);
      const remainingFolderIds = new Set(
        nextTrashedNotes
          .map((note) => note.folderId)
          .filter((id): id is string => id !== null),
      );
      set({
        trashedNotes: nextTrashedNotes,
        trashedFolders: state.trashedFolders.filter((folder) => {
          const subtree = [
            folder.id,
            ...state.trashedFolders
              .filter((item) => item.parentId === folder.id)
              .map((item) => item.id),
          ];
          return subtree.some((id) => remainingFolderIds.has(id));
        }),
      });
      try {
        await repo.deleteNoteForever(noteId);
        const [folders, notes] = await Promise.all([
          repo.getTrashedFolders(),
          repo.getTrashedNotes(),
        ]);
        set({ trashedFolders: folders, trashedNotes: notes });
      } catch {
        set(previous);
        toast.error(t(get().language, "toastDeleteNote"));
      }
    },

    deleteFolderForever: async (folderId) => {
      const state = get();
      void pendingEdits.flushAll();
      if (!state.trashedFolders.some((folder) => folder.id === folderId)) return;
      const repo = requireRepository();
      const removed = new Set<string>();
      const queue = [folderId];
      while (queue.length > 0) {
        const current = queue.shift() as string;
        removed.add(current);
        for (const folder of state.trashedFolders) {
          if (folder.parentId === current && !removed.has(folder.id)) {
            queue.push(folder.id);
          }
        }
      }
      const previous = {
        trashedFolders: state.trashedFolders,
        trashedNotes: state.trashedNotes,
      };
      set({
        trashedFolders: state.trashedFolders.filter((folder) => !removed.has(folder.id)),
        trashedNotes: state.trashedNotes.filter(
          (note) => note.folderId === null || !removed.has(note.folderId),
        ),
      });
      try {
        await repo.deleteFolderForever(folderId);
      } catch {
        set(previous);
        toast.error(t(get().language, "toastDeleteFolder"));
      }
    },

    emptyTrash: async () => {
      const state = get();
      void pendingEdits.flushAll();
      if (state.trashedNotes.length === 0 && state.trashedFolders.length === 0) {
        return;
      }
      const repo = requireRepository();
      const previous = {
        trashedNotes: state.trashedNotes,
        trashedFolders: state.trashedFolders,
      };
      set({ trashedNotes: [], trashedFolders: [] });
      try {
        await repo.emptyTrash();
      } catch {
        set(previous);
        toast.error(t(get().language, "toastEmptyTrash"));
      }
    },

    /* ------------------------------- folders ------------------------------- */

    createFolder: async (parentId, name) => {
      const state = get();
      void pendingEdits.flushAll();
      const repo = requireRepository();
      const trimmedName = (name ?? t(state.language, "defaultFolderName")).trim();

      const nameCheck = validateFolderName(trimmedName);
      if (!nameCheck.ok) {
        toast.error(ruleFailureToUi(nameCheck.code, state.language).toastMessage);
        return null;
      }

      const rule = validateCreateFolder({
        folders: state.folders,
        name: trimmedName,
        parentId,
        isGuest: isGuestSession(state),
      });

      if (!rule.ok) {
        const ui = ruleFailureToUi(rule.code, state.language);
        if (ui.upgradeReason) {
          set({ upgradeModal: { reason: ui.upgradeReason } });
        } else if (ui.toastMessage) {
          toast.error(ui.toastMessage);
        }
        return null;
      }

      const parent = parentId
        ? state.folders.find((folder) => folder.id === parentId)
        : null;
      const folder: Folder = {
        id: createClientId(),
        name: trimmedName,
        parentId,
        depth: parent ? parent.depth + 1 : 1,
        createdAt: new Date().toISOString(),
      };

      const previous = {
        folders: state.folders,
        selectedFolderId: state.selectedFolderId,
        selectedNoteId: state.selectedNoteId,
        draft:
          state.draft && hasSubstantiveNoteText(state.draft.content)
            ? state.draft
            : null,
        expandedFolderIds: state.expandedFolderIds,
        renamingFolderId: state.renamingFolderId,
      };

      const nextExpanded: Record<string, boolean> = {
        ...state.expandedFolderIds,
        [folder.id]: true,
      };
      if (parentId) nextExpanded[parentId] = true;

      set({
        folders: [...state.folders, folder],
        expandedFolderIds: nextExpanded,
        selectedFolderId: folder.id,
        selectedNoteId: null,
        draft: null,
        renamingFolderId: folder.id,
      });

      try {
        await repo.createFolder(trimmedName, parentId, folder.id);
        return folder.id;
      } catch (error: unknown) {
        set(previous);
        if (isDomainRuleError(error)) {
          if (error.code === "GUEST_FOLDER_LIMIT" || error.code === "GUEST_NOTE_LIMIT") {
            retention?.limitReached(error.code, state.user);
          }
          if (error.code === "GUEST_FOLDER_LIMIT") {
            set({ upgradeModal: { reason: "folders" } });
          } else if (error.code === "GUEST_NOTE_LIMIT") {
            set({ upgradeModal: { reason: "notes" } });
          } else {
            toast.error(
              ruleFailureToUi(error.code, get().language).toastMessage ??
                t(get().language, "toastCreateFolder"),
            );
          }
        } else {
          toast.error(t(get().language, "toastCreateFolder"));
        }
        return null;
      }
    },

    renameFolder: async (folderId, name) => {
      const state = get();
      void pendingEdits.flushAll();
      const existing = state.folders.find((folder) => folder.id === folderId);
      if (!existing) return false;
      const repo = requireRepository();

      const nameCheck = validateFolderName(name);
      if (!nameCheck.ok) {
        toast.error(ruleFailureToUi(nameCheck.code, state.language).toastMessage);
        return false;
      }

      const trimmed = name.trim();
      if (trimmed === existing.name) return true;

      const previousFolders = state.folders;
      set({
        folders: state.folders.map((folder) =>
          folder.id === folderId ? { ...folder, name: trimmed } : folder,
        ),
      });

      try {
        await repo.renameFolder(folderId, trimmed);
        return true;
      } catch (error: unknown) {
        set({ folders: previousFolders });
        toast.error(
          isDomainRuleError(error)
            ? (ruleFailureToUi(error.code, get().language).toastMessage ??
              t(get().language, "toastRenameFolder"))
            : t(get().language, "toastRenameFolder"),
        );
        return false;
      }
    },

    deleteFolder: async (folderId) => {
      const state = get();
      void pendingEdits.flushAll();
      const existing = state.folders.find((folder) => folder.id === folderId);
      if (!existing) return;
      const repo = requireRepository();

      const allFolders = [...state.folders, ...state.trashedFolders];
      const allNotes = [...state.notes, ...state.trashedNotes];
      const rule = validateDeleteFolder({
        folders: allFolders,
        notes: allNotes,
        folderId,
        isGuest: isGuestSession(state),
      });
      if (!rule.ok) {
        const ui = ruleFailureToUi(rule.code, state.language);
        if (ui.upgradeReason) {
          set({ upgradeModal: { reason: ui.upgradeReason } });
        } else if (ui.toastMessage) {
          toast.error(ui.toastMessage);
        }
        return;
      }

      const now = new Date().toISOString();
      const result = applyFolderDeletion(allFolders, allNotes, folderId, now);
      const removed = new Set(result.deletedFolderIds);

      const selectedWasTrashed =
        state.selectedNoteId !== null &&
        result.notes.some(
          (note) => note.id === state.selectedNoteId && Boolean(note.deletedAt),
        );
      const nextSelectedNoteId = selectedWasTrashed ? null : state.selectedNoteId;
      let nextSelectedFolderId = state.selectedFolderId;
      if (nextSelectedFolderId !== null && removed.has(nextSelectedFolderId)) {
        nextSelectedFolderId = null;
      }

      const nextDraft =
        state.draft && state.draft.folderId && removed.has(state.draft.folderId)
          ? { ...state.draft, folderId: null }
          : state.draft;

      const nextExpanded: Record<string, boolean> = {};
      for (const [id, value] of Object.entries(state.expandedFolderIds)) {
        if (!removed.has(id)) nextExpanded[id] = value;
      }

      const previous = {
        folders: state.folders,
        notes: state.notes,
        trashedNotes: state.trashedNotes,
        trashedFolders: state.trashedFolders,
        selectedNoteId: state.selectedNoteId,
        selectedFolderId: state.selectedFolderId,
        draft: state.draft,
        expandedFolderIds: state.expandedFolderIds,
        renamingFolderId: state.renamingFolderId,
      };

      set({
        folders: result.folders.filter((folder) => !folder.deletedAt),
        notes: activeNotes(result.notes),
        trashedNotes: trashedNotes(result.notes),
        trashedFolders: trashedFolders(result.folders),
        selectedNoteId: nextSelectedNoteId,
        selectedFolderId: nextSelectedFolderId,
        draft: nextDraft,
        expandedFolderIds: nextExpanded,
        renamingFolderId:
          state.renamingFolderId && removed.has(state.renamingFolderId)
            ? null
            : state.renamingFolderId,
      });

      try {
        await repo.deleteFolder(folderId);
      } catch (error: unknown) {
        set(previous);
        if (isDomainRuleError(error)) {
          const ui = ruleFailureToUi(error.code, get().language);
          if (ui.upgradeReason) {
            set({ upgradeModal: { reason: ui.upgradeReason } });
            return;
          }
        }
        toast.error(t(get().language, "toastDeleteFolder"));
      }
    },

    moveNote: async (noteId, targetFolderId, targetNoteId = null) => {
      const state = get();
      void pendingEdits.flushAll();
      const note = state.notes.find((item) => item.id === noteId);
      if (!note) return;
      const repo = requireRepository();

      // Dropping on the folder that already contains the note: nothing to do.
      if (targetFolderId === note.folderId && !targetNoteId) return;
      if (targetNoteId === noteId) return;

      const rule = validateMoveNote({
        folders: state.folders,
        notes: state.notes,
        noteId,
        targetFolderId,
      });
      if (!rule.ok) {
        const ui = ruleFailureToUi(rule.code, state.language);
        if (ui.upgradeReason) {
          set({ upgradeModal: { reason: ui.upgradeReason } });
        } else if (ui.toastMessage) {
          toast.error(ui.toastMessage);
        }
        return;
      }

      let targetIndex: number | undefined;
      if (targetNoteId) {
        const targetFolderNotes = getNotesInFolder(
          state.notes,
          targetFolderId,
        ).filter((item) => item.id !== noteId);
        const position = targetFolderNotes.findIndex(
          (item) => item.id === targetNoteId,
        );
        if (position === -1) return;
        targetIndex = position;
      }

      const timestamp = new Date().toISOString();
      const nextNotes = moveNoteInList(
        state.notes,
        noteId,
        targetFolderId,
        targetIndex,
        timestamp,
      );

      const before = new Map(state.notes.map((item) => [item.id, item]));
      const changed = nextNotes.filter((item) => {
        const old = before.get(item.id);
        return (
          !old ||
          old.folderId !== item.folderId ||
          old.position !== item.position ||
          old.updatedAt !== item.updatedAt
        );
      });

      const previous = {
        notes: state.notes,
        selectedNoteId: state.selectedNoteId,
        selectedFolderId: state.selectedFolderId,
        expandedFolderIds: state.expandedFolderIds,
      };

      set({
        notes: nextNotes,
        selectedFolderId:
          state.selectedNoteId === noteId
            ? targetFolderId
            : state.selectedFolderId,
        expandedFolderIds:
          targetFolderId !== null
            ? expandAncestors(
                state.expandedFolderIds,
                targetFolderId,
                state.folders,
              )
            : state.expandedFolderIds,
      });

      try {
        const cloudRepo = repo as CloudNotesRepository;
        if (!isGuestSession(state) && cloudRepo.saveNotePlacements) {
          await cloudRepo.saveNotePlacements(changed);
        } else {
          await Promise.all(changed.map((item) => repo.saveNote(item)));
        }
      } catch (error: unknown) {
        set(previous);
        toast.error(
          isDomainRuleError(error)
            ? (ruleFailureToUi(error.code, get().language).toastMessage ??
              t(get().language, "toastMoveNote"))
            : t(get().language, "toastMoveNote"),
        );
      }
    },

    moveFolder: async (folderId, parentId, beforeFolderId) => {
      const state = get();
      void pendingEdits.flushAll();
      const folder = state.folders.find((item) => item.id === folderId);
      if (!folder) return;
      if (folder.parentId === parentId && beforeFolderId === undefined) return;
      if (beforeFolderId === folderId) return;
      const repo = requireRepository();

      const rule = validateMoveFolder({
        folders: state.folders,
        folderId,
        parentId,
        beforeFolderId,
      });
      if (!rule.ok) {
        const ui = ruleFailureToUi(rule.code, state.language);
        if (ui.upgradeReason) {
          set({ upgradeModal: { reason: ui.upgradeReason } });
        } else if (ui.toastMessage) {
          toast.error(ui.toastMessage);
        }
        return;
      }

      const nextFolders = applyFolderMove(
        state.folders,
        folderId,
        parentId,
        beforeFolderId,
      );
      const previous = {
        folders: state.folders,
        expandedFolderIds: state.expandedFolderIds,
        selectedFolderId: state.selectedFolderId,
      };

      holdLocalFoldersUntilRemoteMatch = true;
      set({
        folders: nextFolders,
        expandedFolderIds:
          parentId !== null
            ? expandAncestors(state.expandedFolderIds, parentId, nextFolders)
            : state.expandedFolderIds,
      });

      try {
        await repo.moveFolder(folderId, parentId, beforeFolderId);
        const cloudRepo = repo as CloudNotesRepository;
        if (!cloudRepo.subscribeLibrary) {
          holdLocalFoldersUntilRemoteMatch = false;
        }
      } catch (error: unknown) {
        holdLocalFoldersUntilRemoteMatch = false;
        set(previous);
        toast.error(
          isDomainRuleError(error)
            ? (ruleFailureToUi(error.code, get().language).toastMessage ??
              t(get().language, "toastMoveFolder"))
            : t(get().language, "toastMoveFolder"),
        );
      }
    },

    /* -------------------------------- modals ------------------------------- */

    openUpgradeModal: (reason = "general") => {
      set({ upgradeModal: { reason } });
    },

    closeUpgradeModal: () => {
      set({ upgradeModal: null });
    },

    /* -------------------------------- auth --------------------------------- */

    openAuthModal: (mode = "signup") => {
      set({
        authModalOpen: true,
        authModalMode: mode,
        authError: null,
        authNotice: null,
        authBusy: false,
        upgradeModal: null,
      });
    },

    closeAuthModal: () => {
      set({ authModalOpen: false, authError: null, authNotice: null });
    },

    setAuthModalMode: (mode) => {
      set({ authModalMode: mode, authError: null, authNotice: null });
    },

    signInWithGoogle: async () => {
      if (get().authBusy) return;
      set({ authBusy: true, authError: null, authNotice: null });
      try {
        await backend.auth.signInWithGoogle();
        set({ authBusy: false });
      } catch (error: unknown) {
        set({
          authBusy: false,
          authError: getErrorMessage(error, t(get().language, "toastGoogleStart")),
        });
      }
    },

    signInWithEmail: async (email, password) => {
      if (get().authBusy) return;
      set({ authBusy: true, authError: null, authNotice: null });
      try {
        await backend.auth.signInWithEmail(email, password);
        set({ authBusy: false });
      } catch (error: unknown) {
        set({
          authBusy: false,
          authError: getErrorMessage(
            error,
            t(get().language, "toastSignIn"),
          ),
        });
      }
    },

    sendPasswordReset: async (email) => {
      if (get().authBusy) return;
      if (!emailDomain(email)) {
        set({
          authError: t(get().language, "authInvalidEmail"),
          authNotice: null,
          authModalOpen: true,
        });
        return;
      }
      set({ authBusy: true, authError: null, authNotice: null });
      try {
        await backend.auth.sendPasswordResetEmail(email.trim());
        set({
          authBusy: false,
          authNotice: t(get().language, "passwordResetSent"),
        });
      } catch (error: unknown) {
        set({
          authBusy: false,
          authError: getErrorMessage(
            error,
            t(get().language, "toastPasswordReset"),
          ),
        });
      }
    },

    resendVerificationEmail: async () => {
      if (get().authBusy || get().authStatus !== "unverified") return;
      set({ authBusy: true, authError: null, authNotice: null });
      try {
        await backend.auth.sendEmailVerification();
        set({
          authBusy: false,
          authNotice: t(get().language, "verificationResent"),
        });
      } catch (error: unknown) {
        set({
          authBusy: false,
          authError: getErrorMessage(
            error,
            t(get().language, "toastVerificationSend"),
          ),
        });
      }
    },

    confirmEmailVerification: async (quiet = false) => {
      if (get().authStatus !== "unverified") return;
      if (!quiet && get().authBusy) return;
      if (!quiet) set({ authBusy: true, authError: null, authNotice: null });
      try {
        const refreshed = await backend.auth.reloadCurrentUser();
        if (refreshed) await handleAuthCallback(refreshed);
        if (get().authStatus === "unverified") {
          if (!quiet) {
            set({
              authBusy: false,
              authNotice: t(get().language, "verificationStillPending"),
            });
          }
          return;
        }
        if (!quiet) set({ authBusy: false });
      } catch (error: unknown) {
        if (quiet) return;
        set({
          authBusy: false,
          authError: getErrorMessage(
            error,
            t(get().language, "toastVerificationCheck"),
          ),
        });
      }
    },

    signUpWithEmail: async (email, password) => {
      if (get().authBusy) return;
      if (!isAllowedSignupEmail(email)) {
        set({
          authError: t(get().language, "authEmailDomain"),
          authNotice: null,
          authModalOpen: true,
        });
        return;
      }
      if (!isAcceptableSignupPassword(password)) {
        set({
          authError: t(get().language, "authPasswordRules"),
          authNotice: null,
          authModalOpen: true,
        });
        return;
      }
      set({ authBusy: true, authError: null, authNotice: null });
      try {
        await backend.auth.signUpWithEmail(email, password);
        set({ authBusy: false });
      } catch (error: unknown) {
        set({
          authBusy: false,
          authError: getErrorMessage(
            error,
            t(get().language, "toastSignUp"),
          ),
        });
      }
    },

    keepGuestNotesLocal: () => {
      set({ guestMergePromptOpen: false, guestNotesPending: true });
    },

    uploadFittingGuestNotes: async () => {
      const state = get();
      if (state.authStatus !== "authenticated" || !state.user) return;
      const cloudRepo = activeRepository as CloudNotesRepository;
      if (!cloudRepo.mergeGuestSnapshot) return;

      const guestRepo = backend.getGuestRepository();
      let guestSnapshot: GuestSnapshot;
      try {
        guestSnapshot = await guestRepo.dump();
      } catch (error) {
        toast.error(getErrorMessage(error, t(state.language, "toastMigrateFail")));
        return;
      }

      const plan = planGuestMerge(
        [...state.folders, ...state.trashedFolders],
        [...state.notes, ...state.trashedNotes],
        guestSnapshot.folders,
        guestSnapshot.notes,
      );

      try {
        if (plan.folders.length > 0 || plan.notes.length > 0) {
          await cloudRepo.mergeGuestSnapshot({
            folders: plan.folders,
            notes: plan.notes,
          });
        }
        if (plan.leftoverFolders.length === 0 && plan.leftoverNotes.length === 0) {
          await guestRepo.clear();
        } else {
          await guestRepo.bulkInsert({
            folders: plan.leftoverFolders,
            notes: plan.leftoverNotes,
          });
        }
      } catch (error) {
        toast.error(getErrorMessage(error, t(state.language, "toastMigrateFail")));
        return;
      }

      const leftover =
        plan.leftoverFolders.length > 0 || plan.leftoverNotes.length > 0;
      set({
        guestMergePromptOpen: false,
        guestNotesPending: leftover,
      });

      const uploadedNotes = plan.notes.length;
      const uploadedFolders = plan.folders.length;
      if (uploadedNotes === 0 && uploadedFolders === 0) {
        toast.info(
          t(state.language, "toastGuestMergeNone", {
            reason: t(state.language, mergeLimitMessage(plan.blockedBy)),
          }),
        );
        return;
      }
      if (leftover) {
        toast.info(
          t(state.language, "toastGuestMergePartial", {
            notes: uploadedNotes,
            folders: uploadedFolders,
            reason: t(state.language, mergeLimitMessage(plan.blockedBy)),
          }),
        );
        return;
      }
      toast.success(t(state.language, "toastMigrated"));
    },

    signOut: async () => {
      if (get().authBusy) return;
      set({ authBusy: true, guestMergePromptOpen: false, guestNotesPending: false });
      try {
        // Offline writes stay queued in Firestore, so do not block sign-out on them.
        let timeout: ReturnType<typeof setTimeout> | undefined;
        await Promise.race([
          pendingEdits.flushAll(),
          new Promise<void>((resolve) => {
            timeout = setTimeout(resolve, SIGN_OUT_FLUSH_TIMEOUT_MS);
          }),
        ]);
        clearTimeout(timeout);
        backend.vault?.lock();
        await backend.auth.signOut();
      } catch (error: unknown) {
        set({ authBusy: false });
        toast.error(
          getErrorMessage(
            error,
            t(get().language, "toastSignOut"),
          ),
        );
      }
    },

    startVaultSetup: async (passphrase, confirm) => {
      const user = get().user;
      const vault = backend.vault;
      if (!user || !vault || get().authStatus !== "locked" || get().vaultBusy) {
        return;
      }
      if (!isAcceptableVaultPassphrase(passphrase)) {
        set({ vaultError: t(get().language, "vaultPassphraseRules") });
        return;
      }
      if (passphrase !== confirm) {
        set({ vaultError: t(get().language, "vaultPassphraseMismatch") });
        return;
      }
      set({ vaultBusy: true, vaultError: null });
      try {
        const recoveryKey = await vault.beginSetup(user.uid, passphrase);
        set({
          vaultBusy: false,
          vaultRecoveryKey: recoveryKey,
          vaultError: null,
        });
      } catch (error: unknown) {
        set({
          vaultBusy: false,
          vaultError: getErrorMessage(
            error,
            t(get().language, "toastVaultSetup"),
          ),
        });
      }
    },

    confirmVaultRecovery: async () => {
      const user = get().user;
      const vault = backend.vault;
      if (!user || !vault || get().authStatus !== "locked" || get().vaultBusy) {
        return;
      }
      if (!get().vaultRecoveryKey) return;
      set({ vaultBusy: true, vaultError: null });
      try {
        await vault.confirmSetup(user.uid);
        set({ vaultBusy: false, vaultRecoveryKey: null });
        await applyAuthState(user);
      } catch (error: unknown) {
        set({
          vaultBusy: false,
          vaultError: getErrorMessage(
            error,
            t(get().language, "toastVaultSetup"),
          ),
        });
      }
    },

    unlockVault: async (passphrase) => {
      const user = get().user;
      const vault = backend.vault;
      if (!user || !vault || get().authStatus !== "locked" || get().vaultBusy) {
        return;
      }
      set({ vaultBusy: true, vaultError: null });
      try {
        await vault.unlockWithPassphrase(user.uid, passphrase);
        set({ vaultBusy: false });
        await applyAuthState(user);
      } catch {
        set({
          vaultBusy: false,
          vaultError: t(get().language, "vaultUnlockFailed"),
        });
      }
    },

    changeVaultPassphrase: async (currentPassphrase, nextPassphrase, confirm) => {
      const user = get().user;
      const vault = backend.vault;
      if (!user || !vault || get().authStatus !== "authenticated") return false;
      if (!isAcceptableVaultPassphrase(nextPassphrase)) {
        toast.error(t(get().language, "vaultPassphraseRules"));
        return false;
      }
      if (nextPassphrase !== confirm) {
        toast.error(t(get().language, "vaultPassphraseMismatch"));
        return false;
      }
      try {
        await vault.changePassphrase(
          user.uid,
          currentPassphrase,
          nextPassphrase,
        );
        toast.success(t(get().language, "toastVaultPassphraseChanged"));
        return true;
      } catch {
        toast.error(t(get().language, "vaultUnlockFailed"));
        return false;
      }
    },

    shareSelectedNote: async () => {
      const state = get();
      const shares = backend.shares;
      const note = state.notes.find((item) => item.id === state.selectedNoteId);
      if (!shares || !state.user || state.authStatus !== "authenticated" || !note) {
        toast.error(t(state.language, "toastShareUnavailable"));
        return null;
      }
      try {
        const created = await shares.createShare(state.user.uid, {
          content: note.content,
          marks: note.marks,
        });
        const origin =
          typeof window === "undefined" ? "" : window.location.origin;
        return buildShareUrl(origin, created.id, created.key);
      } catch {
        toast.error(t(state.language, "toastShareFail"));
        return null;
      }
    },

    loadSharedNote: async (shareId, key) => {
      const shares = backend.shares;
      if (!shares) return null;
      try {
        return await shares.readShare(shareId, key);
      } catch {
        return null;
      }
    },

    createNoteFromShared: (content, marks) => {
      get().startNewNote();
      if (!get().draft) return false;
      get().updateDraftContent(content, marks);
      return Boolean(get().draft || get().selectedNoteId);
    },

    keepInactiveAccount: async () => {
      const user = get().user;
      if (!user || !backend.accountActivity) return;
      await backend.accountActivity.record(user.uid, undefined, user.email);
      set({ inactivityStatus: null });
    },

    deleteExpiredAccount: async () => {
      const user = get().user;
      if (!user || !backend.accountActivity) return;
      await backend.accountActivity.deleteAccountData(user.uid);
      try {
        await backend.auth.deleteCurrentUser?.();
      } catch (error) {
        console.error("Could not delete the inactive account.", error);
      }
      set({ inactivityStatus: null });
      await backend.auth.signOut();
      toast.info(t(readLanguagePreference(), "toastAccountInactive"));
    },

    dismissInactivityWarning: () => {
      if (get().inactivityStatus === "approaching") {
        set({ inactivityStatus: null });
      }
    },

    unlockVaultWithRecovery: async (recoveryKey) => {
      const user = get().user;
      const vault = backend.vault;
      if (!user || !vault || get().authStatus !== "locked" || get().vaultBusy) {
        return;
      }
      if (!isValidRecoveryKey(recoveryKey)) {
        set({ vaultError: t(get().language, "vaultRecoveryInvalid") });
        return;
      }
      set({ vaultBusy: true, vaultError: null });
      try {
        await vault.unlockWithRecoveryKey(user.uid, recoveryKey);
        set({ vaultBusy: false });
        await applyAuthState(user);
      } catch {
        set({
          vaultBusy: false,
          vaultError: t(get().language, "vaultRecoveryFailed"),
        });
      }
    },

    submitSuggestion: async (topic, body) => {
      const language = get().language;
      const error = validateSuggestionDraft(topic, body);
      if (error === "empty") {
        toast.error(t(language, "suggestionEmpty"));
        return false;
      }
      if (error === "topicLong") {
        toast.error(t(language, "suggestionTopicLong"));
        return false;
      }
      if (error === "bodyLong") {
        toast.error(t(language, "suggestionBodyLong"));
        return false;
      }
      if (!backend.suggestions) {
        toast.error(t(language, "suggestionSendFail"));
        return false;
      }
      const user = get().user;
      if (get().authStatus === "unverified") {
        toast.error(t(language, "verificationRequired"));
        return false;
      }
      try {
        await backend.suggestions.submit({
          topic,
          body,
          senderEmail: user?.email ?? null,
          senderUid: user?.uid ?? null,
        });
        toast.success(t(language, "suggestionSent"));
        return true;
      } catch (caught: unknown) {
        toast.error(getErrorMessage(caught, t(language, "suggestionSendFail")));
        return false;
      }
    },

    listSuggestions: async () => {
      if (!get().isAdmin || !backend.suggestions) return [];
      await backend.suggestions.purgeExpired();
      return backend.suggestions.list();
    },

    moveSuggestionsToTrash: async (ids) => {
      if (!get().isAdmin || !backend.suggestions || ids.length === 0) return;
      await backend.suggestions.moveToTrash(ids);
    },

    restoreSuggestions: async (ids) => {
      if (!get().isAdmin || !backend.suggestions || ids.length === 0) return;
      await backend.suggestions.restore(ids);
    },

    deleteSuggestionsForever: async (ids) => {
      if (!get().isAdmin || !backend.suggestions || ids.length === 0) return;
      await backend.suggestions.deleteForever(ids);
    },

    listInactiveAccounts: async () => {
      if (!get().isAdmin || !backend.adminAccounts) return [];
      return backend.adminAccounts.listInactive();
    },

    deleteInactiveAccount: async (uid) => {
      if (!get().isAdmin || !backend.adminAccounts) return;
      await backend.adminAccounts.deleteAccountData(uid);
    },
  };
});

/** Maximum depth constant re-exported for UI hints. */
export const FOLDER_DEPTH_LIMIT = NOTE_LIMITS.MAX_FOLDER_DEPTH;
