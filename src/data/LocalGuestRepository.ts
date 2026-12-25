import { normalizeMarks, reconcileMarksAfterTextChange } from "@/domain/formatting";
import {
  applyFolderDeletion,
  DomainRuleError,
  nextNotePosition,
  NOTE_LIMITS,
  validateCreateFolder,
  validateFolderName,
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
 * It enforces the guest quota (1 folder / 2 notes) and the global folder
 * capacity (5 notes per folder) as a second validation layer, mirroring the
 * Firestore Security Rules that will guard Firebase in Phase 2.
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

  /* ------------------------------- queries ------------------------------- */

  async getFolders(): Promise<Folder[]> {
    return cloneFolders(this.read().folders);
  }

  async getNotes(folderId?: string | null): Promise<Note[]> {
    const notes = this.read().notes;
    if (folderId === undefined) return cloneNotes(notes);
    return cloneNotes(notes.filter((note) => note.folderId === folderId));
  }

  /* ------------------------------- folders ------------------------------- */

  async createFolder(
    name: string,
    parentId: string | null = null,
    id?: string,
  ): Promise<Folder> {
    const snapshot = this.read();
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
    const snapshot = this.read();
    const nameCheck = validateFolderName(name);
    if (!nameCheck.ok) throw new DomainRuleError(nameCheck.code, nameCheck.message);

    const existing = snapshot.folders.find((folder) => folder.id === id);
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
    const snapshot = this.read();
    if (!snapshot.folders.some((folder) => folder.id === id)) return;

    const result = applyFolderDeletion(
      snapshot.folders,
      snapshot.notes,
      id,
      this.now(),
    );
    this.write({ ...snapshot, folders: result.folders, notes: result.notes });
  }

  /* -------------------------------- notes -------------------------------- */

  async saveNote(input: Partial<Note>): Promise<Note> {
    const snapshot = this.read();
    const existing = input.id
      ? snapshot.notes.find((note) => note.id === input.id)
      : undefined;
    const timestamp = this.now();

    if (existing) {
      const nextFolderId =
        input.folderId !== undefined ? input.folderId : existing.folderId;

      if (nextFolderId !== existing.folderId) {
        if (
          nextFolderId !== null &&
          !snapshot.folders.some((folder) => folder.id === nextFolderId)
        ) {
          throw new DomainRuleError(
            "FOLDER_NOT_FOUND",
            "La carpeta destino no existe.",
          );
        }
        const occupancy = snapshot.notes.filter(
          (note) => note.folderId === nextFolderId && note.id !== existing.id,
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
      !snapshot.folders.some((folder) => folder.id === folderId)
    ) {
      throw new DomainRuleError(
        "FOLDER_NOT_FOUND",
        "La carpeta destino no existe.",
      );
    }

    if (snapshot.notes.length >= NOTE_LIMITS.GUEST_MAX_NOTES) {
      throw new DomainRuleError(
        "GUEST_NOTE_LIMIT",
        `El modo invitado permite crear hasta ${NOTE_LIMITS.GUEST_MAX_NOTES} notas.`,
      );
    }

    if (
      folderId !== null &&
      snapshot.notes.filter((note) => note.folderId === folderId).length >=
        NOTE_LIMITS.MAX_NOTES_PER_FOLDER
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
    const snapshot = this.read();
    if (!snapshot.notes.some((note) => note.id === id)) return;
    this.write({
      ...snapshot,
      notes: snapshot.notes.filter((note) => note.id !== id),
    });
  }

  /* ------------------- migration helpers (Phase 2 ready) ------------------ */

  /** Extracts all local guest data for atomic migration after sign-up. */
  async dump(): Promise<GuestSnapshot> {
    const snapshot = this.read();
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
