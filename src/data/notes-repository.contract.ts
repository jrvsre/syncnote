import { beforeEach, describe, expect, it } from "vitest";

import type { Note } from "@/domain/notes";

import type { NotesRepository } from "./notes-repository";

export interface RepositoryContractTarget {
  createRepository: () => NotesRepository;
  reset?: () => void | Promise<void>;
}

/**
 * Shared behavioral contract for every `NotesRepository` implementation.
 *
 * It only exercises behavior common to guest and authenticated repositories
 * (single folder, at most two notes). Implementation-specific quotas and
 * cloud limits live in each repository's own test file.
 */
export function runNotesRepositoryContract(
  name: string,
  { createRepository, reset }: RepositoryContractTarget,
): void {
  describe(`${name} contract`, () => {
    beforeEach(async () => {
      await reset?.();
    });

    it("starts empty and persists folders and notes across instances", async () => {
      const repo = createRepository();
      expect(await repo.getFolders()).toEqual([]);
      expect(await repo.getNotes()).toEqual([]);

      const folder = await repo.createFolder("Ideas");
      expect(folder).toMatchObject({
        name: "Ideas",
        parentId: null,
        depth: 1,
      });

      const note = await repo.saveNote({ content: "Primera nota" });
      expect(note).toMatchObject({
        folderId: null,
        content: "Primera nota",
        position: 0,
      });

      const fresh = createRepository();
      expect(await fresh.getFolders()).toEqual([folder]);
      expect(await fresh.getNotes()).toEqual([note]);
    });

    it("renames folders, validates names and rejects missing parents", async () => {
      const repo = createRepository();
      const folder = await repo.createFolder("Vieja");

      const renamed = await repo.renameFolder(folder.id, "  Nueva  ");
      expect(renamed.name).toBe("Nueva");
      expect((await createRepository().getFolders())[0].name).toBe("Nueva");

      await expect(repo.createFolder("   ")).rejects.toMatchObject({
        code: "EMPTY_FOLDER_NAME",
      });
      await expect(
        repo.createFolder("x".repeat(81)),
      ).rejects.toMatchObject({ code: "FOLDER_NAME_TOO_LONG" });

      // Free the folder slot first so guest quotas do not mask validation.
      await repo.deleteFolder(folder.id);
      await expect(
        repo.createFolder("Hija", "no-existe"),
      ).rejects.toMatchObject({ code: "FOLDER_NOT_FOUND" });
      await expect(repo.renameFolder("missing", "Nombre")).rejects.toMatchObject({
        code: "FOLDER_NOT_FOUND",
      });
    });

    it("updates and deletes notes, ignoring unknown ids", async () => {
      const repo = createRepository();
      const note = await repo.saveNote({ content: "Original" });
      const edited = await repo.saveNote({
        id: note.id,
        content: "Editada",
      });

      expect(edited).toMatchObject({
        id: note.id,
        content: "Editada",
        createdAt: note.createdAt,
      });
      expect(await repo.getNotes()).toEqual([edited]);

      await repo.deleteNote("missing");
      await repo.deleteNote(note.id);
      await repo.deleteNote(note.id);
      expect(await repo.getNotes()).toEqual([]);
    });

    it("moves a note into a folder and keeps positions consistent", async () => {
      const repo = createRepository();
      const folder = await repo.createFolder("Destino");
      const noteA = await repo.saveNote({ content: "A" });
      const noteB = await repo.saveNote({ content: "B" });

      const moved = await repo.saveNote({
        id: noteA.id,
        folderId: folder.id,
        position: 0,
      });
      expect(moved.folderId).toBe(folder.id);
      expect(moved.position).toBe(0);

      const folderNotes = await repo.getNotes(folder.id);
      expect(folderNotes.map((n: Note) => n.id)).toEqual([noteA.id]);
      expect((await repo.getNotes(null)).map((n: Note) => n.id)).toEqual([
        noteB.id,
      ]);
    });

    it("moves a folder with notes to the trash and can restore it", async () => {
      const repo = createRepository();
      const folder = await repo.createFolder("Temporal");
      const rootNote = await repo.saveNote({ content: "Raíz" });
      const folderNote = await repo.saveNote({
        folderId: folder.id,
        content: "Dentro",
      });

      await repo.deleteFolder(folder.id);
      await repo.deleteFolder(folder.id);

      expect(await repo.getFolders()).toEqual([]);
      expect((await repo.getTrashedFolders()).map((item) => item.id)).toEqual([
        folder.id,
      ]);
      expect(await repo.getNotes()).toEqual([
        expect.objectContaining({ id: rootNote.id, folderId: null }),
      ]);
      expect((await repo.getTrashedNotes()).map((note) => note.id)).toEqual([
        folderNote.id,
      ]);

      await repo.restoreFolder(folder.id);
      expect((await repo.getFolders()).map((item) => item.id)).toEqual([folder.id]);
      expect((await repo.getNotes(folder.id)).map((note) => note.id)).toEqual([
        folderNote.id,
      ]);
    });

    it("permanently deletes a folder that has no notes", async () => {
      const repo = createRepository();
      const folder = await repo.createFolder("Vacía");
      await repo.deleteFolder(folder.id);
      expect(await repo.getFolders()).toEqual([]);
      expect(await repo.getTrashedFolders()).toEqual([]);
    });

    it("persists inline marks separately from the plain-text body", async () => {
      const repo = createRepository();
      const marks = [
        { type: "bold" as const, start: 0, end: 4 },
        { type: "highlight" as const, start: 5, end: 10 },
      ];
      const created = await repo.saveNote({
        content: "Hola mundo libre",
        marks,
      });

      expect(created.content).toBe("Hola mundo libre");
      expect(created.marks).toEqual(marks);
      expect((await createRepository().getNotes())[0]).toMatchObject({
        content: "Hola mundo libre",
        marks,
      });

      // A plain text edit without explicit marks keeps them aligned.
      const edited = await repo.saveNote({
        id: created.id,
        content: "Hola mundo libre!",
      });
      expect(edited.marks).toEqual(marks);

      // Explicit marks replace the previous formatting, even if empty.
      const cleared = await repo.saveNote({
        id: created.id,
        content: "Hola mundo libre!",
        marks: [],
      });
      expect(cleared.marks).toEqual([]);
    });

    it("keeps deleted notes in the trash until they are restored or emptied", async () => {
      const repo = createRepository();
      const note = await repo.saveNote({ content: "Temporal" });

      await repo.deleteNote(note.id);
      expect(await repo.getNotes()).toEqual([]);
      const trashed = await repo.getTrashedNotes();
      expect(trashed).toHaveLength(1);
      expect(trashed[0]?.id).toBe(note.id);
      expect(trashed[0]?.deletedAt).toBeTruthy();

      const restored = await repo.restoreNote(note.id);
      expect(restored.deletedAt).toBeFalsy();
      expect((await repo.getNotes()).map((item) => item.id)).toEqual([note.id]);
      expect(await repo.getTrashedNotes()).toEqual([]);

      await repo.deleteNote(note.id);
      await repo.emptyTrash();
      expect(await repo.getNotes()).toEqual([]);
      expect(await repo.getTrashedNotes()).toEqual([]);
    });

    it("rejects notes pointing to missing folders", async () => {
      const repo = createRepository();
      await expect(
        repo.saveNote({ folderId: "no-existe", content: "Huérfana" }),
      ).rejects.toMatchObject({ code: "FOLDER_NOT_FOUND" });
    });
  });
}
