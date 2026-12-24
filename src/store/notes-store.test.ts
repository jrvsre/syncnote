import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    info: vi.fn(),
    success: vi.fn(),
  },
}));

import {
  GUEST_STORAGE_KEY,
  type StorageLike,
} from "@/data/LocalGuestRepository";
import { getNotesInFolder } from "@/domain/notes";
import type { Note } from "@/domain/notes";
import {
  SIDEBAR_STORAGE_KEY,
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

function readSnapshot(): { folders: unknown[]; notes: Note[] } | null {
  const raw = storage.getItem(GUEST_STORAGE_KEY);
  return raw ? (JSON.parse(raw) as { folders: unknown[]; notes: Note[] }) : null;
}

async function freshStore() {
  installBrowserStubs();
  dataset.theme = "light";
  style.colorScheme = "light";
  storage.clear();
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
    upgradeModal: null,
    renamingFolderId: null,
  });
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
    expect(state.draft).toEqual({ folderId: null, content: "" });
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

  it("persists the note as soon as real text is written and lists it", async () => {
    useNotesStore.getState().startNewNote();
    useNotesStore.getState().updateDraftContent("Mi primera idea");

    const state = useNotesStore.getState();
    expect(state.draft).toBeNull();
    expect(state.notes).toHaveLength(1);
    expect(state.notes[0]).toMatchObject({
      content: "Mi primera idea",
      folderId: null,
      position: 0,
    });
    expect(state.selectedNoteId).toBe(state.notes[0].id);

    await Promise.resolve();
    const persisted = readSnapshot();
    expect(persisted?.notes).toHaveLength(1);
    expect(persisted?.notes[0].content).toBe("Mi primera idea");
  });

  it("purges a blank draft when navigating to another existing note", () => {
    const first = typeNewNote("Nota existente");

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

    const note = typeNewNote("Dentro de la carpeta");
    expect(note.folderId).toBe(folderId);
    expect(useNotesStore.getState().draft).toBeNull();
    expect(getNotesInFolder(useNotesStore.getState().notes, folderId)).toHaveLength(1);
  });
});

describe("guest quotas", () => {
  it("opens the upgrade modal instead of creating a 3rd note", async () => {
    typeNewNote("Nota 1");
    typeNewNote("Nota 2");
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
      .createFolder(null, "Vieja")) as string;
    useNotesStore.getState().setRenamingFolderId(null);

    const ok = await useNotesStore.getState().renameFolder(id, "  Nueva  ");
    expect(ok).toBe(true);
    expect(useNotesStore.getState().folders[0].name).toBe("Nueva");

    await Promise.resolve();
    expect(readSnapshot()?.folders).toMatchObject([
      { id, name: "Nueva", parentId: null, depth: 1 },
    ]);

    const emptyResult = await useNotesStore.getState().renameFolder(id, "   ");
    expect(emptyResult).toBe(false);
    expect(useNotesStore.getState().folders[0].name).toBe("Nueva");
  });

  it("moves notes between root and folders, reorders them and persists", async () => {
    const folderId = (await useNotesStore
      .getState()
      .createFolder(null, "Carpeta")) as string;
    useNotesStore.getState().setRenamingFolderId(null);
    useNotesStore.getState().selectFolder(null);

    const noteA = typeNewNote("Nota A");
    const noteB = typeNewNote("Nota B");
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

    // Drop B on the "Sin carpeta" root zone -> back to root.
    await useNotesStore.getState().moveNote(noteB.id, null);
    state = useNotesStore.getState();
    expect(getNotesInFolder(state.notes, null).map((n) => n.id)).toEqual([
      noteB.id,
    ]);
    // B was the selected note, so the active folder follows it to the root.
    expect(state.selectedFolderId).toBeNull();
  });

  it("deleting a folder removes it and preserves its notes at the root", async () => {
    const folderId = (await useNotesStore
      .getState()
      .createFolder(null, "Temporal")) as string;
    useNotesStore.getState().setRenamingFolderId(null);
    useNotesStore.getState().selectFolder(null);
    const rootNote = typeNewNote("Raíz");

    useNotesStore.getState().selectFolder(folderId);
    const insideNote = typeNewNote("Dentro");
    expect(insideNote.folderId).toBe(folderId);

    await useNotesStore.getState().deleteFolder(folderId);

    const state = useNotesStore.getState();
    expect(state.folders).toHaveLength(0);
    expect(state.notes).toHaveLength(2);
    expect(state.selectedNoteId).toBe(insideNote.id);
    expect(state.selectedFolderId).toBeNull();

    const rootNotes = getNotesInFolder(state.notes, null);
    expect(rootNotes.map((n) => n.id)).toEqual([rootNote.id, insideNote.id]);

    await Promise.resolve();
    expect(readSnapshot()?.folders).toEqual([]);
    expect(readSnapshot()?.notes.every((n) => n.folderId === null)).toBe(true);
  });

  it("deleting the selected note selects the next sibling or the folder view", async () => {
    const first = typeNewNote("Primera");
    const second = typeNewNote("Segunda");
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
    expect(readSnapshot()?.notes).toEqual([]);
  });
});

describe("hydration, theme and sidebar", () => {
  it("reloads persisted data and expands existing folders on hydrate", async () => {
    const folderId = (await useNotesStore
      .getState()
      .createFolder(null, "Persistente")) as string;
    useNotesStore.getState().setRenamingFolderId(null);
    const note = typeNewNote("Sobrevive al recargo");
    await Promise.resolve();

    // Simulate a reload: wipe in-memory state but keep localStorage.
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
      upgradeModal: null,
      renamingFolderId: null,
    });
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
