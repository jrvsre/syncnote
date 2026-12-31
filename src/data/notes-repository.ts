import type { Folder, Note } from "@/domain/notes";

/**
 * Unified persistence contract.
 *
 * `LocalGuestRepository` (guest mode) and `FirebaseRepository` (Cloud
 * Firestore) implement the same interface so the UI and the store stay
 * agnostic of the data source.
 */
export interface NotesRepository {
  /** Active folders only. Trashed folders are returned by `getTrashedFolders`. */
  getFolders(): Promise<Folder[]>;
  createFolder(
    name: string,
    parentId?: string | null,
    id?: string,
  ): Promise<Folder>;
  renameFolder(id: string, name: string): Promise<Folder>;
  deleteFolder(id: string): Promise<void>;
  getNotes(folderId?: string | null): Promise<Note[]>;
  /** Inserts a new note or updates an existing one (matched by `id`). */
  saveNote(note: Partial<Note>): Promise<Note>;
  deleteNote(id: string): Promise<void>;
  getTrashedNotes(): Promise<Note[]>;
  getTrashedFolders(): Promise<Folder[]>;
  restoreNote(id: string): Promise<Note>;
  restoreFolder(id: string): Promise<void>;
  deleteNoteForever(id: string): Promise<void>;
  deleteFolderForever(id: string): Promise<void>;
  emptyTrash(): Promise<void>;
  purgeExpiredTrash(now?: string): Promise<void>;
  moveFolder(
    id: string,
    parentId: string | null,
    beforeFolderId?: string | null,
  ): Promise<Folder[]>;
}

export interface GuestSnapshot {
  folders: Folder[];
  notes: Note[];
}

/** Local guest persistence, including the helpers used for cloud migration. */
export interface GuestRepository extends NotesRepository {
  /** Extracts all local guest data so it can be imported into an account. */
  dump(): Promise<GuestSnapshot>;
  /** Replaces the local snapshot (used by tests/import flows). */
  bulkInsert(payload: GuestSnapshot): Promise<void>;
  /** Clears local guest data after a successful migration. */
  clear(): Promise<void>;
}

export interface CloudLibrarySnapshot {
  folders: Folder[];
  notes: Note[];
  fromCache: boolean;
}

/** Cloud persistence, which can also receive a guest snapshot atomically. */
export interface CloudNotesRepository extends NotesRepository {
  /**
   * Imports a guest snapshot in a single atomic write. On failure nothing is
   * written; if it succeeds the caller may safely clear the local copy.
   */
  importGuestSnapshot(snapshot: GuestSnapshot): Promise<void>;
  /**
   * Adds guest folders and notes that are not already in the account.
   * Existing cloud documents are left untouched.
   */
  mergeGuestSnapshot(snapshot: GuestSnapshot): Promise<void>;
  /**
   * Loads every folder and note, including trash, in one pass after
   * removing expired trash.
   */
  loadLibrary?(): Promise<GuestSnapshot>;
  /**
   * Decrypts the last cached library without waiting for the server.
   * Returns null when the cache cannot be read.
   */
  loadLibraryFromCache?(): Promise<GuestSnapshot | null>;
  /** Saves folder and position changes of several notes in one atomic write. */
  saveNotePlacements?(
    placements: readonly Pick<Note, "id" | "folderId" | "position">[],
  ): Promise<void>;
  /**
   * Live folders and notes for the signed-in account, including trash.
   * Returns an unsubscribe function.
   */
  subscribeLibrary?(
    listener: (snapshot: CloudLibrarySnapshot) => void,
    onError?: (error: Error) => void,
  ): () => void;
}
