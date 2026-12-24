import type { Folder, Note } from "@/domain/notes";

/**
 * Unified persistence contract.
 *
 * `LocalGuestRepository` (this phase) and `SupabaseRepository` (Phase 2)
 * implement the same interface so the UI and the store stay agnostic of the
 * data source.
 */
export interface NotesRepository {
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
}

export interface GuestSnapshot {
  folders: Folder[];
  notes: Note[];
}
