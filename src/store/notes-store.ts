"use client";

import { toast } from "sonner";
import { create } from "zustand";

import { getLocalGuestRepository } from "@/data/LocalGuestRepository";
import {
  applyFolderDeletion,
  createClientId,
  getFolderPath,
  getNotesInFolder,
  isDomainRuleError,
  moveNoteInList,
  nextNotePosition,
  NOTE_LIMITS,
  validateCreateFolder,
  validateFolderName,
  validateMoveNote,
  validateNewNote,
} from "@/domain/notes";
import type {
  EphemeralDraft,
  Folder,
  Note,
  RuleErrorCode,
  Theme,
  UpgradeReason,
} from "@/domain/notes";

export const THEME_STORAGE_KEY = "mynotes:theme";
export const SIDEBAR_STORAGE_KEY = "mynotes:sidebar";

export interface NotesState {
  hydrated: boolean;
  folders: Folder[];
  notes: Note[];
  selectedNoteId: string | null;
  selectedFolderId: string | null;
  draft: EphemeralDraft | null;
  expandedFolderIds: Record<string, boolean>;
  sidebarOpen: boolean;
  theme: Theme;
  upgradeModal: { reason: UpgradeReason } | null;
  /** Folder currently showing its inline rename input in the sidebar. */
  renamingFolderId: string | null;

  hydrate: () => Promise<void>;
  toggleSidebar: () => void;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  setRenamingFolderId: (folderId: string | null) => void;

  toggleFolderExpanded: (folderId: string, expanded?: boolean) => void;
  selectFolder: (folderId: string | null) => void;
  selectNote: (noteId: string) => void;

  /** FAB "+": creates an in-memory blank buffer without touching storage. */
  startNewNote: () => void;
  updateDraftContent: (content: string) => void;
  updateNoteContent: (noteId: string, content: string) => void;
  deleteNote: (noteId: string) => Promise<void>;

  createFolder: (parentId: string | null, name?: string) => Promise<string | null>;
  renameFolder: (folderId: string, name: string) => Promise<boolean>;
  deleteFolder: (folderId: string) => Promise<void>;

  /** Drag & drop: move to `targetFolderId` and optionally insert before a note. */
  moveNote: (
    noteId: string,
    targetFolderId: string | null,
    targetNoteId?: string | null,
  ) => Promise<void>;

  archiveEmptyDraft: () => void;
  openUpgradeModal: (reason?: UpgradeReason) => void;
  closeUpgradeModal: () => void;
}

let hydrationPromise: Promise<void> | null = null;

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

function applyThemeToDocument(theme: Theme): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
}

function ruleFailureToUi(
  code: RuleErrorCode,
  message: string,
): { upgradeReason?: UpgradeReason; toastMessage?: string } {
  if (code === "GUEST_FOLDER_LIMIT") return { upgradeReason: "folders" };
  if (code === "GUEST_NOTE_LIMIT") return { upgradeReason: "notes" };
  return { toastMessage: message };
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

export const useNotesStore = create<NotesState>()((set, get) => ({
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

  /* ------------------------------ lifecycle ------------------------------ */

  hydrate: () => {
    if (get().hydrated) return Promise.resolve();
    if (hydrationPromise) return hydrationPromise;

    hydrationPromise = (async () => {
      const repo = getLocalGuestRepository();
      try {
        const [folders, notes] = await Promise.all([
          repo.getFolders(),
          repo.getNotes(),
        ]);

        const theme: Theme =
          typeof document !== "undefined" &&
          document.documentElement.dataset.theme === "dark"
            ? "dark"
            : "light";

        const expandedFolderIds: Record<string, boolean> = {};
        for (const folder of folders) expandedFolderIds[folder.id] = true;

        set({
          folders,
          notes,
          expandedFolderIds,
          theme,
          sidebarOpen: readSidebarPreference(),
          hydrated: true,
        });
      } catch {
        console.error("No se pudieron cargar las notas locales.");
        toast.error("No se pudieron cargar las notas locales.");
        set({ hydrated: true });
      }
    })().finally(() => {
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
    if (draft && draft.content.trim().length === 0) {
      set({ draft: null });
    }
  },

  selectFolder: (folderId) => {
    const state = get();
    if (folderId !== null && !state.folders.some((f) => f.id === folderId)) {
      return;
    }
    // Blank draft is discarded before navigating anywhere else.
    const draft =
      state.draft && state.draft.content.trim().length > 0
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

    const draft =
      state.draft && state.draft.content.trim().length > 0
        ? state.draft
        : null;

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

  /* -------------------------------- notes -------------------------------- */

  startNewNote: () => {
    const state = get();

    // Clicking "+" with a blank draft already open just focuses that buffer.
    if (state.draft && state.draft.content.trim().length === 0) {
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
      isGuest: true,
    });

    if (!rule.ok) {
      const ui = ruleFailureToUi(rule.code, rule.message);
      if (ui.upgradeReason) {
        set({ upgradeModal: { reason: ui.upgradeReason } });
      } else if (ui.toastMessage) {
        toast.error(ui.toastMessage);
      }
      return;
    }

    set({
      draft: { folderId: targetFolderId, content: "" },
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

  updateDraftContent: (content) => {
    const state = get();
    const draft = state.draft;
    if (!draft) return;

    // Keep the buffer in memory while there is no real text yet.
    if (content.trim().length === 0) {
      set({ draft: { ...draft, content } });
      return;
    }

    // First real text: validate again, then materialize the note optimistically.
    const rule = validateNewNote({
      folders: state.folders,
      notes: state.notes,
      folderId: draft.folderId,
      isGuest: true,
    });

    if (!rule.ok) {
      const ui = ruleFailureToUi(rule.code, rule.message);
      set({ draft: { ...draft, content } });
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
      position: nextNotePosition(state.notes, draft.folderId),
      createdAt: timestamp,
      updatedAt: timestamp,
    };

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

    const repo = getLocalGuestRepository();
    repo.saveNote(note).catch((error: unknown) => {
      const current = get();
      const currentDraftContent =
        current.notes.find((item) => item.id === note.id)?.content ?? content;
      set({
        notes: current.notes.filter((item) => item.id !== note.id),
        selectedNoteId: null,
        selectedFolderId: note.folderId,
        draft: { folderId: note.folderId, content: currentDraftContent },
      });
      if (isDomainRuleError(error)) {
        if (error.code === "GUEST_NOTE_LIMIT") {
          set({ upgradeModal: { reason: "notes" } });
          return;
        }
        if (error.code === "GUEST_FOLDER_LIMIT") {
          set({ upgradeModal: { reason: "folders" } });
          return;
        }
      }
      toast.error("No se pudo guardar la nota en este navegador.");
    });
  },

  updateNoteContent: (noteId, content) => {
    const state = get();
    const existing = state.notes.find((note) => note.id === noteId);
    if (!existing) return;

    const timestamp = new Date().toISOString();
    const updated: Note = { ...existing, content, updatedAt: timestamp };

    set({
      notes: state.notes.map((note) =>
        note.id === noteId ? updated : note,
      ),
    });

    getLocalGuestRepository()
      .saveNote({
        id: noteId,
        content,
      })
      .catch((error: unknown) => {
        const current = get();
        const currentNote = current.notes.find((note) => note.id === noteId);
        // Only roll back if the user has not typed something newer meanwhile.
        if (currentNote && currentNote.content === content) {
          set({
            notes: current.notes.map((note) =>
              note.id === noteId
                ? { ...note, content: existing.content, updatedAt: existing.updatedAt }
                : note,
            ),
          });
        }
        if (isDomainRuleError(error)) {
          toast.error(error.message);
        } else {
          toast.error(
            "No se pudo guardar el cambio. Se restauró la última versión guardada.",
          );
        }
      });
  },

  deleteNote: async (noteId) => {
    const state = get();
    const note = state.notes.find((item) => item.id === noteId);
    if (!note) return;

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

    const previous = {
      notes: state.notes,
      selectedNoteId: state.selectedNoteId,
      selectedFolderId: state.selectedFolderId,
    };

    set({
      notes: state.notes.filter((item) => item.id !== noteId),
      selectedNoteId: nextSelected,
      selectedFolderId: nextFolderId,
      draft: state.draft,
    });

    try {
      await getLocalGuestRepository().deleteNote(noteId);
    } catch {
      set(previous);
      toast.error("No se pudo eliminar la nota. Inténtalo de nuevo.");
    }
  },

  /* ------------------------------- folders ------------------------------- */

  createFolder: async (parentId, name = "Nueva carpeta") => {
    const state = get();
    const trimmedName = name.trim();

    const nameCheck = validateFolderName(trimmedName);
    if (!nameCheck.ok) {
      toast.error(nameCheck.message);
      return null;
    }

    const rule = validateCreateFolder({
      folders: state.folders,
      name: trimmedName,
      parentId,
      isGuest: true,
    });

    if (!rule.ok) {
      const ui = ruleFailureToUi(rule.code, rule.message);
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
        state.draft && state.draft.content.trim().length > 0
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
      await getLocalGuestRepository().createFolder(
        trimmedName,
        parentId,
        folder.id,
      );
      return folder.id;
    } catch (error: unknown) {
      set(previous);
      if (isDomainRuleError(error)) {
        if (error.code === "GUEST_FOLDER_LIMIT") {
          set({ upgradeModal: { reason: "folders" } });
        } else if (error.code === "GUEST_NOTE_LIMIT") {
          set({ upgradeModal: { reason: "notes" } });
        } else {
          toast.error(error.message);
        }
      } else {
        toast.error("No se pudo crear la carpeta. Inténtalo de nuevo.");
      }
      return null;
    }
  },

  renameFolder: async (folderId, name) => {
    const state = get();
    const existing = state.folders.find((folder) => folder.id === folderId);
    if (!existing) return false;

    const nameCheck = validateFolderName(name);
    if (!nameCheck.ok) {
      toast.error(nameCheck.message);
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
      await getLocalGuestRepository().renameFolder(folderId, trimmed);
      return true;
    } catch (error: unknown) {
      set({ folders: previousFolders });
      toast.error(
        isDomainRuleError(error)
          ? error.message
          : "No se pudo renombrar la carpeta. Inténtalo de nuevo.",
      );
      return false;
    }
  },

  deleteFolder: async (folderId) => {
    const state = get();
    const existing = state.folders.find((folder) => folder.id === folderId);
    if (!existing) return;

    const now = new Date().toISOString();
    const result = applyFolderDeletion(
      state.folders,
      state.notes,
      folderId,
      now,
    );
    const removed = new Set(result.deletedFolderIds);

    // Notes are never deleted with a folder (they move to the root), so the
    // selected note stays selected; only the selected folder may disappear.
    const nextSelectedNoteId = state.selectedNoteId;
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
      selectedNoteId: state.selectedNoteId,
      selectedFolderId: state.selectedFolderId,
      draft: state.draft,
      expandedFolderIds: state.expandedFolderIds,
      renamingFolderId: state.renamingFolderId,
    };

    set({
      folders: result.folders,
      notes: result.notes,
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
      await getLocalGuestRepository().deleteFolder(folderId);
    } catch {
      set(previous);
      toast.error("No se pudo eliminar la carpeta. Inténtalo de nuevo.");
    }
  },

  moveNote: async (noteId, targetFolderId, targetNoteId = null) => {
    const state = get();
    const note = state.notes.find((item) => item.id === noteId);
    if (!note) return;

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
      toast.error(rule.message);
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
      const repo = getLocalGuestRepository();
      await Promise.all(changed.map((item) => repo.saveNote(item)));
    } catch (error: unknown) {
      set(previous);
      toast.error(
        isDomainRuleError(error)
          ? error.message
          : "No se pudo mover la nota. Se restauró su ubicación anterior.",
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
}));

/** Maximum depth constant re-exported for UI hints. */
export const FOLDER_DEPTH_LIMIT = NOTE_LIMITS.MAX_FOLDER_DEPTH;
export const NOTES_PER_FOLDER_LIMIT = NOTE_LIMITS.MAX_NOTES_PER_FOLDER;
