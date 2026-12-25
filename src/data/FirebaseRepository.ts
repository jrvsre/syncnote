import {
  normalizeMarks,
  parseStoredMarks,
  reconcileMarksAfterTextChange,
} from "@/domain/formatting";
import {
  applyFolderDeletion,
  createClientId,
  DomainRuleError,
  NOTE_LIMITS,
  nextNotePosition,
  validateCreateFolder,
  validateFolderName,
  validateMoveNote,
  validateNewNote,
} from "@/domain/notes";
import type { Folder, Note, TextMark } from "@/domain/notes";

import type { FirestoreDoc, FirestoreDriver, FirestoreWrite, StoredRecord } from "./firestore-driver";
import type { CloudNotesRepository, GuestSnapshot } from "./notes-repository";

export interface FirebaseRepositoryOptions {
  now?: () => string;
  newId?: () => string;
}

function toFolderData(folder: Folder): StoredRecord {
  return {
    name: folder.name,
    parentId: folder.parentId,
    depth: folder.depth,
    createdAt: folder.createdAt,
  };
}

function toNoteData(note: Note): StoredRecord {
  return {
    folderId: note.folderId,
    content: note.content,
    marks: note.marks.map((mark) => ({
      type: mark.type,
      start: mark.start,
      end: mark.end,
    })),
    position: note.position,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
  };
}

function isTimestamp(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 40;
}

function parseFolder(doc: FirestoreDoc): Folder {
  const data = doc.data;
  if (
    typeof data.name !== "string" ||
    (data.parentId !== null && typeof data.parentId !== "string") ||
    typeof data.depth !== "number" ||
    !Number.isInteger(data.depth) ||
    !isTimestamp(data.createdAt)
  ) {
    throw new Error(`Documento de carpeta inválido: ${doc.id}`);
  }
  return {
    id: doc.id,
    name: data.name,
    parentId: data.parentId as string | null,
    depth: data.depth,
    createdAt: data.createdAt,
  };
}

function parseNote(doc: FirestoreDoc): Note {
  const data = doc.data;
  if (
    (data.folderId !== null && typeof data.folderId !== "string") ||
    typeof data.content !== "string" ||
    typeof data.position !== "number" ||
    !Number.isInteger(data.position) ||
    !isTimestamp(data.createdAt) ||
    !isTimestamp(data.updatedAt)
  ) {
    throw new Error(`Documento de nota inválido: ${doc.id}`);
  }
  // Notes written before inline formatting existed have no `marks` field.
  const marks = parseStoredMarks(data.marks, data.content.length);
  if (marks === null) {
    throw new Error(`Documento de nota inválido: ${doc.id}`);
  }
  return {
    id: doc.id,
    folderId: data.folderId as string | null,
    content: data.content,
    marks,
    position: data.position,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

/**
 * Cloud persistence for authenticated users on Cloud Firestore.
 *
 * Data lives under `users/{uid}/folders/{folderId}` and
 * `users/{uid}/notes/{noteId}`. Domain rules are revalidated here (second
 * layer after `src/domain/notes.ts`, mirroring the Firestore Security Rules).
 * The SDK is not imported directly: a `FirestoreDriver` is injected so tests
 * use `MemoryFirestoreDriver`.
 */
export class FirebaseRepository implements CloudNotesRepository {
  private readonly driver: FirestoreDriver;
  private readonly foldersPath: string;
  private readonly notesPath: string;
  private readonly now: () => string;
  private readonly newId: () => string;
  private mutationQueue: Promise<void> = Promise.resolve();

  constructor(
    userId: string,
    driver: FirestoreDriver,
    options: FirebaseRepositoryOptions = {},
  ) {
    if (!userId) throw new Error("Se requiere un userId para el repositorio.");
    this.driver = driver;
    this.foldersPath = `users/${userId}/folders`;
    this.notesPath = `users/${userId}/notes`;
    this.now = options.now ?? (() => new Date().toISOString());
    this.newId = options.newId ?? createClientId;
  }

  /**
   * Serializes mutations so rapid edits (e.g. every keystroke) reach Firestore
   * in call order and a later save can never be overwritten by an earlier one.
   */
  private enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.mutationQueue.then(operation, operation);
    this.mutationQueue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  /* ------------------------------- queries ------------------------------- */

  async getFolders(): Promise<Folder[]> {
    const docs = await this.driver.list(this.foldersPath);
    return docs.map(parseFolder);
  }

  async getNotes(folderId?: string | null): Promise<Note[]> {
    const docs = await this.driver.list(this.notesPath);
    const notes = docs.map(parseNote);
    if (folderId === undefined) return notes;
    return notes.filter((note) => note.folderId === folderId);
  }

  /* ------------------------------- folders ------------------------------- */

  async createFolder(
    name: string,
    parentId: string | null = null,
    id?: string,
  ): Promise<Folder> {
    return this.enqueue(async () => {
      const folders = await this.getFolders();
      const parent = parentId ?? null;
      const rule = validateCreateFolder({
        folders,
        name,
        parentId: parent,
        isGuest: false,
      });
      if (!rule.ok) throw new DomainRuleError(rule.code, rule.message);

      const folderId = id ?? this.newId();
      if (folders.some((folder) => folder.id === folderId)) {
        throw new DomainRuleError(
          "INVALID_SAVE",
          "Ya existe una carpeta con ese identificador.",
        );
      }

      const parentFolder = parent
        ? folders.find((folder) => folder.id === parent)
        : null;
      const folder: Folder = {
        id: folderId,
        name: name.trim(),
        parentId: parent,
        depth: parentFolder ? parentFolder.depth + 1 : 1,
        createdAt: this.now(),
      };

      await this.driver.set(this.foldersPath, folder.id, toFolderData(folder));
      return { ...folder };
    });
  }

  async renameFolder(id: string, name: string): Promise<Folder> {
    return this.enqueue(async () => {
      const nameCheck = validateFolderName(name);
      if (!nameCheck.ok) throw new DomainRuleError(nameCheck.code, nameCheck.message);

      const folders = await this.getFolders();
      const existing = folders.find((folder) => folder.id === id);
      if (!existing) {
        throw new DomainRuleError("FOLDER_NOT_FOUND", "La carpeta no existe.");
      }

      const updated: Folder = { ...existing, name: name.trim() };
      await this.driver.set(this.foldersPath, id, toFolderData(updated));
      return { ...updated };
    });
  }

  async deleteFolder(id: string): Promise<void> {
    return this.enqueue(async () => {
      const [folders, notes] = await Promise.all([
        this.getFolders(),
        this.getNotes(),
      ]);
      if (!folders.some((folder) => folder.id === id)) return;

      const result = applyFolderDeletion(folders, notes, id, this.now());
      const before = new Map(notes.map((note) => [note.id, note]));
      const writes: FirestoreWrite[] = result.deletedFolderIds.map((folderId) => ({
        type: "delete",
        path: this.foldersPath,
        id: folderId,
      }));

      for (const note of result.notes) {
        const old = before.get(note.id);
        if (
          old &&
          old.folderId === note.folderId &&
          old.position === note.position &&
          old.updatedAt === note.updatedAt
        ) {
          continue;
        }
        writes.push({
          type: "set",
          path: this.notesPath,
          id: note.id,
          data: toNoteData(note),
        });
      }

      if (writes.length > 0) await this.driver.commit(writes);
    });
  }

  /* -------------------------------- notes -------------------------------- */

  async saveNote(input: Partial<Note>): Promise<Note> {
    return this.enqueue(async () => {
      const [folders, notes] = await Promise.all([
        this.getFolders(),
        this.getNotes(),
      ]);
      const existing = input.id
        ? notes.find((note) => note.id === input.id)
        : undefined;
      const timestamp = this.now();

      if (existing) {
        const nextFolderId =
          input.folderId !== undefined ? input.folderId : existing.folderId;

        if (nextFolderId !== existing.folderId) {
          const rule = validateMoveNote({
            folders,
            notes,
            noteId: existing.id,
            targetFolderId: nextFolderId,
          });
          if (!rule.ok) throw new DomainRuleError(rule.code, rule.message);
        }

        const nextContent = input.content ?? existing.content;
        const nextMarks: TextMark[] =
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
                  notes.filter((note) => note.id !== existing.id),
                  nextFolderId,
                )
              : existing.position),
          updatedAt: timestamp,
        };

        await this.driver.set(this.notesPath, updated.id, toNoteData(updated));
        return { ...updated };
      }

      const folderId =
        input.folderId !== undefined ? input.folderId : null;
      const rule = validateNewNote({
        folders,
        notes,
        folderId,
        isGuest: false,
      });
      if (!rule.ok) throw new DomainRuleError(rule.code, rule.message);

      const id = input.id ?? this.newId();
      if (notes.some((note) => note.id === id)) {
        throw new DomainRuleError(
          "INVALID_SAVE",
          "Ya existe una nota con ese identificador.",
        );
      }

      const content = input.content ?? "";
      const created: Note = {
        id,
        folderId,
        content,
        marks: input.marks ? normalizeMarks(input.marks, content.length) : [],
        position: input.position ?? nextNotePosition(notes, folderId),
        createdAt: input.createdAt ?? timestamp,
        updatedAt: timestamp,
      };

      await this.driver.set(this.notesPath, created.id, toNoteData(created));
      return { ...created };
    });
  }

  async deleteNote(id: string): Promise<void> {
    return this.enqueue(async () => {
      await this.driver.delete(this.notesPath, id);
    });
  }

  /* ------------------------- guest data migration ------------------------ */

  async importGuestSnapshot(snapshot: GuestSnapshot): Promise<void> {
    return this.enqueue(async () => {
      const folderById = new Map<string, Folder>();

      for (const folder of snapshot.folders) {
        if (folderById.has(folder.id)) {
          throw new DomainRuleError(
            "INVALID_SAVE",
            "El snapshot contiene carpetas duplicadas.",
          );
        }
        const nameCheck = validateFolderName(folder.name);
        if (!nameCheck.ok) {
          throw new DomainRuleError(nameCheck.code, nameCheck.message);
        }
        if (
          !Number.isInteger(folder.depth) ||
          folder.depth < 1 ||
          folder.depth > NOTE_LIMITS.MAX_FOLDER_DEPTH
        ) {
          throw new DomainRuleError(
            "FOLDER_DEPTH_LIMIT",
            `Solo se permiten hasta ${NOTE_LIMITS.MAX_FOLDER_DEPTH} niveles de carpetas.`,
          );
        }
        if (!isTimestamp(folder.createdAt)) {
          throw new DomainRuleError(
            "INVALID_SAVE",
            "El snapshot contiene una carpeta con fecha inválida.",
          );
        }
        folderById.set(folder.id, { ...folder, name: folder.name.trim() });
      }

      for (const folder of snapshot.folders) {
        if (folder.parentId === null) {
          if (folder.depth !== 1) {
            throw new DomainRuleError(
              "FOLDER_DEPTH_LIMIT",
              "La profundidad de una carpeta raíz debe ser 1.",
            );
          }
          continue;
        }
        const parent = folderById.get(folder.parentId);
        if (!parent) {
          throw new DomainRuleError(
            "FOLDER_NOT_FOUND",
            "La carpeta padre no existe en el snapshot.",
          );
        }
        if (folder.depth !== parent.depth + 1) {
          throw new DomainRuleError(
            "FOLDER_DEPTH_LIMIT",
            "La profundidad de la carpeta no coincide con su carpeta padre.",
          );
        }
      }

      const noteIds = new Set<string>();
      const normalizedMarks = new Map<string, TextMark[]>();
      const occupancy = new Map<string | null, number>();
      for (const note of snapshot.notes) {
        if (noteIds.has(note.id)) {
          throw new DomainRuleError(
            "INVALID_SAVE",
            "El snapshot contiene notas duplicadas.",
          );
        }
        noteIds.add(note.id);

        if (note.folderId !== null && !folderById.has(note.folderId)) {
          throw new DomainRuleError(
            "FOLDER_NOT_FOUND",
            "Una nota del snapshot apunta a una carpeta inexistente.",
          );
        }
        if (
          typeof note.content !== "string" ||
          !Number.isInteger(note.position) ||
          note.position < 0 ||
          !isTimestamp(note.createdAt) ||
          !isTimestamp(note.updatedAt)
        ) {
          throw new DomainRuleError(
            "INVALID_SAVE",
            "El snapshot contiene una nota con datos inválidos.",
          );
        }

        const marks = parseStoredMarks(note.marks ?? [], note.content.length);
        if (marks === null) {
          throw new DomainRuleError(
            "INVALID_SAVE",
            "El snapshot contiene una nota con formato inválido.",
          );
        }
        normalizedMarks.set(note.id, marks);

        const count = (occupancy.get(note.folderId) ?? 0) + 1;
        if (note.folderId !== null && count > NOTE_LIMITS.MAX_NOTES_PER_FOLDER) {
          throw new DomainRuleError(
            "FOLDER_CAPACITY_LIMIT",
            `Una carpeta admite como máximo ${NOTE_LIMITS.MAX_NOTES_PER_FOLDER} notas.`,
          );
        }
        occupancy.set(note.folderId, count);
      }

      const writes: FirestoreWrite[] = [];
      for (const folder of snapshot.folders) {
        const normalized = folderById.get(folder.id) as Folder;
        writes.push({
          type: "set",
          path: this.foldersPath,
          id: normalized.id,
          data: toFolderData(normalized),
        });
      }
      for (const note of snapshot.notes) {
        writes.push({
          type: "set",
          path: this.notesPath,
          id: note.id,
          data: toNoteData({
            ...note,
            marks: normalizedMarks.get(note.id) ?? [],
          }),
        });
      }

      if (writes.length > 0) await this.driver.commit(writes);
    });
  }
}
