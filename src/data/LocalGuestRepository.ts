import { normalizeMarks, reconcileMarksAfterTextChange } from "@/domain/formatting";
import {
  activeFolders,
  activeNotes,
  applyFolderDeletion,
  applyFolderMove,
  applyFolderRestore,
  DomainRuleError,
  folderSubtreeIds,
  isFolderTrashed,
  isNoteTrashed,
  nextNotePosition,
  NOTE_LIMITS,
  purgeTrashSnapshot,
  restoreNoteFolderId,
  trashedFolders,
  trashedNotes,
  validateCreateFolder,
  validateDeleteFolder,
  validateFolderName,
  validateMoveFolder,
  validateRestoreFolder,
  validateRestoreNote,
  validateTrashNote,
} from "@/domain/notes";
import type { Folder, Note } from "@/domain/notes";
import type { GuestRepository, GuestSnapshot } from "./notes-repository";

/** Minimal subset of the Web Storage API used by the repository. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface StoredSnapshot extends GuestSnapshot {
  version: 1;
}

export const GUEST_STORAGE_KEY = "mynotes:guest:v1";

function emptySnapshot(): StoredSnapshot {
  return { version: 1, folders: [], notes: [] };
}

function cloneFolders(folders: readonly Folder[]): Folder[] {
  return folders.map((folder) => ({ ...folder }));
}

function cloneNote(note: Note): Note {
  const content = typeof note.content === "string" ? note.content : "";
  const marks = Array.isArray(note.marks)
    ? normalizeMarks(note.marks, content.length)
    : [];
  return {
    ...note,
    content,
    marks: marks.map((mark) => ({ ...mark })),
  };
}

function cloneNotes(notes: readonly Note[]): Note[] {
  return notes.map(cloneNote);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * Guest-mode persistence backed by localStorage.
 *
 * It enforces the guest quota (1 folder / 2 notes / 2 trash) and the global
 * folder capacity (3 notes per folder) as a second validation layer.
 */
export class LocalGuestRepository implements GuestRepository {
  private readonly storage: StorageLike;
  private readonly key: string;
  private readonly now: () => string;
  private readonly newId: () => string;

  constructor(
    storage: StorageLike,
    options: {
      key?: string;
      now?: () => string;
      newId?: () => string;
    } = {},
  ) {
    this.storage = storage;
    this.key = options.key ?? GUEST_STORAGE_KEY;
    this.now = options.now ?? (() => new Date().toISOString());
    this.newId =
      options.newId ??
      (() => {
        if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
          return crypto.randomUUID();
        }
        return `id-${Date.now().toString(36)}-${Math.random()
          .toString(36)
          .slice(2, 10)}`;
      });
  }

  /* ------------------------------ internals ------------------------------ */

  private read(): StoredSnapshot {
    let raw: string | null = null;
    try {
      raw = this.storage.getItem(this.key);
    } catch {
      return emptySnapshot();
    }
    if (!raw) return emptySnapshot();

    try {
      const parsed: unknown = JSON.parse(raw);
      if (
        !isRecord(parsed) ||
        !Array.isArray(parsed.folders) ||
        !Array.isArray(parsed.notes)
      ) {
        return emptySnapshot();
      }
      return {
        version: 1,
        folders: parsed.folders as Folder[],
        notes: (parsed.notes as Note[]).map(cloneNote),
      };
    } catch {
      return emptySnapshot();
    }
  }

  private write(snapshot: StoredSnapshot): void {
    this.storage.setItem(this.key, JSON.stringify(snapshot));
  }

  private purgeExpired(snapshot: StoredSnapshot, now = this.now()): StoredSnapshot {
    const purged = purgeTrashSnapshot(snapshot.folders, snapshot.notes, now);
    if (
      purged.folders.length === snapshot.folders.length &&
      purged.notes.length === snapshot.notes.length &&
      purged.notes.every(
        (note, index) => note.folderId === snapshot.notes[index]?.folderId,
      )
    ) {
      return snapshot;
    }
    const next = { ...snapshot, folders: purged.folders, notes: purged.notes };
    this.write(next);
    return next;
  }

  private liveSnapshot(): StoredSnapshot {
    return this.purgeExpired(this.read());
  }

  /* ------------------------------- queries ------------------------------- */

  async getFolders(): Promise<Folder[]> {
    return cloneFolders(activeFolders(this.liveSnapshot().folders));
  }

  async getNotes(folderId?: string | null): Promise<Note[]> {
    const notes = activeNotes(this.liveSnapshot().notes);
    if (folderId === undefined) return cloneNotes(notes);
    return cloneNotes(notes.filter((note) => note.folderId === folderId));
  }

  async getTrashedNotes(): Promise<Note[]> {
    return cloneNotes(trashedNotes(this.liveSnapshot().notes));
  }

  async getTrashedFolders(): Promise<Folder[]> {
    return cloneFolders(trashedFolders(this.liveSnapshot().folders));
  }

  async purgeExpiredTrash(now = this.now()): Promise<void> {
    this.purgeExpired(this.read(), now);
  }

  /* ------------------------------- folders ------------------------------- */

  async createFolder(
    name: string,
    parentId: string | null = null,
    id?: string,
  ): Promise<Folder> {
    const snapshot = this.liveSnapshot();
    const parent = parentId ?? null;

    const rule = validateCreateFolder({
      folders: snapshot.folders,
      name,
      parentId: parent,
      isGuest: true,
    });
    if (!rule.ok) throw new DomainRuleError(rule.code, rule.message);

    const folderId = id ?? this.newId();
    if (snapshot.folders.some((folder) => folder.id === folderId)) {
      throw new DomainRuleError("INVALID_SAVE", "Ya existe una carpeta con ese identificador.");
    }

    const parentFolder = parent
      ? snapshot.folders.find((item) => item.id === parent)
      : null;

    const folder: Folder = {
      id: folderId,
      name: name.trim(),
      parentId: parent,
      depth: parentFolder ? parentFolder.depth + 1 : 1,
      createdAt: this.now(),
    };

    this.write({
      ...snapshot,
      folders: [...snapshot.folders, folder],
    });
    return { ...folder };
  }

  async renameFolder(id: string, name: string): Promise<Folder> {
    const snapshot = this.liveSnapshot();
    const nameCheck = validateFolderName(name);
    if (!nameCheck.ok) throw new DomainRuleError(nameCheck.code, nameCheck.message);

    const existing = snapshot.folders.find(
      (folder) => folder.id === id && !isFolderTrashed(folder),
    );
    if (!existing) {
      throw new DomainRuleError("FOLDER_NOT_FOUND", "La carpeta no existe.");
    }

    const updated: Folder = { ...existing, name: name.trim() };
    this.write({
      ...snapshot,
      folders: snapshot.folders.map((folder) =>
        folder.id === id ? updated : folder,
      ),
    });
    return { ...updated };
  }

  async deleteFolder(id: string): Promise<void> {
    const snapshot = this.liveSnapshot();
    if (!snapshot.folders.some((folder) => folder.id === id && !isFolderTrashed(folder))) {
      return;
    }

    const rule = validateDeleteFolder({
      folders: snapshot.folders,
      notes: snapshot.notes,
      folderId: id,
      isGuest: true,
    });
    if (!rule.ok) throw new DomainRuleError(rule.code, rule.message);

    const result = applyFolderDeletion(
      snapshot.folders,
      snapshot.notes,
      id,
      this.now(),
    );
    this.write({ ...snapshot, folders: result.folders, notes: result.notes });
  }

  async restoreFolder(id: string): Promise<void> {
    const snapshot = this.liveSnapshot();
    const rule = validateRestoreFolder({
      folders: snapshot.folders,
      notes: snapshot.notes,
      folderId: id,
      isGuest: true,
    });
    if (!rule.ok) throw new DomainRuleError(rule.code, rule.message);
    const result = applyFolderRestore(snapshot.folders, snapshot.notes, id);
    this.write({ ...snapshot, folders: result.folders, notes: result.notes });
  }

  async deleteFolderForever(id: string): Promise<void> {
    const snapshot = this.liveSnapshot();
    const folder = snapshot.folders.find((item) => item.id === id);
    if (!folder || !isFolderTrashed(folder)) return;
    const removed = new Set(folderSubtreeIds(snapshot.folders, id));
    this.write({
      ...snapshot,
      folders: snapshot.folders.filter((item) => !removed.has(item.id)),
      notes: snapshot.notes.filter(
        (note) => note.folderId === null || !removed.has(note.folderId),
      ),
    });
  }

  async moveFolder(id: string, parentId: string | null): Promise<Folder[]> {
    const snapshot = this.liveSnapshot();
    const rule = validateMoveFolder({
      folders: snapshot.folders,
      folderId: id,
      parentId,
    });
    if (!rule.ok) throw new DomainRuleError(rule.code, rule.message);

    const folders = applyFolderMove(snapshot.folders, id, parentId);
    this.write({ ...snapshot, folders });
    return cloneFolders(activeFolders(folders));
  }

  /* -------------------------------- notes -------------------------------- */

  async saveNote(input: Partial<Note>): Promise<Note> {
    const snapshot = this.liveSnapshot();
    const existing = input.id
      ? snapshot.notes.find((note) => note.id === input.id)
      : undefined;
    const timestamp = this.now();

    if (existing) {
      if (isNoteTrashed(existing)) {
        throw new DomainRuleError(
          "NOTE_NOT_FOUND",
          "La nota está en la papelera.",
        );
      }
      const nextFolderId =
        input.folderId !== undefined ? input.folderId : existing.folderId;

      if (nextFolderId !== existing.folderId) {
        if (
          nextFolderId !== null &&
          !snapshot.folders.some(
            (folder) => folder.id === nextFolderId && !isFolderTrashed(folder),
          )
        ) {
          throw new DomainRuleError(
            "FOLDER_NOT_FOUND",
            "La carpeta destino no existe.",
          );
        }
        const occupancy = snapshot.notes.filter(
          (note) =>
            note.folderId === nextFolderId &&
            note.id !== existing.id &&
            !isNoteTrashed(note),
        ).length;
        if (nextFolderId !== null && occupancy >= NOTE_LIMITS.MAX_NOTES_PER_FOLDER) {
          throw new DomainRuleError(
            "FOLDER_CAPACITY_LIMIT",
            `Una carpeta admite como máximo ${NOTE_LIMITS.MAX_NOTES_PER_FOLDER} notas.`,
          );
        }
      }

      const nextContent = input.content ?? existing.content;
      const nextMarks: Note["marks"] =
        input.marks !== undefined
          ? normalizeMarks(input.marks, nextContent.length)
          : input.content !== undefined && input.content !== existing.content
            ? reconcileMarksAfterTextChange(
                existing.marks,
                existing.content,
                nextContent,
              )
            : existing.marks.map((mark) => ({ ...mark }));

      const updated: Note = {
        ...existing,
        content: nextContent,
        marks: nextMarks,
        folderId: nextFolderId,
        position:
          input.position ??
          (nextFolderId !== existing.folderId
            ? nextNotePosition(
                snapshot.notes.filter((note) => note.id !== existing.id),
                nextFolderId,
              )
            : existing.position),
        updatedAt: timestamp,
      };

      this.write({
        ...snapshot,
        notes: snapshot.notes.map((note) =>
          note.id === existing.id ? updated : note,
        ),
      });
      return cloneNote(updated);
    }

    const folderId =
      input.folderId !== undefined ? input.folderId : null;

    if (
      folderId !== null &&
      !snapshot.folders.some(
        (folder) => folder.id === folderId && !isFolderTrashed(folder),
      )
    ) {
      throw new DomainRuleError(
        "FOLDER_NOT_FOUND",
        "La carpeta destino no existe.",
      );
    }

    if (activeNotes(snapshot.notes).length >= NOTE_LIMITS.GUEST_MAX_NOTES) {
      throw new DomainRuleError(
        "GUEST_NOTE_LIMIT",
        `El modo invitado permite crear hasta ${NOTE_LIMITS.GUEST_MAX_NOTES} notas.`,
      );
    }

    if (
      folderId !== null &&
      snapshot.notes.filter(
        (note) => note.folderId === folderId && !isNoteTrashed(note),
      ).length >= NOTE_LIMITS.MAX_NOTES_PER_FOLDER
    ) {
      throw new DomainRuleError(
        "FOLDER_CAPACITY_LIMIT",
        `Una carpeta admite como máximo ${NOTE_LIMITS.MAX_NOTES_PER_FOLDER} notas.`,
      );
    }

    const id = input.id ?? this.newId();
    if (snapshot.notes.some((note) => note.id === id)) {
      throw new DomainRuleError("INVALID_SAVE", "Ya existe una nota con ese identificador.");
    }

    const content = input.content ?? "";
    const created: Note = {
      id,
      folderId,
      content,
      marks: input.marks
        ? normalizeMarks(input.marks, content.length)
        : [],
      position:
        input.position ?? nextNotePosition(snapshot.notes, folderId),
      createdAt: input.createdAt ?? timestamp,
      updatedAt: timestamp,
    };

    this.write({
      ...snapshot,
      notes: [...snapshot.notes, created],
    });
    return cloneNote(created);
  }

  async deleteNote(id: string): Promise<void> {
    const snapshot = this.liveSnapshot();
    const existing = snapshot.notes.find((note) => note.id === id);
    if (!existing || isNoteTrashed(existing)) return;
    const trashRule = validateTrashNote({
      notes: snapshot.notes,
      isGuest: true,
    });
    if (!trashRule.ok) {
      throw new DomainRuleError(trashRule.code, trashRule.message);
    }
    const timestamp = this.now();
    this.write({
      ...snapshot,
      notes: snapshot.notes.map((note) =>
        note.id === id
          ? { ...note, deletedAt: timestamp, updatedAt: timestamp }
          : note,
      ),
    });
  }

  async restoreNote(id: string): Promise<Note> {
    const snapshot = this.liveSnapshot();
    const existing = snapshot.notes.find((note) => note.id === id);
    const rule = validateRestoreNote({
      folders: snapshot.folders,
      notes: snapshot.notes,
      noteId: id,
      isGuest: true,
    });
    if (!rule.ok) throw new DomainRuleError(rule.code, rule.message);
    if (!existing) {
      throw new DomainRuleError("NOTE_NOT_FOUND", "La nota ya no está en la papelera.");
    }

    const folderId = restoreNoteFolderId(snapshot.folders, existing);
    const timestamp = this.now();
    const restored: Note = {
      ...existing,
      folderId,
      position:
        folderId === existing.folderId
          ? existing.position
          : nextNotePosition(activeNotes(snapshot.notes), folderId),
      updatedAt: timestamp,
    };
    delete restored.deletedAt;
    this.write({
      ...snapshot,
      notes: snapshot.notes.map((note) => (note.id === id ? restored : note)),
    });
    return cloneNote(restored);
  }

  async deleteNoteForever(id: string): Promise<void> {
    const snapshot = this.liveSnapshot();
    if (!snapshot.notes.some((note) => note.id === id)) return;
    const notes = snapshot.notes.filter((note) => note.id !== id);
    const purged = purgeTrashSnapshot(snapshot.folders, notes, this.now());
    this.write({ ...snapshot, folders: purged.folders, notes: purged.notes });
  }

  async emptyTrash(): Promise<void> {
    const snapshot = this.liveSnapshot();
    this.write({
      ...snapshot,
      folders: activeFolders(snapshot.folders),
      notes: activeNotes(snapshot.notes),
    });
  }

  /* ------------------- migration helpers (Phase 2 ready) ------------------ */

  /** Extracts all local guest data for atomic migration after sign-up. */
  async dump(): Promise<GuestSnapshot> {
    const snapshot = this.liveSnapshot();
    return {
      folders: cloneFolders(snapshot.folders),
      notes: cloneNotes(snapshot.notes),
    };
  }

  /** Replaces the local snapshot (used by tests/import flows). */
  async bulkInsert(payload: GuestSnapshot): Promise<void> {
    this.write({
      version: 1,
      folders: cloneFolders(payload.folders),
      notes: cloneNotes(payload.notes),
    });
  }

  /** Clears local guest data after a successful migration. */
  async clear(): Promise<void> {
    this.storage.removeItem(this.key);
  }
}

let browserRepository: LocalGuestRepository | null = null;

/** Lazily builds the browser singleton (never touches window during SSR). */
export function getLocalGuestRepository(): LocalGuestRepository {
  if (!browserRepository) {
    browserRepository = new LocalGuestRepository(window.localStorage);
  }
  return browserRepository;
}
