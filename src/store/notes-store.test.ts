import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    info: vi.fn(),
    success: vi.fn(),
  },
}));

import { toast } from "sonner";

import { FirestoreAccountActivity } from "@/data/account-activity";
import { FirestoreShareStore } from "@/data/share-repository";
import { readShareKeyFromHash } from "@/domain/share-link";
import type { AnalyticsEvent } from "@/data/analytics";
import type { AuthService, AuthUser } from "@/data/auth-service";
import type { NotesBackend } from "@/data/backend";
import { MemoryDeviceVaultStore } from "@/data/device-vault-store";
import { FirebaseRepository } from "@/data/FirebaseRepository";
import { FirestoreVaultService } from "@/data/firestore-vault";
import { getTestNoteCipher } from "@/data/test-cipher";
import {
  GUEST_STORAGE_KEY,
  LocalGuestRepository,
  type StorageLike,
} from "@/data/LocalGuestRepository";
import { MemoryFirestoreDriver } from "@/data/MemoryFirestoreDriver";
import { LocalPendingEditJournal } from "@/data/pending-edit-journal";
import { getChildFolders, getNotesInFolder, NOTE_LIMITS } from "@/domain/notes";
import type { Folder, Note } from "@/domain/notes";
import {
  configureNotesBackend,
  DICTATION_LANGUAGE_STORAGE_KEY,
  EDITOR_TEXT_SIZE_STORAGE_KEY,
  SIDEBAR_STORAGE_KEY,
  LAST_NOTE_STORAGE_KEY,
  REMEMBER_LAST_NOTE_STORAGE_KEY,
  THEME_STORAGE_KEY,
  useNotesStore,
} from "./notes-store";

interface MemoryStorage extends StorageLike {
  clear(): void;
}

function createStorage(): MemoryStorage {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, String(value));
    },
    removeItem: (key) => {
      data.delete(key);
    },
    clear: () => {
      data.clear();
    },
  };
}

const storage = createStorage();
const dataset: Record<string, string | undefined> = {};
const style: Record<string, string | undefined> = {};

function installBrowserStubs() {
  vi.stubGlobal("window", {
    localStorage: storage,
    innerWidth: 1280,
    location: { origin: "https://syncnote.click", pathname: "/" },
    matchMedia: () => ({
      matches: false,
      media: "",
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
  vi.stubGlobal("document", {
    documentElement: { dataset, style },
    querySelector: () => null,
  });
}

function readSnapshot(): { folders: Folder[]; notes: Note[] } | null {
  const raw = storage.getItem(GUEST_STORAGE_KEY);
  return raw ? (JSON.parse(raw) as { folders: Folder[]; notes: Note[] }) : null;
}

function createFakeAuth() {
  let currentUser: AuthUser | null = null;
  let failNext: Error | null = null;
  let lastResetEmail: string | null = null;
  const listeners = new Set<(user: AuthUser | null) => void>();

  function setUser(user: AuthUser | null) {
    currentUser = user;
    for (const listener of listeners) listener(user);
  }

  const service: AuthService = {
    subscribe(listener) {
      listeners.add(listener);
      listener(currentUser);
      return () => {
        listeners.delete(listener);
      };
    },
    async signInWithGoogle() {
      if (failNext) {
        const error = failNext;
        failNext = null;
        throw error;
      }
      setUser({
        uid: "google-uid",
        email: "google@example.com",
        displayName: "Google User",
        emailVerified: true,
      });
    },
    async signInWithEmail(email) {
      if (failNext) {
        const error = failNext;
        failNext = null;
        throw error;
      }
      setUser({
        uid: "email-uid",
        email,
        displayName: null,
        emailVerified: nextSignInVerified,
      });
    },
    async signUpWithEmail(email) {
      if (failNext) {
        const error = failNext;
        failNext = null;
        throw error;
      }
      verificationSends += 1;
      setUser({
        uid: "signup-uid",
        email,
        displayName: null,
        emailVerified: false,
      });
    },
    async sendPasswordResetEmail(email) {
      if (failNext) {
        const error = failNext;
        failNext = null;
        throw error;
      }
      lastResetEmail = email;
    },
    async sendEmailVerification() {
      if (failNext) {
        const error = failNext;
        failNext = null;
        throw error;
      }
      if (!currentUser) throw new Error("No signed-in user");
      verificationSends += 1;
    },
    async reloadCurrentUser() {
      if (failNext) {
        const error = failNext;
        failNext = null;
        throw error;
      }
      return currentUser;
    },
    async signOut() {
      if (failNext) {
        const error = failNext;
        failNext = null;
        throw error;
      }
      setUser(null);
    },
    async deleteCurrentUser() {
      setUser(null);
    },
  };

  let nextSignInVerified = true;
  let verificationSends = 0;

  return {
    service,
    setUser,
    failNext(error: Error) {
      failNext = error;
    },
    lastResetEmail() {
      return lastResetEmail;
    },
    verificationSends() {
      return verificationSends;
    },
    setNextSignInVerified(verified: boolean) {
      nextSignInVerified = verified;
    },
    markEmailVerified() {
      if (!currentUser) return;
      setUser({ ...currentUser, emailVerified: true });
    },
  };
}

interface TestBackend {
  backend: NotesBackend;
  auth: ReturnType<typeof createFakeAuth>;
  driver: MemoryFirestoreDriver;
  guestRepo: LocalGuestRepository;
  cloudFor(userId: string): FirebaseRepository;
  vault?: FirestoreVaultService;
  device?: MemoryDeviceVaultStore;
}

let ctx: TestBackend;

async function createTestBackend(options?: {
  withVault?: boolean;
}): Promise<TestBackend> {
  const guestRepo = new LocalGuestRepository(storage);
  const driver = new MemoryFirestoreDriver();
  const auth = createFakeAuth();
  const cipher = await getTestNoteCipher();
  const device = options?.withVault ? new MemoryDeviceVaultStore() : undefined;
  const vault =
    options?.withVault && device
      ? new FirestoreVaultService(driver, device, {
          iterations: 1000,
          now: () => "2026-01-01T10:00:00.000Z",
        })
      : undefined;
  let tick = 0;
  let idCounter = 0;

  function cloudFor(userId: string) {
    return new FirebaseRepository(userId, driver, {
      cipher: vault?.isOpen() ? vault.requireCipher() : cipher,
      now: () =>
        `2026-01-01T10:00:${String(Math.min(tick++, 59)).padStart(2, "0")}.000Z`,
      newId: () => `cloud-${userId}-${++idCounter}`,
    });
  }

  const backend: NotesBackend = {
    auth: auth.service,
    getGuestRepository: () => guestRepo,
    createCloudRepository: (userId) => cloudFor(userId),
    accountActivity: new FirestoreAccountActivity(driver),
    shares: new FirestoreShareStore(driver),
    vault,
  };

  return { backend, auth, driver, guestRepo, cloudFor, vault, device };
}

function resetStoreState() {
  useNotesStore.setState({
    hydrated: false,
    folders: [],
    notes: [],
    selectedNoteId: null,
    selectedFolderId: null,
    draft: null,
    expandedFolderIds: {},
    sidebarOpen: true,
    theme: "light",
    dictationLanguage: "browser",
    editorTextSize: "md",
    rememberLastNote: true,
    inactivityStatus: null,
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
    privacyNoticeOpen: false,
    vaultMode: null,
    vaultBusy: false,
    vaultError: null,
    vaultRecoveryKey: null,
  });
}

async function freshStore(
  initialUser: (Omit<AuthUser, "emailVerified"> & { emailVerified?: boolean }) | null = null,
  options?: { withVault?: boolean },
) {
  installBrowserStubs();
  dataset.theme = "light";
  style.colorScheme = "light";
  storage.clear();
  ctx = await createTestBackend(options);
  if (initialUser) {
    ctx.auth.setUser({
      ...initialUser,
      emailVerified: initialUser.emailVerified ?? true,
    });
  }
  configureNotesBackend(ctx.backend);
  resetStoreState();
  await useNotesStore.getState().hydrate();
}

function typeNewNote(content: string): Note {
  const store = useNotesStore.getState();
  store.startNewNote();
  useNotesStore.getState().updateDraftContent(content);
  const notes = useNotesStore.getState().notes;
  const last = notes[notes.length - 1];
  if (!last) throw new Error("Note was not materialized");
  return last;
}

beforeEach(async () => {
  await freshStore();
});

describe("ephemeral draft lifecycle (FAB +)", () => {
  it("creates a blank in-memory draft without touching persistence", () => {
    const store = useNotesStore.getState();
    store.startNewNote();

    const state = useNotesStore.getState();
    expect(state.draft).toEqual({ folderId: null, content: "", marks: [] });
    expect(state.notes).toHaveLength(0);
    expect(state.selectedNoteId).toBeNull();
    // Nothing was written to localStorage: no orphan record exists.
    expect(readSnapshot()).toBeNull();
  });

  it("keeps whitespace-only drafts ephemeral", () => {
    useNotesStore.getState().startNewNote();
    useNotesStore.getState().updateDraftContent("   \n  ");

    const state = useNotesStore.getState();
    expect(state.draft?.content).toBe("   \n  ");
    expect(state.notes).toHaveLength(0);
    expect(readSnapshot()).toBeNull();
  });

  it("keeps a tab-only draft ephemeral until real text is written", () => {
    useNotesStore.getState().startNewNote();
    useNotesStore.getState().updateDraftContent("• ");

    const state = useNotesStore.getState();
    expect(state.draft?.content).toBe("• ");
    expect(state.notes).toHaveLength(0);
    expect(readSnapshot()).toBeNull();

    useNotesStore.getState().updateDraftContent("\t");
    expect(useNotesStore.getState().draft?.content).toBe("\t");
    expect(useNotesStore.getState().notes).toHaveLength(0);

    useNotesStore.getState().updateDraftContent("☐ ");
    expect(useNotesStore.getState().draft?.content).toBe("☐ ");
    expect(useNotesStore.getState().notes).toHaveLength(0);
  });

  it("persists the note as soon as real text is written and lists it", async () => {
    useNotesStore.getState().startNewNote();
    useNotesStore.getState().updateDraftContent("My first idea");

    const state = useNotesStore.getState();
    expect(state.draft).toBeNull();
    expect(state.notes).toHaveLength(1);
    expect(state.notes[0]).toMatchObject({
      content: "My first idea",
      folderId: null,
      position: 0,
    });
    expect(state.selectedNoteId).toBe(state.notes[0].id);

    await Promise.resolve();
    const persisted = readSnapshot();
    expect(persisted?.notes).toHaveLength(1);
    expect(persisted?.notes[0].content).toBe("My first idea");
  });

  it("purges a blank draft when navigating to another existing note", () => {
    const first = typeNewNote("Existing note");

    useNotesStore.getState().startNewNote();
    expect(useNotesStore.getState().draft).not.toBeNull();

    useNotesStore.getState().selectNote(first.id);

    const state = useNotesStore.getState();
    expect(state.draft).toBeNull();
    expect(state.selectedNoteId).toBe(first.id);
    expect(state.notes).toHaveLength(1);
    expect(readSnapshot()?.notes).toHaveLength(1);
  });

  it("purges a blank draft when selecting a folder", async () => {
    const folderId = await useNotesStore.getState().createFolder(null, "Ideas");
    useNotesStore.getState().selectFolder(null);
    useNotesStore.getState().startNewNote();
    expect(useNotesStore.getState().draft).not.toBeNull();

    useNotesStore.getState().selectFolder(folderId);

    const state = useNotesStore.getState();
    expect(state.draft).toBeNull();
    expect(state.selectedFolderId).toBe(folderId);
    expect(state.notes).toHaveLength(0);
  });

  it("creates a new note inside the currently selected folder", async () => {
    const folderId = (await useNotesStore
      .getState()
      .createFolder(null, "Ideas")) as string;
    useNotesStore.getState().setRenamingFolderId(null);

    const note = typeNewNote("Inside the folder");
    expect(note.folderId).toBe(folderId);
    expect(useNotesStore.getState().draft).toBeNull();
    expect(getNotesInFolder(useNotesStore.getState().notes, folderId)).toHaveLength(1);
  });
});

describe("guest quotas", () => {
  it("opens the upgrade modal instead of creating a 3rd note", async () => {
    typeNewNote("Note 1");
    typeNewNote("Note 2");
    expect(useNotesStore.getState().notes).toHaveLength(2);

    useNotesStore.getState().startNewNote();

    const state = useNotesStore.getState();
    expect(state.notes).toHaveLength(2);
    expect(state.draft).toBeNull();
    expect(state.upgradeModal).toEqual({ reason: "notes" });

    state.closeUpgradeModal();
    expect(useNotesStore.getState().upgradeModal).toBeNull();
    await Promise.resolve();
    expect(readSnapshot()?.notes).toHaveLength(2);
  });

  it("opens the upgrade modal instead of creating a 2nd folder", async () => {
    const first = await useNotesStore.getState().createFolder(null);
    expect(first).toBeTruthy();
    expect(useNotesStore.getState().renamingFolderId).toBe(first);

    const second = await useNotesStore.getState().createFolder(null);

    const state = useNotesStore.getState();
    expect(second).toBeNull();
    expect(state.folders).toHaveLength(1);
    expect(state.upgradeModal).toEqual({ reason: "folders" });
    await Promise.resolve();
    expect(readSnapshot()?.folders).toHaveLength(1);
  });

  it("opens the upgrade modal when guest trash is full", async () => {
    const first = typeNewNote("Note 1");
    const second = typeNewNote("Note 2");
    await useNotesStore.getState().deleteNote(first.id);
    await useNotesStore.getState().deleteNote(second.id);
    const third = typeNewNote("Note 3");

    await useNotesStore.getState().deleteNote(third.id);

    const state = useNotesStore.getState();
    expect(state.trashedNotes).toHaveLength(2);
    expect(state.notes).toHaveLength(1);
    expect(state.upgradeModal).toEqual({ reason: "trash" });
  });

  it("opens the general upgrade modal on demand", () => {
    useNotesStore.getState().openUpgradeModal();
    expect(useNotesStore.getState().upgradeModal).toEqual({
      reason: "general",
    });
  });
});

describe("folders and drag & drop moves", () => {
  it("renames folders optimistically and persists the name", async () => {
    const id = (await useNotesStore
      .getState()
      .createFolder(null, "Old")) as string;
    useNotesStore.getState().setRenamingFolderId(null);

    const ok = await useNotesStore.getState().renameFolder(id, "  New  ");
    expect(ok).toBe(true);
    expect(useNotesStore.getState().folders[0].name).toBe("New");

    await Promise.resolve();
    expect(readSnapshot()?.folders).toMatchObject([
      { id, name: "New", parentId: null, depth: 1 },
    ]);

    const emptyResult = await useNotesStore.getState().renameFolder(id, "   ");
    expect(emptyResult).toBe(false);
    expect(useNotesStore.getState().folders[0].name).toBe("New");
  });

  it("moves a root folder to the end without nesting it", async () => {
    await freshStore({
      uid: "user-folder-order",
      email: "order@example.com",
      displayName: null,
    });
    const home = (await useNotesStore
      .getState()
      .createFolder(null, "Home")) as string;
    const work = (await useNotesStore
      .getState()
      .createFolder(null, "Work")) as string;
    const projects = (await useNotesStore
      .getState()
      .createFolder(null, "Projects")) as string;

    await useNotesStore.getState().moveFolder(home, null, null);

    const state = useNotesStore.getState();
    expect(getChildFolders(state.folders, null).map((folder) => folder.id)).toEqual(
      [work, projects, home],
    );
    expect(state.folders.find((folder) => folder.id === home)?.parentId).toBeNull();

    await vi.waitFor(async () => {
      const stored = await ctx.cloudFor("user-folder-order").getFolders();
      expect(
        getChildFolders(stored, null).map((folder) => folder.id),
      ).toEqual([work, projects, home]);
    });
  });

  it("moves notes between root and folders, reorders them and persists", async () => {
    const folderId = (await useNotesStore
      .getState()
      .createFolder(null, "Folder")) as string;
    useNotesStore.getState().setRenamingFolderId(null);
    useNotesStore.getState().selectFolder(null);

    const noteA = typeNewNote("Note A");
    const noteB = typeNewNote("Note B");
    expect(useNotesStore.getState().notes.map((n) => n.id)).toEqual([
      noteA.id,
      noteB.id,
    ]);

    // Drop A on the folder header -> appended inside the folder.
    await useNotesStore.getState().moveNote(noteA.id, folderId);
    let state = useNotesStore.getState();
    expect(
      getNotesInFolder(state.notes, folderId).map((n) => n.id),
    ).toEqual([noteA.id]);
    await Promise.resolve();
    expect(
      readSnapshot()?.notes.find((n) => n.id === noteA.id)?.folderId,
    ).toBe(folderId);

    // Drop B on note A -> moved into the folder right before A.
    await useNotesStore.getState().moveNote(noteB.id, folderId, noteA.id);
    state = useNotesStore.getState();
    const inFolder = getNotesInFolder(state.notes, folderId);
    expect(inFolder.map((n) => n.id)).toEqual([noteB.id, noteA.id]);
    expect(inFolder.map((n) => n.position)).toEqual([0, 1]);
    await Promise.resolve();
    const persisted = readSnapshot();
    expect(
      getNotesInFolder(persisted?.notes ?? [], folderId).map((n) => n.id),
    ).toEqual([noteB.id, noteA.id]);

    // Drop B on the "Outside folders" root zone -> back to root.
    await useNotesStore.getState().moveNote(noteB.id, null);
    state = useNotesStore.getState();
    expect(getNotesInFolder(state.notes, null).map((n) => n.id)).toEqual([
      noteB.id,
    ]);
    // B was the selected note, so the active folder follows it to the root.
    expect(state.selectedFolderId).toBeNull();
  });

  it("deleting a folder with notes moves both to the trash", async () => {
    const folderId = (await useNotesStore
      .getState()
      .createFolder(null, "Temp")) as string;
    useNotesStore.getState().setRenamingFolderId(null);
    useNotesStore.getState().selectFolder(null);
    const rootNote = typeNewNote("Root");

    useNotesStore.getState().selectFolder(folderId);
    const insideNote = typeNewNote("Inside");
    expect(insideNote.folderId).toBe(folderId);

    await useNotesStore.getState().deleteFolder(folderId);

    const state = useNotesStore.getState();
    expect(state.folders).toHaveLength(0);
    expect(state.notes.map((note) => note.id)).toEqual([rootNote.id]);
    expect(state.trashedFolders.map((folder) => folder.id)).toEqual([folderId]);
    expect(state.trashedNotes.map((note) => note.id)).toEqual([insideNote.id]);
    expect(state.selectedNoteId).toBeNull();
    expect(state.selectedFolderId).toBeNull();

    await Promise.resolve();
    expect(readSnapshot()?.folders[0]?.deletedAt).toBeTruthy();
  });

  it("shows the trash limit popup when a folder's notes would overflow it", async () => {
    const first = typeNewNote("Loose");
    await useNotesStore.getState().deleteNote(first.id);
    const folderId = (await useNotesStore
      .getState()
      .createFolder(null, "Full")) as string;
    useNotesStore.getState().setRenamingFolderId(null);
    useNotesStore.getState().selectFolder(folderId);
    typeNewNote("One");
    typeNewNote("Two");

    await useNotesStore.getState().deleteFolder(folderId);

    const state = useNotesStore.getState();
    expect(state.upgradeModal).toEqual({ reason: "trash" });
    expect(state.folders).toHaveLength(1);
    expect(state.trashedNotes).toHaveLength(1);
  });

  it("deleting the selected note selects the next sibling or the folder view", async () => {
    const first = typeNewNote("First");
    const second = typeNewNote("Second");
    useNotesStore.getState().selectNote(first.id);

    await useNotesStore.getState().deleteNote(first.id);
    let state = useNotesStore.getState();
    expect(state.notes.map((n) => n.id)).toEqual([second.id]);
    expect(state.selectedNoteId).toBe(second.id);

    await useNotesStore.getState().deleteNote(second.id);
    state = useNotesStore.getState();
    expect(state.notes).toHaveLength(0);
    expect(state.selectedNoteId).toBeNull();
    expect(state.selectedFolderId).toBeNull();
    await Promise.resolve();
    const stored = readSnapshot()?.notes ?? [];
    expect(stored).toHaveLength(2);
    expect(stored.every((note) => Boolean(note.deletedAt))).toBe(true);
    expect(useNotesStore.getState().trashedNotes).toHaveLength(2);
  });
});

describe("hydration, theme and sidebar", () => {
  it("reloads persisted data and expands existing folders on hydrate", async () => {
    const folderId = (await useNotesStore
      .getState()
      .createFolder(null, "Persistent")) as string;
    useNotesStore.getState().setRenamingFolderId(null);
    const note = typeNewNote("Survives reload");
    await Promise.resolve();

    // Simulate a reload: wipe in-memory state but keep localStorage.
    resetStoreState();
    dataset.theme = "dark";

    await useNotesStore.getState().hydrate();
    const state = useNotesStore.getState();
    expect(state.hydrated).toBe(true);
    expect(state.folders.map((f) => f.id)).toEqual([folderId]);
    expect(state.notes.map((n) => n.id)).toEqual([note.id]);
    expect(state.expandedFolderIds[folderId]).toBe(true);
    expect(state.theme).toBe("dark");
  });

  it("persists the theme and applies it to the document", () => {
    useNotesStore.getState().setTheme("dark");
    expect(useNotesStore.getState().theme).toBe("dark");
    expect(dataset.theme).toBe("dark");
    expect(storage.getItem(THEME_STORAGE_KEY)).toBe("dark");

    useNotesStore.getState().toggleTheme();
    expect(useNotesStore.getState().theme).toBe("light");
    expect(dataset.theme).toBe("light");
    expect(storage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("toggles and persists the sidebar preference", () => {
    expect(useNotesStore.getState().sidebarOpen).toBe(true);

    useNotesStore.getState().toggleSidebar();
    expect(useNotesStore.getState().sidebarOpen).toBe(false);
    expect(storage.getItem(SIDEBAR_STORAGE_KEY)).toBe("false");

    useNotesStore.getState().toggleSidebar();
    expect(useNotesStore.getState().sidebarOpen).toBe(true);
    expect(storage.getItem(SIDEBAR_STORAGE_KEY)).toBe("true");
  });
});

describe("inline formatting and editor text size", () => {
  it("materializes a draft with its marks and saves them separately from content", async () => {
    useNotesStore.getState().startNewNote();
    useNotesStore.getState().updateDraftContent("Note title", [
      { type: "bold", start: 0, end: 4 },
      { type: "highlight", start: 5, end: 10 },
    ]);

    const state = useNotesStore.getState();
    expect(state.draft).toBeNull();
    expect(state.notes).toHaveLength(1);
    expect(state.notes[0]).toMatchObject({
      content: "Note title",
      marks: [
        { type: "bold", start: 0, end: 4 },
        { type: "highlight", start: 5, end: 10 },
      ],
    });

    await Promise.resolve();
    expect(readSnapshot()?.notes[0].marks).toEqual([
      { type: "bold", start: 0, end: 4 },
      { type: "highlight", start: 5, end: 10 },
    ]);
  });

  it("toggles and clears marks on an existing note without changing its plain text", async () => {
    const note = typeNewNote("Note title");
    const store = useNotesStore.getState();

    store.updateNoteContent(note.id, "Note title", [
      { type: "italic", start: 0, end: 4 },
    ]);
    expect(useNotesStore.getState().notes[0]).toMatchObject({
      content: "Note title",
      marks: [{ type: "italic", start: 0, end: 4 }],
    });

    // No marks argument: reconcile existing formatting across the text edit.
    useNotesStore
      .getState()
      .updateNoteContent(note.id, "Note wide title");
    expect(useNotesStore.getState().notes[0]).toMatchObject({
      content: "Note wide title",
      marks: [{ type: "italic", start: 0, end: 4 }],
    });

    // Explicit empty list clears all formatting.
    useNotesStore.getState().updateNoteContent(note.id, "Note wide title", []);
    expect(useNotesStore.getState().notes[0].marks).toEqual([]);

    await Promise.resolve();
    expect(readSnapshot()?.notes[0]).toMatchObject({
      content: "Note wide title",
      marks: [],
    });
  });

  it("clamps incoming marks to the note length", () => {
    const note = typeNewNote("Note title");
    useNotesStore.getState().updateNoteContent(note.id, "Note title", [
      { type: "bold", start: 2, end: 99 },
      { type: "bold", start: 0, end: 3 },
    ]);
    expect(useNotesStore.getState().notes[0].marks).toEqual([
      { type: "bold", start: 0, end: 10 },
    ]);
  });

  it("persists and restores the editor text size preference", async () => {
    expect(useNotesStore.getState().editorTextSize).toBe("md");

    useNotesStore.getState().setEditorTextSize("lg");
    expect(useNotesStore.getState().editorTextSize).toBe("lg");
    expect(storage.getItem(EDITOR_TEXT_SIZE_STORAGE_KEY)).toBe("lg");

    // Simulate reload: preference comes back from localStorage.
    resetStoreState();
    await useNotesStore.getState().hydrate();
    expect(useNotesStore.getState().editorTextSize).toBe("lg");

    // Unknown values fall back to the default size.
    storage.setItem(EDITOR_TEXT_SIZE_STORAGE_KEY, "gigante");
    resetStoreState();
    await useNotesStore.getState().hydrate();
    expect(useNotesStore.getState().editorTextSize).toBe("md");
  });

  it("persists and restores the dictation language preference", async () => {
    expect(useNotesStore.getState().dictationLanguage).toBe("browser");

    useNotesStore.getState().setDictationLanguage("es");
    expect(useNotesStore.getState().dictationLanguage).toBe("es");
    expect(storage.getItem(DICTATION_LANGUAGE_STORAGE_KEY)).toBe("es");

    resetStoreState();
    await useNotesStore.getState().hydrate();
    expect(useNotesStore.getState().dictationLanguage).toBe("es");

    storage.setItem(DICTATION_LANGUAGE_STORAGE_KEY, "fr");
    resetStoreState();
    await useNotesStore.getState().hydrate();
    expect(useNotesStore.getState().dictationLanguage).toBe("browser");
  });
});

describe("cloud accounts and guest migration", () => {
  it("loads the signed-in user's notes from the cloud repository", async () => {
    await freshStore();
    const cloud = ctx.cloudFor("email-uid");
    const folder = await cloud.createFolder("Cloud");
    await cloud.saveNote({ folderId: folder.id, content: "Remote note" });

    void useNotesStore.getState().signInWithEmail("ana@example.com", "secret1");
    await vi.waitFor(() => {
      expect(useNotesStore.getState().authStatus).toBe("authenticated");
      expect(useNotesStore.getState().hydrated).toBe(true);
    });

    const state = useNotesStore.getState();
    expect(state.user?.email).toBe("ana@example.com");
    expect(state.folders.map((f) => f.name)).toEqual(["Cloud"]);
    expect(state.notes.map((n) => n.content)).toEqual(["Remote note"]);
    expect(state.authModalOpen).toBe(false);
    expect(state.authError).toBeNull();
  });

  it("migrates guest data atomically on first sign-in and clears local storage", async () => {
    await freshStore();
    const folderId = (await useNotesStore
      .getState()
      .createFolder(null, "Ideas")) as string;
    useNotesStore.getState().setRenamingFolderId(null);
    useNotesStore.getState().selectFolder(null);
    typeNewNote("Local 1");
    typeNewNote("Local 2");
    expect(readSnapshot()?.notes).toHaveLength(2);

    void useNotesStore.getState().signInWithEmail("ana@example.com", "secret1");
    await vi.waitFor(() => {
      expect(useNotesStore.getState().authStatus).toBe("authenticated");
      expect(useNotesStore.getState().hydrated).toBe(true);
    });

    const state = useNotesStore.getState();
    expect(state.notes.map((n) => n.content)).toEqual(["Local 1", "Local 2"]);
    expect(state.folders.map((f) => f.id)).toEqual([folderId]);
    expect(readSnapshot()).toBeNull();

    const cloud = ctx.cloudFor("email-uid");
    expect((await cloud.getFolders()).map((f) => f.id)).toEqual([folderId]);
    expect((await cloud.getNotes()).map((n) => n.content)).toEqual([
      "Local 1",
      "Local 2",
    ]);
    expect(toast.success).toHaveBeenCalledWith(
      "Your local notes are now synced with your account.",
    );
  });

  it("keeps local guest data untouched when the migration commit fails", async () => {
    await freshStore();
    typeNewNote("Must not be lost");
    expect(readSnapshot()?.notes).toHaveLength(1);

    ctx.driver.failNextCommit = true;
    void useNotesStore.getState().signInWithEmail("ana@example.com", "secret1");
    await vi.waitFor(() => {
      expect(useNotesStore.getState().authStatus).toBe("authenticated");
      expect(useNotesStore.getState().hydrated).toBe(true);
    });

    // The cloud stays empty, while the local copy is still intact for a retry.
    expect(await ctx.cloudFor("email-uid").getNotes()).toEqual([]);
    expect(readSnapshot()?.notes).toHaveLength(1);
    expect(readSnapshot()?.notes[0].content).toBe("Must not be lost");
    expect(toast.error).toHaveBeenCalledWith(
      "Could not migrate your local notes. They were kept in this browser.",
    );
  });

  it("does not overwrite existing cloud notes when signing in with guest data", async () => {
    await freshStore();
    const cloud = ctx.cloudFor("email-uid");
    await cloud.saveNote({ content: "Cloud note" });
    typeNewNote("Local note");

    void useNotesStore.getState().signInWithEmail("ana@example.com", "secret1");
    await vi.waitFor(() => {
      expect(useNotesStore.getState().authStatus).toBe("authenticated");
      expect(useNotesStore.getState().hydrated).toBe(true);
    });

    const state = useNotesStore.getState();
    expect(state.notes.map((n) => n.content)).toEqual(["Cloud note"]);
    expect((await cloud.getNotes()).map((n) => n.content)).toEqual([
      "Cloud note",
    ]);
    // Guest notes remain local until the user chooses what to upload.
    expect(readSnapshot()?.notes).toHaveLength(1);
    expect(state.guestNotesPending).toBe(true);
    expect(state.guestMergePromptOpen).toBe(true);
  });

  it("uploads guest notes that fit and keeps the rest in the browser", async () => {
    await freshStore();
    const cloud = ctx.cloudFor("email-uid");
    for (let i = 0; i < NOTE_LIMITS.ACCOUNT_MAX_FOLDERS; i += 1) {
      await cloud.createFolder(`Folder ${i}`);
    }
    const folderId = (await useNotesStore
      .getState()
      .createFolder(null, "Local")) as string;
    useNotesStore.getState().setRenamingFolderId(null);
    typeNewNote("Local note");

    void useNotesStore.getState().signInWithEmail("ana@example.com", "secret1");
    await vi.waitFor(() => {
      expect(useNotesStore.getState().guestMergePromptOpen).toBe(true);
    });

    await useNotesStore.getState().uploadFittingGuestNotes();

    expect(useNotesStore.getState().guestNotesPending).toBe(true);
    expect(readSnapshot()?.folders.map((folder) => folder.id)).toEqual([folderId]);
    expect(readSnapshot()?.notes.map((note) => note.content)).toEqual([
      "Local note",
    ]);
    expect(toast.info).toHaveBeenCalledWith(
      "Nothing was uploaded. The maximum folder limit was reached. Sign out to see the guest notes in this browser.",
    );
  });

  it("drops guest quotas for authenticated accounts and enforces the account totals", async () => {
    await freshStore({
      uid: "user-1",
      email: "user@example.com",
      displayName: "User",
    });
    expect(useNotesStore.getState().authStatus).toBe("authenticated");

    const folderIds: string[] = [];
    for (let i = 0; i < NOTE_LIMITS.ACCOUNT_MAX_FOLDERS; i += 1) {
      const id = await useNotesStore.getState().createFolder(null, `Folder ${i}`);
      expect(id).toBeTruthy();
      folderIds.push(id as string);
    }
    const extraFolder = await useNotesStore.getState().createFolder(null, "Other");
    expect(extraFolder).toBeNull();
    expect(useNotesStore.getState().upgradeModal).toEqual({ reason: "folders" });
    useNotesStore.getState().closeUpgradeModal();
    useNotesStore.getState().setRenamingFolderId(null);
    useNotesStore.getState().selectFolder(folderIds[0]);

    for (let i = 0; i < NOTE_LIMITS.ACCOUNT_MAX_NOTES; i += 1) {
      typeNewNote(`N${i}`);
    }
    const state = useNotesStore.getState();
    expect(state.notes).toHaveLength(NOTE_LIMITS.ACCOUNT_MAX_NOTES);
    expect(state.upgradeModal).toBeNull();

    useNotesStore.getState().selectFolder(null);
    useNotesStore.getState().startNewNote();
    expect(useNotesStore.getState().draft).toBeNull();
    expect(useNotesStore.getState().upgradeModal).toEqual({ reason: "notes" });
  });

  it("keeps a single copy of a note restored while realtime sync is active", async () => {
    await freshStore({
      uid: "user-restore",
      email: "restore@example.com",
      displayName: null,
    });
    await ctx.driver.set("users/user-restore/notes", "trashed-note", {
      folderId: null,
      content: "Recoverable",
      marks: [],
      position: 0,
      createdAt: "2026-01-01T09:00:00.000Z",
      updatedAt: "2026-01-01T09:00:00.000Z",
      deletedAt: "2026-01-01T09:00:00.000Z",
    });
    await vi.waitFor(() => {
      expect(useNotesStore.getState().trashedNotes).toHaveLength(1);
    });

    await useNotesStore.getState().restoreNote("trashed-note");
    expect(useNotesStore.getState().notes.map((item) => item.id)).toEqual([
      "trashed-note",
    ]);
    expect(useNotesStore.getState().trashedNotes).toHaveLength(0);
  });

  it("persists authenticated changes to the cloud repository", async () => {
    await freshStore({
      uid: "user-2",
      email: "user2@example.com",
      displayName: null,
    });
    const note = typeNewNote("In the cloud");
    await vi.waitFor(async () => {
      expect(await ctx.cloudFor("user-2").getNotes()).toHaveLength(1);
    });
    useNotesStore.getState().updateNoteContent(note.id, "Edited in the cloud");
    await useNotesStore.getState().flushPendingSaves();

    const remote = await ctx.cloudFor("user-2").getNotes();
    expect(remote[0]?.content).toBe("Edited in the cloud");
  });

  it("groups rapid account edits into one cloud write", async () => {
    await freshStore({ uid: "user-batch", email: "b@example.com", displayName: null });
    const note = typeNewNote("A");
    await vi.waitFor(() => {
      expect(ctx.driver.dump("users/user-batch/notes")[note.id]).toBeDefined();
    });
    const write = vi.spyOn(ctx.driver, "set");

    for (const content of ["AB", "ABC", "ABCD"]) {
      useNotesStore.getState().updateNoteContent(note.id, content);
    }
    expect(useNotesStore.getState().notes[0]?.content).toBe("ABCD");
    expect(write).not.toHaveBeenCalled();

    await useNotesStore.getState().flushPendingSaves();
    expect(write).toHaveBeenCalledTimes(1);
    expect(
      (await ctx.cloudFor("user-batch").getNotes()).find((item) => item.id === note.id)
        ?.content,
    ).toBe("ABCD");
    expect(JSON.stringify(ctx.driver.dump("users/user-batch/notes")[note.id])).not.toContain(
      "ABCD",
    );
  });

  it("keeps pending edits when moving, deleting, or signing out", async () => {
    await freshStore({ uid: "user-flush", email: "f@example.com", displayName: null });
    const folderId = (await useNotesStore.getState().createFolder(null, "F")) as string;
    useNotesStore.getState().selectFolder(null);
    const first = typeNewNote("One");
    const second = typeNewNote("Two");
    const stored = () => ctx.driver.dump("users/user-flush/notes");

    useNotesStore.getState().updateNoteContent(first.id, "One edited");
    await useNotesStore.getState().moveNote(first.id, folderId);
    expect(stored()[first.id]).toMatchObject({ enc: 1, folderId });
    expect(
      (await ctx.cloudFor("user-flush").getNotes()).find((item) => item.id === first.id)
        ?.content,
    ).toBe("One edited");

    useNotesStore.getState().updateNoteContent(first.id, "One final");
    await useNotesStore.getState().deleteNote(first.id);
    expect(
      (await ctx.cloudFor("user-flush").getTrashedNotes()).find(
        (item) => item.id === first.id,
      )?.content,
    ).toBe("One final");

    useNotesStore.getState().updateNoteContent(second.id, "Two edited");
    await useNotesStore.getState().signOut();
    expect(
      (await ctx.cloudFor("user-flush").getNotes()).find((item) => item.id === second.id)
        ?.content,
    ).toBe("Two edited");
  });

  it("rolls back a failed grouped save to the last saved content", async () => {
    await freshStore({ uid: "user-fail", email: "x@example.com", displayName: null });
    const note = typeNewNote("Base");
    await vi.waitFor(() => {
      expect(ctx.driver.dump("users/user-fail/notes")[note.id]).toBeDefined();
    });

    useNotesStore.getState().updateNoteContent(note.id, "Base 1");
    useNotesStore.getState().updateNoteContent(note.id, "Base 12");
    ctx.driver.failNextWrite = true;
    await useNotesStore.getState().flushPendingSaves();
    expect(useNotesStore.getState().notes[0]?.content).toBe("Base");
  });

  it("recovers an account edit that was not saved before a reload", async () => {
    const user = { uid: "user-reload", email: "r@example.com", displayName: null };
    await freshStore(user);
    ctx.backend.pendingEdits = new LocalPendingEditJournal(() => storage);
    const note = typeNewNote("Before");
    await vi.waitFor(() => {
      expect(ctx.driver.dump("users/user-reload/notes")[note.id]).toBeDefined();
    });

    useNotesStore.getState().updateNoteContent(note.id, "After");
    // Drop the in-memory timer as a reload would.
    configureNotesBackend(ctx.backend);
    resetStoreState();
    await useNotesStore.getState().hydrate();
    await useNotesStore.getState().flushPendingSaves();

    expect(useNotesStore.getState().notes[0]?.content).toBe("After");
    expect(
      (await ctx.cloudFor("user-reload").getNotes()).find((item) => item.id === note.id)
        ?.content,
    ).toBe("After");
    expect(ctx.backend.pendingEdits.list("user-reload")).toEqual([]);
  });

  it("reports retention events without note content", async () => {
    const events: AnalyticsEvent[] = [];
    ctx.backend.analytics = {
      start: () => undefined,
      identify: () => undefined,
      track: (event) => events.push(event),
    };
    configureNotesBackend(ctx.backend);
    resetStoreState();
    await useNotesStore.getState().hydrate();

    typeNewNote("Secret");
    typeNewNote("Another secret");
    useNotesStore.getState().startNewNote();

    await vi.waitFor(() => {
      expect(events.map((event) => event.name).sort()).toEqual([
        "first_note_written",
        "limit_reached",
      ]);
    });
    expect(JSON.stringify(events)).not.toContain("secreto");
    expect(JSON.stringify(events)).not.toContain("Secret");
  });

  it("applies remote account changes without a manual refresh", async () => {
    await freshStore({
      uid: "user-live",
      email: "live@example.com",
      displayName: "Live User",
    });

    await ctx.driver.set("users/user-live/notes", "remote-note", {
      folderId: null,
      content: "Written on the computer",
      marks: [],
      position: 0,
      createdAt: "2026-01-01T10:00:00.000Z",
      updatedAt: "2026-01-01T10:00:01.000Z",
    });

    await vi.waitFor(() => {
      expect(useNotesStore.getState().notes.map((note) => note.content)).toEqual([
        "Written on the computer",
      ]);
    });
    expect(useNotesStore.getState().syncStatus).toBe("synced");
  });

  it("returns to the local guest repository after signing out", async () => {
    await freshStore({
      uid: "user-3",
      email: "user3@example.com",
      displayName: "User 3",
    });
    typeNewNote("Cloud only");
    await vi.waitFor(async () => {
      expect(await ctx.cloudFor("user-3").getNotes()).toHaveLength(1);
    });

    void useNotesStore.getState().signOut();
    await vi.waitFor(() => {
      expect(useNotesStore.getState().authStatus).toBe("guest");
      expect(useNotesStore.getState().hydrated).toBe(true);
    });

    const state = useNotesStore.getState();
    expect(state.user).toBeNull();
    expect(state.notes).toEqual([]);
    expect(readSnapshot()).toBeNull();
  });

  it("rejects sign-up values that are not email addresses", async () => {
    await freshStore();
    useNotesStore.getState().openAuthModal("signup");
    await useNotesStore
      .getState()
      .signUpWithEmail("ana@localhost", "secret12");

    expect(useNotesStore.getState().authStatus).toBe("guest");
    expect(useNotesStore.getState().authError).toBe(
      "Enter a valid email address. University, work, and personal addresses are accepted.",
    );
  });

  it("rejects a new password that is too short or missing a number", async () => {
    await freshStore();
    useNotesStore.getState().openAuthModal("signup");
    await useNotesStore
      .getState()
      .signUpWithEmail("ana@gmail.com", "secreto");

    expect(useNotesStore.getState().authStatus).toBe("guest");
    expect(useNotesStore.getState().authError).toBe(
      "Use at least 8 characters, including a letter and a number.",
    );
  });

  it("paints cached account notes before the server library returns", async () => {
    await freshStore();
    const cloud = ctx.cloudFor("email-uid");
    await cloud.saveNote({ content: "Cached note" });

    let releaseList: () => void = () => undefined;
    const listGate = new Promise<void>((resolve) => {
      releaseList = resolve;
    });
    const originalList = ctx.driver.list.bind(ctx.driver);
    ctx.driver.list = async (path) => {
      await listGate;
      return originalList(path);
    };

    void useNotesStore.getState().signInWithEmail("ana@example.com", "secret1");
    await vi.waitFor(() => {
      expect(useNotesStore.getState().hydrated).toBe(true);
      expect(useNotesStore.getState().authStatus).toBe("authenticated");
      expect(useNotesStore.getState().notes.map((note) => note.content)).toEqual([
        "Cached note",
      ]);
    });

    releaseList();
    await vi.waitFor(() => {
      expect(useNotesStore.getState().notes.map((note) => note.content)).toEqual([
        "Cached note",
      ]);
    });
  });

  it("waits for the server when the account cache is empty", async () => {
    await freshStore();

    let releaseList: () => void = () => undefined;
    const listGate = new Promise<void>((resolve) => {
      releaseList = resolve;
    });
    const originalList = ctx.driver.list.bind(ctx.driver);
    ctx.driver.list = async (path) => {
      await listGate;
      return originalList(path);
    };

    void useNotesStore.getState().signInWithEmail("ana@example.com", "secret1");
    await vi.waitFor(() => {
      expect(useNotesStore.getState().hydrated).toBe(false);
    });
    expect(useNotesStore.getState().authStatus).not.toBe("authenticated");

    releaseList();
    await vi.waitFor(() => {
      expect(useNotesStore.getState().hydrated).toBe(true);
      expect(useNotesStore.getState().authStatus).toBe("authenticated");
    });
  });

  it("shows cached notes before the inactivity check finishes", async () => {
    await freshStore();
    const cloud = ctx.cloudFor("email-uid");
    await cloud.saveNote({ content: "Still here" });

    const activity = ctx.backend.accountActivity;
    if (!activity) throw new Error("Expected account activity");
    let releaseActivity: () => void = () => undefined;
    const activityGate = new Promise<void>((resolve) => {
      releaseActivity = resolve;
    });
    const originalInspect = activity.inspectAndRecord.bind(activity);
    let activityStarted = false;
    activity.inspectAndRecord = async (userId, now, email) => {
      activityStarted = true;
      await activityGate;
      return originalInspect(userId, now, email);
    };

    void useNotesStore.getState().signInWithEmail("ana@example.com", "secret1");
    await vi.waitFor(() => {
      expect(useNotesStore.getState().hydrated).toBe(true);
      expect(useNotesStore.getState().notes.map((note) => note.content)).toEqual([
        "Still here",
      ]);
      expect(activityStarted).toBe(true);
    });
    expect(useNotesStore.getState().authStatus).toBe("authenticated");

    releaseActivity();
    await vi.waitFor(() => {
      expect(useNotesStore.getState().authStatus).toBe("authenticated");
    });
  });

  it("keeps the admin check off the first paint", async () => {
    await freshStore();
    const cloud = ctx.cloudFor("email-uid");
    await cloud.saveNote({ content: "Admin note" });

    let releaseAdmin: () => void = () => undefined;
    const adminGate = new Promise<void>((resolve) => {
      releaseAdmin = resolve;
    });
    ctx.backend.adminAccounts = {
      isAdmin: async () => {
        await adminGate;
        return true;
      },
      listInactive: async () => [],
      deleteAccountData: async () => undefined,
    };

    void useNotesStore.getState().signInWithEmail("ana@example.com", "secret1");
    await vi.waitFor(() => {
      expect(useNotesStore.getState().hydrated).toBe(true);
      expect(useNotesStore.getState().notes.map((note) => note.content)).toEqual([
        "Admin note",
      ]);
    });
    expect(useNotesStore.getState().adminReady).toBe(false);
    expect(useNotesStore.getState().isAdmin).toBe(false);

    releaseAdmin();
    await vi.waitFor(() => {
      expect(useNotesStore.getState().adminReady).toBe(true);
      expect(useNotesStore.getState().isAdmin).toBe(true);
    });
  });

  it("asks before deleting an account that has been inactive for 12 months", async () => {
    await freshStore();
    await ctx.driver.set("accountProfiles", "email-uid", {
      email: "ana@example.com",
      createdAt: "2024-01-01T00:00:00.000Z",
      lastActiveAt: "2024-12-01T00:00:00.000Z",
    });
    await ctx.driver.set("users/email-uid/notes", "old", {
      folderId: null,
      content: "Old note",
      marks: [],
      position: 0,
      createdAt: "2024-12-01T00:00:00.000Z",
      updatedAt: "2024-12-01T00:00:00.000Z",
    });

    void useNotesStore.getState().signInWithEmail("ana@example.com", "secret1");
    await vi.waitFor(() => {
      expect(useNotesStore.getState().inactivityStatus).toBe("expired");
      expect(useNotesStore.getState().authStatus).toBe("authenticated");
    });

    expect(ctx.driver.dump("users/email-uid/notes").old).toBeDefined();

    await useNotesStore.getState().keepInactiveAccount();
    expect(useNotesStore.getState().inactivityStatus).toBeNull();
  });

  it("shows auth errors and keeps the modal open for retry", async () => {
    await freshStore();
    useNotesStore.getState().openAuthModal("signin");
    expect(useNotesStore.getState().authModalOpen).toBe(true);

    ctx.auth.failNext(new Error("Incorrect email or password."));
    await useNotesStore
      .getState()
      .signInWithEmail("ana@example.com", "wrong-password");

    const state = useNotesStore.getState();
    expect(state.authModalOpen).toBe(true);
    expect(state.authBusy).toBe(false);
    expect(state.authError).toBe("Incorrect email or password.");
    expect(state.authStatus).toBe("guest");
  });

  it("sends a password reset email and keeps the dialog open", async () => {
    await freshStore();
    useNotesStore.getState().openAuthModal("reset");

    await useNotesStore.getState().sendPasswordReset("  ana@gmail.com  ");

    const state = useNotesStore.getState();
    expect(state.authModalOpen).toBe(true);
    expect(state.authModalMode).toBe("reset");
    expect(state.authBusy).toBe(false);
    expect(state.authError).toBeNull();
    expect(state.authNotice).toBe(
      "If an account exists for that email, we sent a reset link.",
    );
    expect(state.authStatus).toBe("guest");
    expect(ctx.auth.lastResetEmail()).toBe("ana@gmail.com");
  });

  it("rejects a password reset without a valid email", async () => {
    await freshStore();
    useNotesStore.getState().openAuthModal("reset");
    await useNotesStore.getState().sendPasswordReset("not-an-email");

    const state = useNotesStore.getState();
    expect(state.authNotice).toBeNull();
    expect(state.authError).toBe("The email address is not valid.");
    expect(ctx.auth.lastResetEmail()).toBeNull();
  });

  it("shows password reset errors and keeps the modal open for retry", async () => {
    await freshStore();
    useNotesStore.getState().openAuthModal("reset");
    ctx.auth.failNext(new Error("Too many attempts. Wait a few minutes and try again."));
    await useNotesStore.getState().sendPasswordReset("ana@gmail.com");

    const state = useNotesStore.getState();
    expect(state.authModalOpen).toBe(true);
    expect(state.authBusy).toBe(false);
    expect(state.authNotice).toBeNull();
    expect(state.authError).toBe(
      "Too many attempts. Wait a few minutes and try again.",
    );
  });

  it("opens the real auth dialog from the guest upgrade flow", async () => {
    await freshStore();
    useNotesStore.getState().openUpgradeModal("notes");
    useNotesStore.getState().openAuthModal("signup");

    const state = useNotesStore.getState();
    expect(state.upgradeModal).toBeNull();
    expect(state.authModalOpen).toBe(true);
    expect(state.authModalMode).toBe("signup");
  });

  it("keeps guest notes local until a new password account confirms its email", async () => {
    await freshStore();
    typeNewNote("Guest note");
    expect(readSnapshot()?.notes).toHaveLength(1);

    await useNotesStore
      .getState()
      .signUpWithEmail("ana@gmail.com", "secret12");
    await vi.waitFor(() => {
      expect(useNotesStore.getState().authStatus).toBe("unverified");
      expect(useNotesStore.getState().hydrated).toBe(true);
    });

    expect(useNotesStore.getState().user?.email).toBe("ana@gmail.com");
    expect(useNotesStore.getState().notes.map((note) => note.content)).toEqual([
      "Guest note",
    ]);
    expect(readSnapshot()?.notes).toHaveLength(1);
    expect(await ctx.cloudFor("signup-uid").getNotes()).toEqual([]);
    expect(ctx.auth.verificationSends()).toBe(1);

    ctx.auth.markEmailVerified();
    await vi.waitFor(() => {
      expect(useNotesStore.getState().authStatus).toBe("authenticated");
      expect(useNotesStore.getState().hydrated).toBe(true);
    });

    expect(useNotesStore.getState().notes.map((note) => note.content)).toEqual([
      "Guest note",
    ]);
    expect(readSnapshot()).toBeNull();
    expect(
      (await ctx.cloudFor("signup-uid").getNotes()).map((note) => note.content),
    ).toEqual(["Guest note"]);
  });

  it("does not load cloud notes for a signed-in account whose email is still unverified", async () => {
    await freshStore();
    await ctx.cloudFor("email-uid").saveNote({ content: "Account note" });
    ctx.auth.setNextSignInVerified(false);

    void useNotesStore.getState().signInWithEmail("ana@example.com", "secret1");
    await vi.waitFor(() => {
      expect(useNotesStore.getState().authStatus).toBe("unverified");
      expect(useNotesStore.getState().hydrated).toBe(true);
    });

    expect(useNotesStore.getState().notes).toEqual([]);
    expect(useNotesStore.getState().user?.emailVerified).toBe(false);

    await useNotesStore.getState().confirmEmailVerification();
    expect(useNotesStore.getState().authStatus).toBe("unverified");
    expect(useNotesStore.getState().authNotice).toBe(
      "That email is not confirmed yet. Open the link in the message, then try again.",
    );

    ctx.auth.markEmailVerified();
    await vi.waitFor(() => {
      expect(useNotesStore.getState().authStatus).toBe("authenticated");
      expect(useNotesStore.getState().hydrated).toBe(true);
    });
    expect(useNotesStore.getState().notes.map((note) => note.content)).toEqual([
      "Account note",
    ]);
  });

  it("resends the confirmation link and can sign out of an unverified session", async () => {
    await freshStore();
    typeNewNote("Stays local");
    await useNotesStore
      .getState()
      .signUpWithEmail("ana@gmail.com", "secret12");
    await vi.waitFor(() => {
      expect(useNotesStore.getState().authStatus).toBe("unverified");
    });

    await useNotesStore.getState().resendVerificationEmail();
    expect(ctx.auth.verificationSends()).toBe(2);
    expect(useNotesStore.getState().authNotice).toBe(
      "If the account still needs confirmation, we sent another link.",
    );

    await useNotesStore.getState().signOut();
    await vi.waitFor(() => {
      expect(useNotesStore.getState().authStatus).toBe("guest");
      expect(useNotesStore.getState().hydrated).toBe(true);
    });
    expect(useNotesStore.getState().notes.map((note) => note.content)).toEqual([
      "Stays local",
    ]);
    expect(readSnapshot()?.notes).toHaveLength(1);
  });
});

describe("home, last note, pin, and content cap", () => {
  it("returns to the empty home view from goHome", () => {
    const note = typeNewNote("Open me");
    expect(useNotesStore.getState().selectedNoteId).toBe(note.id);

    useNotesStore.getState().goHome();

    const state = useNotesStore.getState();
    expect(state.selectedNoteId).toBeNull();
    expect(state.selectedFolderId).toBeNull();
    expect(state.draft).toBeNull();
  });

  it("reopens the last note on hydrate only when the setting is on", async () => {
    const note = typeNewNote("Remember me");
    await Promise.resolve();
    useNotesStore.getState().setRememberLastNote(true);
    expect(storage.getItem(REMEMBER_LAST_NOTE_STORAGE_KEY)).toBe("true");
    expect(storage.getItem(LAST_NOTE_STORAGE_KEY)).toBe(note.id);

    resetStoreState();
    await useNotesStore.getState().hydrate();
    expect(useNotesStore.getState().selectedNoteId).toBe(note.id);

    useNotesStore.getState().setRememberLastNote(false);
    resetStoreState();
    await useNotesStore.getState().hydrate();
    expect(useNotesStore.getState().selectedNoteId).toBeNull();
  });

  it("remembers the last note by default when nothing is saved", async () => {
    const note = typeNewNote("Default remember");
    await Promise.resolve();
    storage.removeItem(REMEMBER_LAST_NOTE_STORAGE_KEY);
    expect(storage.getItem(LAST_NOTE_STORAGE_KEY)).toBe(note.id);

    resetStoreState();
    await useNotesStore.getState().hydrate();
    expect(useNotesStore.getState().rememberLastNote).toBe(true);
    expect(useNotesStore.getState().selectedNoteId).toBe(note.id);
  });

  it("pins a note and truncates content past the cap", async () => {
    const note = typeNewNote("Pin me");
    await useNotesStore.getState().toggleNotePin(note.id);
    expect(useNotesStore.getState().notes[0]?.pinned).toBe(true);

    useNotesStore
      .getState()
      .updateNoteContent(note.id, "x".repeat(20_050));
    expect(useNotesStore.getState().notes[0]?.content).toHaveLength(20_000);
  });
});

describe("encrypted note vault", () => {
  it("keeps a verified account locked until the vault is created", async () => {
    await freshStore(
      { uid: "vault-uid", email: "vault@example.com", displayName: "Vault" },
      { withVault: true },
    );

    expect(useNotesStore.getState().authStatus).toBe("locked");
    expect(useNotesStore.getState().vaultMode).toBe("setup");
    expect(useNotesStore.getState().notes).toEqual([]);

    await useNotesStore.getState().startVaultSetup("secret12", "secret12");
    const recoveryKey = useNotesStore.getState().vaultRecoveryKey;
    expect(recoveryKey).toBeTruthy();
    expect(ctx.driver.dump("users/vault-uid/vault")).toEqual({});

    await useNotesStore.getState().confirmVaultRecovery();
    await vi.waitFor(() => {
      expect(useNotesStore.getState().authStatus).toBe("authenticated");
    });

    typeNewNote("Hidden body");
    await vi.waitFor(() => {
      expect(Object.keys(ctx.driver.dump("users/vault-uid/notes"))).toHaveLength(1);
    });
    const stored = Object.values(ctx.driver.dump("users/vault-uid/notes"))[0];
    expect(stored).toMatchObject({ enc: 1 });
    expect(JSON.stringify(stored)).not.toContain("Hidden body");
  });

  it("unlocks an existing vault with the passphrase", async () => {
    await freshStore(
      { uid: "vault-uid", email: "vault@example.com", displayName: "Vault" },
      { withVault: true },
    );
    await useNotesStore.getState().startVaultSetup("secret12", "secret12");
    await useNotesStore.getState().confirmVaultRecovery();
    await vi.waitFor(() => {
      expect(useNotesStore.getState().authStatus).toBe("authenticated");
    });
    typeNewNote("Keep me");
    await vi.waitFor(() => {
      expect(Object.keys(ctx.driver.dump("users/vault-uid/notes"))).toHaveLength(1);
    });

    await ctx.device?.clear("vault-uid");
    ctx.vault?.lock();
    await useNotesStore.getState().signOut();
    await vi.waitFor(() => {
      expect(useNotesStore.getState().authStatus).toBe("guest");
    });

    ctx.auth.setUser({
      uid: "vault-uid",
      email: "vault@example.com",
      displayName: "Vault",
      emailVerified: true,
    });
    await vi.waitFor(() => {
      expect(useNotesStore.getState().authStatus).toBe("locked");
      expect(useNotesStore.getState().vaultMode).toBe("unlock");
    });

    await useNotesStore.getState().unlockVault("secret12");
    await vi.waitFor(() => {
      expect(useNotesStore.getState().authStatus).toBe("authenticated");
    });
    expect(useNotesStore.getState().notes.map((note) => note.content)).toEqual([
      "Keep me",
    ]);
  });
});

describe("share links", () => {
  it("creates a read-only share and a note from that copy", async () => {
    await freshStore({
      uid: "email-uid",
      email: "ana@example.com",
      displayName: "Ana",
    });
    await vi.waitFor(() => {
      expect(useNotesStore.getState().authStatus).toBe("authenticated");
    });
    const note = typeNewNote("Shared idea");
    useNotesStore.getState().selectNote(note.id);

    const url = await useNotesStore.getState().shareSelectedNote();
    expect(url).toMatch(/^https?:\/\/.+\/s\/.+/);
    const shareId = url?.split("/s/")[1]?.split("#")[0] ?? "";
    const key = readShareKeyFromHash(url?.slice(url.indexOf("#")) ?? "");
    expect(shareId).toBeTruthy();
    expect(key).toBeTruthy();

    const shared = await useNotesStore
      .getState()
      .loadSharedNote(shareId, key as Uint8Array);
    expect(shared?.content).toBe("Shared idea");

    await useNotesStore.getState().signOut();
    await vi.waitFor(() => {
      expect(useNotesStore.getState().authStatus).toBe("guest");
    });
    expect(
      useNotesStore.getState().createNoteFromShared(shared?.content ?? "", shared?.marks ?? []),
    ).toBe(true);
    expect(useNotesStore.getState().notes.map((item) => item.content)).toEqual([
      "Shared idea",
    ]);
  });
});

describe("privacy notice", () => {
  it("opens on the first visit and stays closed after it is dismissed", async () => {
    expect(useNotesStore.getState().privacyNoticeOpen).toBe(true);
    useNotesStore.getState().dismissPrivacyNotice();
    expect(useNotesStore.getState().privacyNoticeOpen).toBe(false);
    expect(storage.getItem("mynotes:privacy-notice-seen")).toBe("true");

    resetStoreState();
    await useNotesStore.getState().hydrate();
    expect(useNotesStore.getState().privacyNoticeOpen).toBe(false);
  });
});
