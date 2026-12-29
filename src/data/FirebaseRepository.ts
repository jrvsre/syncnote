import {
  normalizeMarks,
  parseStoredMarks,
  reconcileMarksAfterTextChange,
} from "@/domain/formatting";
import {
  activeFolders,
  activeNotes,
  applyFolderDeletion,
  applyFolderMove,
  applyFolderRestore,
  createClientId,
  DomainRuleError,
  folderSubtreeIds,
  isFolderTrashed,
  isNotePinned,
  isNoteTrashed,
  NOTE_LIMITS,
  nextNotePosition,
  noteLimitFailure,
  purgeTrashSnapshot,
  restoreNoteFolderId,
  trashedFolders,
  trashedNotes,
  validateCreateFolder,
  validateDeleteFolder,
  validateFolderName,
  validateMoveFolder,
  validateMoveNote,
  validateNewNote,
  validateNoteContent,
  validateRestoreFolder,
  validateRestoreNote,
  validateTrashNote,
} from "@/domain/notes";
import type { Folder, Note, TextMark } from "@/domain/notes";

import type { FirestoreDoc, FirestoreDriver, FirestoreWrite, StoredRecord } from "./firestore-driver";
import { LiveCollectionDriver } from "./live-collection-driver";
import type {
  CloudLibrarySnapshot,
  CloudNotesRepository,
  GuestSnapshot,
} from "./notes-repository";

export interface FirebaseRepositoryOptions {
  now?: () => string;
  newId?: () => string;
}

function toFolderData(folder: Folder): StoredRecord {
  const data: StoredRecord = {
    name: folder.name,
    parentId: folder.parentId,
    depth: folder.depth,
    createdAt: folder.createdAt,
  };
  if (folder.deletedAt) data.deletedAt = folder.deletedAt;
  return data;
}

function toNoteData(note: Note): StoredRecord {
  const data: StoredRecord = {
    folderId: note.folderId,
    content: note.content,
    marks: note.marks.map((mark) => ({
      type: mark.type,
      start: mark.start,
      end: mark.end,
    })),
    position: note.position,
    pinned: isNotePinned(note),
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
  };
  if (note.deletedAt) data.deletedAt = note.deletedAt;
  return data;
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
    throw new Error(`Invalid folder document: ${doc.id}`);
  }
  if (data.deletedAt != null && !isTimestamp(data.deletedAt)) {
    throw new Error(`Invalid folder document: ${doc.id}`);
  }
  return {
    id: doc.id,
    name: data.name,
    parentId: data.parentId as string | null,
    depth: data.depth,
    createdAt: data.createdAt,
    ...(typeof data.deletedAt === "string" ? { deletedAt: data.deletedAt } : {}),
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
    throw new Error(`Invalid note document: ${doc.id}`);
  }
  // Notes written before inline formatting existed have no `marks` field.
  const marks = parseStoredMarks(data.marks, data.content.length);
  if (marks === null) {
    throw new Error(`Invalid note document: ${doc.id}`);
  }
  if (data.deletedAt != null && !isTimestamp(data.deletedAt)) {
    throw new Error(`Invalid note document: ${doc.id}`);
  }
  if (data.pinned != null && typeof data.pinned !== "boolean") {
    throw new Error(`Invalid note document: ${doc.id}`);
  }
  return {
    id: doc.id,
    folderId: data.folderId as string | null,
    content: data.content,
    marks,
    position: data.position,
    pinned: data.pinned === true,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
    ...(typeof data.deletedAt === "string" ? { deletedAt: data.deletedAt } : {}),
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
    if (!userId) throw new Error("A userId is required for the repository.");
    this.driver = new LiveCollectionDriver(driver);
    this.foldersPath = `users/${userId}/folders`;
    this.notesPath = `users/${userId}/notes`;
    this.now = options.now ?? (() => new Date().toISOString());
    this.newId = options.newId ?? createClientId;
  }

  /**
   * Serializes mutations so consecutive edits reach Firestore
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

  private async listAllFolders(): Promise<Folder[]> {
    const docs = await this.driver.list(this.foldersPath);
    return docs.map(parseFolder);
  }

  async getFolders(): Promise<Folder[]> {
    return activeFolders(await this.listAllFolders());
  }

  private async listAllNotes(): Promise<Note[]> {
    const docs = await this.driver.list(this.notesPath);
    return docs.map(parseNote);
  }

  async purgeExpiredTrash(now = this.now()): Promise<void> {
    await this.readLibrary(now);
  }

  async loadLibrary(): Promise<GuestSnapshot> {
    return this.readLibrary();
  }

  /** Reads both collections once and drops expired trash. */
  private async readLibrary(now = this.now()): Promise<GuestSnapshot> {
    const [folders, notes] = await Promise.all([
      this.listAllFolders(),
      this.listAllNotes(),
    ]);
    const purged = purgeTrashSnapshot(folders, notes, now);
    const keptFolders = new Set(purged.folders.map((folder) => folder.id));
    const keptNotes = new Map(purged.notes.map((note) => [note.id, note]));
    const writes: FirestoreWrite[] = [];

    for (const folder of folders) {
      if (!keptFolders.has(folder.id)) {
        writes.push({ type: "delete", path: this.foldersPath, id: folder.id });
      }
    }
    for (const note of notes) {
      const kept = keptNotes.get(note.id);
      if (!kept) {
        writes.push({ type: "delete", path: this.notesPath, id: note.id });
      } else if (kept.folderId !== note.folderId) {
        writes.push({
          type: "set",
          path: this.notesPath,
          id: note.id,
          data: toNoteData(kept),
        });
      }
    }
    if (writes.length === 0) return { folders, notes };
    await this.driver.commit(writes);
    return purged;
  }

  async getNotes(folderId?: string | null): Promise<Note[]> {
    const notes = activeNotes((await this.readLibrary()).notes);
    if (folderId === undefined) return notes;
    return notes.filter((note) => note.folderId === folderId);
  }

  async getTrashedNotes(): Promise<Note[]> {
    return trashedNotes((await this.readLibrary()).notes);
  }

  async getTrashedFolders(): Promise<Folder[]> {
    return trashedFolders((await this.readLibrary()).folders);
  }

  subscribeLibrary(
    listener: (snapshot: CloudLibrarySnapshot) => void,
    onError?: (error: Error) => void,
  ): () => void {
    if (!this.driver.subscribe) return () => undefined;

    let folders: Folder[] | null = null;
    let notes: Note[] | null = null;
    let foldersFromCache = false;
    let notesFromCache = false;

    const emit = () => {
      if (!folders || !notes) return;
      listener({
        folders,
        notes,
        fromCache: foldersFromCache || notesFromCache,
      });
    };

    const parseSafe = <T,>(
      docs: { id: string; data: Record<string, unknown> }[],
      parse: (doc: { id: string; data: Record<string, unknown> }) => T,
    ): T[] => {
      const parsed: T[] = [];
      for (const doc of docs) {
        try {
          parsed.push(parse(doc));
        } catch (error) {
          onError?.(error instanceof Error ? error : new Error(String(error)));
        }
      }
      return parsed;
    };

    const unsubFolders = this.driver.subscribe(
      this.foldersPath,
      (snapshot) => {
        folders = parseSafe(snapshot.docs, parseFolder);
        foldersFromCache = snapshot.fromCache;
        emit();
      },
      onError,
    );
    const unsubNotes = this.driver.subscribe(
      this.notesPath,
      (snapshot) => {
        notes = parseSafe(snapshot.docs, parseNote);
        notesFromCache = snapshot.fromCache;
        emit();
      },
      onError,
    );

    return () => {
      unsubFolders();
      unsubNotes();
    };
  }

  /* ------------------------------- folders ------------------------------- */

  async createFolder(
    name: string,
    parentId: string | null = null,
    id?: string,
  ): Promise<Folder> {
    return this.enqueue(async () => {
      const folders = await this.listAllFolders();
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
          "A folder with that id already exists.",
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

      const folders = await this.listAllFolders();
      const existing = folders.find(
        (folder) => folder.id === id && !isFolderTrashed(folder),
      );
      if (!existing) {
        throw new DomainRuleError("FOLDER_NOT_FOUND", "The folder does not exist.");
      }

      const updated: Folder = { ...existing, name: name.trim() };
      await this.driver.set(this.foldersPath, id, toFolderData(updated));
      return { ...updated };
    });
  }

  async deleteFolder(id: string): Promise<void> {
    return this.enqueue(async () => {
      const { folders, notes } = await this.readLibrary();
      if (!folders.some((folder) => folder.id === id && !isFolderTrashed(folder))) {
        return;
      }

      const rule = validateDeleteFolder({
        folders,
        notes,
        folderId: id,
        isGuest: false,
      });
      if (!rule.ok) throw new DomainRuleError(rule.code, rule.message);

      const result = applyFolderDeletion(folders, notes, id, this.now());
      const beforeNotes = new Map(notes.map((note) => [note.id, note]));
      const beforeFolders = new Map(folders.map((folder) => [folder.id, folder]));
      const writes: FirestoreWrite[] = [];

      if (result.mode === "purge") {
        for (const folderId of result.deletedFolderIds) {
          writes.push({ type: "delete", path: this.foldersPath, id: folderId });
        }
      } else {
        for (const folder of result.folders) {
          const old = beforeFolders.get(folder.id);
          if (old && old.deletedAt === folder.deletedAt) continue;
          writes.push({
            type: "set",
            path: this.foldersPath,
            id: folder.id,
            data: toFolderData(folder),
          });
        }
      }

      for (const note of result.notes) {
        const old = beforeNotes.get(note.id);
        if (
          old &&
          old.folderId === note.folderId &&
          old.position === note.position &&
          old.updatedAt === note.updatedAt &&
          old.deletedAt === note.deletedAt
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

  async restoreFolder(id: string): Promise<void> {
    return this.enqueue(async () => {
      const { folders, notes } = await this.readLibrary();
      const rule = validateRestoreFolder({
        folders,
        notes,
        folderId: id,
        isGuest: false,
      });
      if (!rule.ok) throw new DomainRuleError(rule.code, rule.message);

      const result = applyFolderRestore(folders, notes, id);
      const writes: FirestoreWrite[] = [
        ...result.restoredFolderIds.map((folderId) => {
          const folder = result.folders.find((item) => item.id === folderId) as Folder;
          return {
            type: "set" as const,
            path: this.foldersPath,
            id: folderId,
            data: toFolderData(folder),
          };
        }),
        ...result.restoredNoteIds.map((noteId) => {
          const note = result.notes.find((item) => item.id === noteId) as Note;
          return {
            type: "set" as const,
            path: this.notesPath,
            id: noteId,
            data: toNoteData(note),
          };
        }),
      ];
      if (writes.length > 0) await this.driver.commit(writes);
    });
  }

  async deleteFolderForever(id: string): Promise<void> {
    return this.enqueue(async () => {
      const folders = await this.listAllFolders();
      const folder = folders.find((item) => item.id === id);
      if (!folder || !isFolderTrashed(folder)) return;
      const removed = new Set(folderSubtreeIds(folders, id));
      const notes = await this.listAllNotes();
      const writes: FirestoreWrite[] = [
        ...[...removed].map((folderId) => ({
          type: "delete" as const,
          path: this.foldersPath,
          id: folderId,
        })),
        ...notes
          .filter((note) => note.folderId !== null && removed.has(note.folderId))
          .map((note) => ({
            type: "delete" as const,
            path: this.notesPath,
            id: note.id,
          })),
      ];
      if (writes.length > 0) await this.driver.commit(writes);
    });
  }

  async moveFolder(id: string, parentId: string | null): Promise<Folder[]> {
    return this.enqueue(async () => {
      const folders = await this.listAllFolders();
      const rule = validateMoveFolder({
        folders,
        folderId: id,
        parentId,
      });
      if (!rule.ok) throw new DomainRuleError(rule.code, rule.message);

      const next = applyFolderMove(folders, id, parentId);
      const before = new Map(folders.map((folder) => [folder.id, folder]));
      const writes: FirestoreWrite[] = [];
      for (const folder of next) {
        const old = before.get(folder.id);
        if (
          old &&
          old.parentId === folder.parentId &&
          old.depth === folder.depth
        ) {
          continue;
        }
        writes.push({
          type: "set",
          path: this.foldersPath,
          id: folder.id,
          data: toFolderData(folder),
        });
      }
      if (writes.length > 0) await this.driver.commit(writes);
      return activeFolders(next).map((folder) => ({ ...folder }));
    });
  }

  /* -------------------------------- notes -------------------------------- */

  async saveNote(input: Partial<Note>): Promise<Note> {
    return this.enqueue(async () => {
      const { folders, notes: allNotes } = await this.readLibrary();
      const notes = activeNotes(allNotes);
      const existing = input.id
        ? allNotes.find((note) => note.id === input.id)
        : undefined;
      if (existing && isNoteTrashed(existing)) {
        throw new DomainRuleError(
          "NOTE_NOT_FOUND",
          "The note is in the trash.",
        );
      }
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
        const contentRule = validateNoteContent(nextContent, existing.content);
        if (!contentRule.ok) {
          throw new DomainRuleError(contentRule.code, contentRule.message);
        }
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
          pinned:
            typeof input.pinned === "boolean"
              ? input.pinned
              : isNotePinned(existing),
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
          "A note with that id already exists.",
        );
      }

      const content = input.content ?? "";
      const contentRule = validateNoteContent(content);
      if (!contentRule.ok) {
        throw new DomainRuleError(contentRule.code, contentRule.message);
      }
      const created: Note = {
        id,
        folderId,
        content,
        marks: input.marks ? normalizeMarks(input.marks, content.length) : [],
        pinned: input.pinned === true,
        position: input.position ?? nextNotePosition(notes, folderId),
        createdAt: input.createdAt ?? timestamp,
        updatedAt: timestamp,
      };

      await this.driver.set(this.notesPath, created.id, toNoteData(created));
      return { ...created };
    });
  }

  async saveNotePlacements(
    placements: readonly Pick<Note, "id" | "folderId" | "position">[],
  ): Promise<void> {
    if (placements.length === 0) return;
    return this.enqueue(async () => {
      const { folders, notes: allNotes } = await this.readLibrary();
      const byId = new Map(activeNotes(allNotes).map((note) => [note.id, note]));
      const timestamp = this.now();
      const writes: FirestoreWrite[] = [];
      for (const placement of placements) {
        const existing = byId.get(placement.id);
        if (!existing) {
          throw new DomainRuleError("NOTE_NOT_FOUND", "The note no longer exists.");
        }
        if (placement.folderId !== existing.folderId) {
          const rule = validateMoveNote({
            folders,
            notes: [existing],
            noteId: existing.id,
            targetFolderId: placement.folderId,
          });
          if (!rule.ok) throw new DomainRuleError(rule.code, rule.message);
        }
        writes.push({
          type: "set",
          path: this.notesPath,
          id: existing.id,
          data: toNoteData({
            ...existing,
            folderId: placement.folderId,
            position: placement.position,
            updatedAt: timestamp,
          }),
        });
      }
      await this.driver.commit(writes);
    });
  }

  async deleteNote(id: string): Promise<void> {
    return this.enqueue(async () => {
      const notes = await this.listAllNotes();
      const existing = notes.find((note) => note.id === id);
      if (!existing || isNoteTrashed(existing)) return;
      const trashRule = validateTrashNote({ notes, isGuest: false });
      if (!trashRule.ok) {
        throw new DomainRuleError(trashRule.code, trashRule.message);
      }
      const timestamp = this.now();
      await this.driver.set(
        this.notesPath,
        id,
        toNoteData({ ...existing, deletedAt: timestamp, updatedAt: timestamp }),
      );
    });
  }

  async restoreNote(id: string): Promise<Note> {
    return this.enqueue(async () => {
      const library = await this.readLibrary();
      const folders = activeFolders(library.folders);
      const notes = library.notes;
      const existing = notes.find((note) => note.id === id);
      const rule = validateRestoreNote({
        folders,
        notes,
        noteId: id,
        isGuest: false,
      });
      if (!rule.ok) throw new DomainRuleError(rule.code, rule.message);
      if (!existing) {
        throw new DomainRuleError(
          "NOTE_NOT_FOUND",
          "The note is no longer in the trash.",
        );
      }

      const folderId = restoreNoteFolderId(folders, existing);
      const timestamp = this.now();
      const restored: Note = {
        ...existing,
        folderId,
        position:
          folderId === existing.folderId
            ? existing.position
            : nextNotePosition(activeNotes(notes), folderId),
        updatedAt: timestamp,
      };
      delete restored.deletedAt;
      await this.driver.set(this.notesPath, id, toNoteData(restored));
      return { ...restored };
    });
  }

  async deleteNoteForever(id: string): Promise<void> {
    return this.enqueue(async () => {
      await this.driver.delete(this.notesPath, id);
      await this.purgeExpiredTrash();
    });
  }

  async emptyTrash(): Promise<void> {
    return this.enqueue(async () => {
      const [folders, notes] = await Promise.all([
        this.listAllFolders(),
        this.listAllNotes(),
      ]);
      const writes: FirestoreWrite[] = [
        ...trashedFolders(folders).map((folder) => ({
          type: "delete" as const,
          path: this.foldersPath,
          id: folder.id,
        })),
        ...trashedNotes(notes).map((note) => ({
          type: "delete" as const,
          path: this.notesPath,
          id: note.id,
        })),
      ];
      if (writes.length === 0) return;
      await this.driver.commit(writes);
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
            "The snapshot contains duplicate folders.",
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
            `Only up to ${NOTE_LIMITS.MAX_FOLDER_DEPTH} folder levels are allowed.`,
          );
        }
        if (!isTimestamp(folder.createdAt)) {
          throw new DomainRuleError(
            "INVALID_SAVE",
            "The snapshot contains a folder with an invalid date.",
          );
        }
        if (folder.deletedAt != null && !isTimestamp(folder.deletedAt)) {
          throw new DomainRuleError(
            "INVALID_SAVE",
            "The snapshot contains a folder with an invalid trash date.",
          );
        }
        folderById.set(folder.id, { ...folder, name: folder.name.trim() });
      }

      for (const folder of snapshot.folders) {
        if (folder.parentId === null) {
          if (folder.depth !== 1) {
            throw new DomainRuleError(
              "FOLDER_DEPTH_LIMIT",
              "A root folder depth must be 1.",
            );
          }
          continue;
        }
        const parent = folderById.get(folder.parentId);
        if (!parent) {
          throw new DomainRuleError(
            "FOLDER_NOT_FOUND",
            "The parent folder does not exist in the snapshot.",
          );
        }
        if (folder.depth !== parent.depth + 1) {
          throw new DomainRuleError(
            "FOLDER_DEPTH_LIMIT",
            "The folder depth does not match its parent folder.",
          );
        }
      }

      const noteIds = new Set<string>();
      const normalizedMarks = new Map<string, TextMark[]>();
      let activeCount = 0;
      for (const note of snapshot.notes) {
        if (noteIds.has(note.id)) {
          throw new DomainRuleError(
            "INVALID_SAVE",
            "The snapshot contains duplicate notes.",
          );
        }
        noteIds.add(note.id);

        if (note.folderId !== null && !folderById.has(note.folderId)) {
          throw new DomainRuleError(
            "FOLDER_NOT_FOUND",
            "A snapshot note points to a missing folder.",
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
            "The snapshot contains a note with invalid data.",
          );
        }
        const contentRule = validateNoteContent(note.content);
        if (!contentRule.ok) {
          throw new DomainRuleError(contentRule.code, contentRule.message);
        }
        if (note.pinned != null && typeof note.pinned !== "boolean") {
          throw new DomainRuleError(
            "INVALID_SAVE",
            "The snapshot contains a note with an invalid pin.",
          );
        }

        const marks = parseStoredMarks(note.marks ?? [], note.content.length);
        if (marks === null) {
          throw new DomainRuleError(
            "INVALID_SAVE",
            "The snapshot contains a note with invalid formatting.",
          );
        }
        normalizedMarks.set(note.id, marks);

        if (!isNoteTrashed(note)) {
          activeCount += 1;
          if (activeCount > NOTE_LIMITS.ACCOUNT_MAX_NOTES) {
            const failure = noteLimitFailure(false);
            throw new DomainRuleError(failure.code, failure.message);
          }
        }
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
            pinned: isNotePinned(note),
          }),
        });
      }

      if (writes.length > 0) await this.driver.commit(writes);
    });
  }

  async mergeGuestSnapshot(snapshot: GuestSnapshot): Promise<void> {
    return this.enqueue(async () => {
      const [existingFolders, existingNotes] = await Promise.all([
        this.listAllFolders(),
        this.listAllNotes(),
      ]);
      const folderIds = new Set(existingFolders.map((folder) => folder.id));
      const noteIds = new Set(existingNotes.map((note) => note.id));
      const writes: FirestoreWrite[] = [];

      for (const folder of snapshot.folders) {
        if (folderIds.has(folder.id)) continue;
        const nameCheck = validateFolderName(folder.name);
        if (!nameCheck.ok) {
          throw new DomainRuleError(nameCheck.code, nameCheck.message);
        }
        writes.push({
          type: "set",
          path: this.foldersPath,
          id: folder.id,
          data: toFolderData({ ...folder, name: folder.name.trim() }),
        });
      }

      for (const note of snapshot.notes) {
        if (noteIds.has(note.id)) continue;
        const marks = parseStoredMarks(note.marks ?? [], note.content.length);
        if (marks === null) {
          throw new DomainRuleError(
            "INVALID_SAVE",
            "The snapshot contains a note with invalid formatting.",
          );
        }
        const contentRule = validateNoteContent(note.content);
        if (!contentRule.ok) {
          throw new DomainRuleError(contentRule.code, contentRule.message);
        }
        writes.push({
          type: "set",
          path: this.notesPath,
          id: note.id,
          data: toNoteData({ ...note, marks, pinned: isNotePinned(note) }),
        });
      }

      if (writes.length > 0) await this.driver.commit(writes);
    });
  }
}
