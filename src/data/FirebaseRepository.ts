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
  nextFolderPosition,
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
import {
  ENCRYPTED_RECORD_VERSION,
  isEncryptedFolderRecord,
  isEncryptedNoteRecord,
  isLegacyFolderRecord,
  isLegacyNoteRecord,
} from "./note-cipher";
import type { NoteCipher } from "./note-cipher";
import type {
  CloudLibrarySnapshot,
  CloudNotesRepository,
  GuestSnapshot,
} from "./notes-repository";

export interface FirebaseRepositoryOptions {
  now?: () => string;
  newId?: () => string;
  cipher: NoteCipher;
}

function isTimestamp(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 40;
}

function encryptedFolderRecord(
  folder: Folder,
  ciphertext: string,
): StoredRecord {
  const data: StoredRecord = {
    enc: ENCRYPTED_RECORD_VERSION,
    ciphertext,
    parentId: folder.parentId,
    depth: folder.depth,
    createdAt: folder.createdAt,
  };
  if (typeof folder.position === "number") data.position = folder.position;
  if (folder.deletedAt) data.deletedAt = folder.deletedAt;
  return data;
}

function encryptedNoteRecord(note: Note, ciphertext: string): StoredRecord {
  const data: StoredRecord = {
    enc: ENCRYPTED_RECORD_VERSION,
    ciphertext,
    folderId: note.folderId,
    position: note.position,
    pinned: isNotePinned(note),
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
  };
  if (note.deletedAt) data.deletedAt = note.deletedAt;
  return data;
}

/**
 * Cloud persistence for authenticated users on Cloud Firestore.
 *
 * Data lives under `users/{uid}/folders/{folderId}` and
 * `users/{uid}/notes/{noteId}`. Note bodies, marks, and folder names are
 * encrypted on the client before they are written. Domain rules are
 * revalidated here (second layer after `src/domain/notes.ts`, mirroring the
 * Firestore Security Rules). The SDK is not imported directly: a
 * `FirestoreDriver` is injected so tests use `MemoryFirestoreDriver`.
 */
export class FirebaseRepository implements CloudNotesRepository {
  private readonly driver: FirestoreDriver;
  private readonly foldersPath: string;
  private readonly notesPath: string;
  private readonly now: () => string;
  private readonly newId: () => string;
  private readonly cipher: NoteCipher;
  private mutationQueue: Promise<void> = Promise.resolve();

  constructor(
    userId: string,
    driver: FirestoreDriver,
    options: FirebaseRepositoryOptions,
  ) {
    if (!userId) throw new Error("A userId is required for the repository.");
    if (!options.cipher) throw new Error("A note cipher is required.");
    this.driver = new LiveCollectionDriver(driver);
    this.foldersPath = `users/${userId}/folders`;
    this.notesPath = `users/${userId}/notes`;
    this.now = options.now ?? (() => new Date().toISOString());
    this.newId = options.newId ?? createClientId;
    this.cipher = options.cipher;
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

  private async toFolderData(folder: Folder): Promise<StoredRecord> {
    return encryptedFolderRecord(
      folder,
      await this.cipher.encryptFolderName(folder.id, folder.name),
    );
  }

  private async toNoteData(note: Note): Promise<StoredRecord> {
    return encryptedNoteRecord(
      note,
      await this.cipher.encryptNote(note.id, {
        content: note.content,
        marks: note.marks,
      }),
    );
  }

  private async parseFolder(doc: FirestoreDoc): Promise<Folder> {
    const data = doc.data;
    if (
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
    if (
      data.position != null &&
      (typeof data.position !== "number" ||
        !Number.isInteger(data.position) ||
        data.position < 0)
    ) {
      throw new Error(`Invalid folder document: ${doc.id}`);
    }

    let name: string;
    if (isEncryptedFolderRecord(data)) {
      name = await this.cipher.decryptFolderName(doc.id, data.ciphertext as string);
    } else if (isLegacyFolderRecord(data)) {
      name = data.name as string;
    } else {
      throw new Error(`Invalid folder document: ${doc.id}`);
    }

    return {
      id: doc.id,
      name,
      parentId: data.parentId as string | null,
      depth: data.depth,
      createdAt: data.createdAt,
      ...(typeof data.position === "number" ? { position: data.position } : {}),
      ...(typeof data.deletedAt === "string" ? { deletedAt: data.deletedAt } : {}),
    };
  }

  private async parseNote(doc: FirestoreDoc): Promise<Note> {
    const data = doc.data;
    if (
      (data.folderId !== null && typeof data.folderId !== "string") ||
      typeof data.position !== "number" ||
      !Number.isInteger(data.position) ||
      !isTimestamp(data.createdAt) ||
      !isTimestamp(data.updatedAt)
    ) {
      throw new Error(`Invalid note document: ${doc.id}`);
    }
    if (data.deletedAt != null && !isTimestamp(data.deletedAt)) {
      throw new Error(`Invalid note document: ${doc.id}`);
    }
    if (data.pinned != null && typeof data.pinned !== "boolean") {
      throw new Error(`Invalid note document: ${doc.id}`);
    }

    let content: string;
    let marks: TextMark[];
    if (isEncryptedNoteRecord(data)) {
      const decrypted = await this.cipher.decryptNote(
        doc.id,
        data.ciphertext as string,
      );
      content = decrypted.content;
      marks = decrypted.marks;
    } else if (isLegacyNoteRecord(data)) {
      content = data.content as string;
      const parsed = parseStoredMarks(data.marks, content.length);
      if (parsed === null) {
        throw new Error(`Invalid note document: ${doc.id}`);
      }
      marks = parsed;
    } else {
      throw new Error(`Invalid note document: ${doc.id}`);
    }

    return {
      id: doc.id,
      folderId: data.folderId as string | null,
      content,
      marks,
      position: data.position,
      pinned: data.pinned === true,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      ...(typeof data.deletedAt === "string" ? { deletedAt: data.deletedAt } : {}),
    };
  }

  private async parseDocs<T>(
    docs: FirestoreDoc[],
    parse: (doc: FirestoreDoc) => Promise<T>,
  ): Promise<T[]> {
    return Promise.all(docs.map((doc) => parse(doc)));
  }

  /* ------------------------------- queries ------------------------------- */

  private async listAllFolders(): Promise<Folder[]> {
    const docs = await this.driver.list(this.foldersPath);
    return this.parseDocs(docs, (doc) => this.parseFolder(doc));
  }

  async getFolders(): Promise<Folder[]> {
    return activeFolders(await this.listAllFolders());
  }

  private async listAllNotes(): Promise<Note[]> {
    const docs = await this.driver.list(this.notesPath);
    return this.parseDocs(docs, (doc) => this.parseNote(doc));
  }

  async purgeExpiredTrash(now = this.now()): Promise<void> {
    await this.readLibrary(now);
  }

  async loadLibrary(): Promise<GuestSnapshot> {
    return this.readLibrary();
  }

  /**
   * Returns the cached library when both collections can be read locally.
   * Does not purge trash or rewrite legacy documents.
   */
  async loadLibraryFromCache(): Promise<GuestSnapshot | null> {
    if (!this.driver.listFromCache) return null;
    const [folderDocs, noteDocs] = await Promise.all([
      this.driver.listFromCache(this.foldersPath),
      this.driver.listFromCache(this.notesPath),
    ]);
    if (!folderDocs || !noteDocs) return null;
    const folders = await this.parseDocs(folderDocs, (doc) =>
      this.parseFolder(doc),
    );
    const notes = await this.parseDocs(noteDocs, (doc) => this.parseNote(doc));
    return { folders, notes };
  }

  /** Reads both collections once and drops expired trash. */
  private async readLibrary(now = this.now()): Promise<GuestSnapshot> {
    const [folderDocs, noteDocs] = await Promise.all([
      this.driver.list(this.foldersPath),
      this.driver.list(this.notesPath),
    ]);
    const folders = await this.parseDocs(folderDocs, (doc) => this.parseFolder(doc));
    const notes = await this.parseDocs(noteDocs, (doc) => this.parseNote(doc));
    const purged = purgeTrashSnapshot(folders, notes, now);
    const keptFolders = new Set(purged.folders.map((folder) => folder.id));
    const keptNotes = new Map(purged.notes.map((note) => [note.id, note]));
    const writes: FirestoreWrite[] = [];

    for (const doc of folderDocs) {
      const folder = purged.folders.find((item) => item.id === doc.id);
      if (!keptFolders.has(doc.id)) {
        writes.push({ type: "delete", path: this.foldersPath, id: doc.id });
      } else if (folder && isLegacyFolderRecord(doc.data)) {
        writes.push({
          type: "set",
          path: this.foldersPath,
          id: folder.id,
          data: await this.toFolderData(folder),
        });
      }
    }
    for (const doc of noteDocs) {
      const kept = keptNotes.get(doc.id);
      const original = notes.find((note) => note.id === doc.id);
      if (!kept) {
        writes.push({ type: "delete", path: this.notesPath, id: doc.id });
      } else if (
        original &&
        (kept.folderId !== original.folderId || isLegacyNoteRecord(doc.data))
      ) {
        writes.push({
          type: "set",
          path: this.notesPath,
          id: kept.id,
          data: await this.toNoteData(kept),
        });
      }
    }
    if (writes.length === 0) return { folders, notes };
    await this.commitInChunks(writes);
    return purged;
  }

  private async commitInChunks(writes: FirestoreWrite[]): Promise<void> {
    for (let index = 0; index < writes.length; index += 500) {
      await this.driver.commit(writes.slice(index, index + 500));
    }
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

    let folderDocs: FirestoreDoc[] | null = null;
    let noteDocs: FirestoreDoc[] | null = null;
    let foldersFromCache = false;
    let notesFromCache = false;
    let emitGeneration = 0;

    const emit = () => {
      if (!folderDocs || !noteDocs) return;
      const generation = ++emitGeneration;
      const currentFolders = folderDocs;
      const currentNotes = noteDocs;
      void (async () => {
        const folders: Folder[] = [];
        const notes: Note[] = [];
        for (const doc of currentFolders) {
          try {
            folders.push(await this.parseFolder(doc));
          } catch (error) {
            onError?.(error instanceof Error ? error : new Error(String(error)));
          }
        }
        for (const doc of currentNotes) {
          try {
            notes.push(await this.parseNote(doc));
          } catch (error) {
            onError?.(error instanceof Error ? error : new Error(String(error)));
          }
        }
        if (generation !== emitGeneration) return;
        listener({
          folders,
          notes,
          fromCache: foldersFromCache || notesFromCache,
        });
      })();
    };

    const unsubFolders = this.driver.subscribe(
      this.foldersPath,
      (snapshot) => {
        folderDocs = snapshot.docs;
        foldersFromCache = snapshot.fromCache;
        emit();
      },
      onError,
    );
    const unsubNotes = this.driver.subscribe(
      this.notesPath,
      (snapshot) => {
        noteDocs = snapshot.docs;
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
        position: nextFolderPosition(folders, parent),
        createdAt: this.now(),
      };

      await this.driver.set(
        this.foldersPath,
        folder.id,
        await this.toFolderData(folder),
      );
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
      await this.driver.set(this.foldersPath, id, await this.toFolderData(updated));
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
            data: await this.toFolderData(folder),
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
          data: await this.toNoteData(note),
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
      const writes: FirestoreWrite[] = [];
      for (const folderId of result.restoredFolderIds) {
        const folder = result.folders.find((item) => item.id === folderId) as Folder;
        writes.push({
          type: "set",
          path: this.foldersPath,
          id: folderId,
          data: await this.toFolderData(folder),
        });
      }
      for (const noteId of result.restoredNoteIds) {
        const note = result.notes.find((item) => item.id === noteId) as Note;
        writes.push({
          type: "set",
          path: this.notesPath,
          id: noteId,
          data: await this.toNoteData(note),
        });
      }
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

  async moveFolder(
    id: string,
    parentId: string | null,
    beforeFolderId?: string | null,
  ): Promise<Folder[]> {
    return this.enqueue(async () => {
      const folders = await this.listAllFolders();
      const rule = validateMoveFolder({
        folders,
        folderId: id,
        parentId,
      });
      if (!rule.ok) throw new DomainRuleError(rule.code, rule.message);

      const next = applyFolderMove(folders, id, parentId, beforeFolderId);
      const before = new Map(folders.map((folder) => [folder.id, folder]));
      const writes: FirestoreWrite[] = [];
      for (const folder of next) {
        const old = before.get(folder.id);
        if (
          old &&
          old.parentId === folder.parentId &&
          old.depth === folder.depth &&
          old.position === folder.position
        ) {
          continue;
        }
        writes.push({
          type: "set",
          path: this.foldersPath,
          id: folder.id,
          data: await this.toFolderData(folder),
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

        await this.driver.set(
          this.notesPath,
          updated.id,
          await this.toNoteData(updated),
        );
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

      await this.driver.set(
        this.notesPath,
        created.id,
        await this.toNoteData(created),
      );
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
          data: await this.toNoteData({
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
        await this.toNoteData({
          ...existing,
          deletedAt: timestamp,
          updatedAt: timestamp,
        }),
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
      await this.driver.set(this.notesPath, id, await this.toNoteData(restored));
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
        if (
          folder.position != null &&
          (!Number.isInteger(folder.position) || folder.position < 0)
        ) {
          throw new DomainRuleError(
            "INVALID_SAVE",
            "The snapshot contains a folder with an invalid position.",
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
          data: await this.toFolderData(normalized),
        });
      }
      for (const note of snapshot.notes) {
        writes.push({
          type: "set",
          path: this.notesPath,
          id: note.id,
          data: await this.toNoteData({
            ...note,
            marks: normalizedMarks.get(note.id) ?? [],
            pinned: isNotePinned(note),
          }),
        });
      }

      if (writes.length > 0) await this.commitInChunks(writes);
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
          data: await this.toFolderData({ ...folder, name: folder.name.trim() }),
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
          data: await this.toNoteData({
            ...note,
            marks,
            pinned: isNotePinned(note),
          }),
        });
      }

      if (writes.length > 0) await this.commitInChunks(writes);
    });
  }
}
