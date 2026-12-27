import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Folder, Note } from "@/domain/notes";

import { FirebaseRepository } from "./FirebaseRepository";
import { MemoryFirestoreDriver } from "./MemoryFirestoreDriver";
import { runNotesRepositoryContract } from "./notes-repository.contract";

const driver = new MemoryFirestoreDriver();
let nowTick = 0;
let idCounter = 0;

function resetBackend() {
  driver.reset();
  nowTick = 0;
  idCounter = 0;
}

function createRepo(userId = "user-1"): FirebaseRepository {
  return new FirebaseRepository(userId, driver, {
    now: () =>
      `2026-01-01T10:00:${String(Math.min(nowTick++, 59)).padStart(2, "0")}.000Z`,
    newId: () => `id-${++idCounter}`,
  });
}

function folder(id: string, overrides: Partial<Folder> = {}): Folder {
  return {
    id,
    name: id,
    parentId: null,
    depth: 1,
    createdAt: "2026-01-01T10:00:00.000Z",
    ...overrides,
  };
}

function note(
  id: string,
  folderId: string | null = null,
  overrides: Partial<Note> = {},
): Note {
  return {
    id,
    folderId,
    content: `Contenido ${id}`,
    marks: [],
    position: 0,
    createdAt: "2026-01-01T10:00:00.000Z",
    updatedAt: "2026-01-01T10:00:00.000Z",
    ...overrides,
  };
}

runNotesRepositoryContract("FirebaseRepository", {
  createRepository: () => createRepo(),
  reset: resetBackend,
});

describe("FirebaseRepository cloud limits and storage shape", () => {
  beforeEach(() => {
    resetBackend();
  });

  it("moves a folder under another folder and updates depths", async () => {
    const repo = createRepo();
    const parent = await repo.createFolder("Padre");
    const child = await repo.createFolder("Hija");

    const moved = await repo.moveFolder(child.id, parent.id);
    expect(moved.find((folder) => folder.id === child.id)).toMatchObject({
      parentId: parent.id,
      depth: 2,
    });
  });

  it("allows multiple folders and more than two notes for authenticated users", async () => {
    const repo = createRepo();
    await repo.createFolder("Uno");
    await repo.createFolder("Dos");
    await repo.saveNote({ content: "N1" });
    await repo.saveNote({ content: "N2" });
    await repo.saveNote({ content: "N3" });

    expect(await repo.getFolders()).toHaveLength(2);
    expect(await repo.getNotes()).toHaveLength(3);
  });

  it("stores records without duplicating the document id inside the data", async () => {
    const repo = createRepo();
    const createdFolder = await repo.createFolder("Ideas");
    const createdNote = await repo.saveNote({
      folderId: createdFolder.id,
      content: "Hola",
    });

    expect(driver.dump("users/user-1/folders")).toEqual({
      [createdFolder.id]: {
        name: "Ideas",
        parentId: null,
        depth: 1,
        createdAt: createdFolder.createdAt,
      },
    });
    expect(driver.dump("users/user-1/notes")).toEqual({
      [createdNote.id]: {
        folderId: createdFolder.id,
        content: "Hola",
        marks: [],
        position: 0,
        createdAt: createdNote.createdAt,
        updatedAt: createdNote.updatedAt,
      },
    });
  });

  it("stores inline marks as plain ranges, never HTML", async () => {
    const repo = createRepo();
    const created = await repo.saveNote({
      content: "Hola mundo",
      marks: [
        { type: "bold", start: 0, end: 4 },
        { type: "code", start: 5, end: 10 },
      ],
    });

    expect(driver.dump("users/user-1/notes")).toEqual({
      [created.id]: {
        folderId: null,
        content: "Hola mundo",
        marks: [
          { type: "bold", start: 0, end: 4 },
          { type: "code", start: 5, end: 10 },
        ],
        position: 0,
        createdAt: created.createdAt,
        updatedAt: created.updatedAt,
      },
    });
  });

  it("reads legacy notes without marks and rejects malformed marks", async () => {
    const repo = createRepo();
    const legacy = {
      folderId: null,
      content: "Nota antigua",
      position: 0,
      createdAt: "2026-01-01T10:00:00.000Z",
      updatedAt: "2026-01-01T10:00:00.000Z",
    };
    await driver.set("users/user-1/notes", "legacy", legacy);
    expect((await repo.getNotes())[0]).toMatchObject({
      id: "legacy",
      content: "Nota antigua",
      marks: [],
    });

    await driver.set("users/user-1/notes", "bad-type", {
      ...legacy,
      marks: [{ type: "strike", start: 0, end: 2 }],
    });
    await expect(repo.getNotes()).rejects.toThrow(
      "Documento de nota inválido: bad-type",
    );

    await driver.delete("users/user-1/notes", "bad-type");
    await driver.set("users/user-1/notes", "out-of-range", {
      ...legacy,
      marks: [{ type: "bold", start: 0, end: 99 }],
    });
    await expect(repo.getNotes()).rejects.toThrow(
      "Documento de nota inválido: out-of-range",
    );
  });

  it("enforces the 3 notes per folder capacity on create and move", async () => {
    const repo = createRepo();
    const target = await repo.createFolder("Llena");
    const rootNote = await repo.saveNote({ content: "Raíz" });
    for (let i = 1; i <= 3; i += 1) {
      await repo.saveNote({ folderId: target.id, content: `N${i}` });
    }

    await expect(
      repo.saveNote({ folderId: target.id, content: "Cuarta" }),
    ).rejects.toMatchObject({ code: "FOLDER_CAPACITY_LIMIT" });
    await expect(
      repo.saveNote({ id: rootNote.id, folderId: target.id }),
    ).rejects.toMatchObject({ code: "FOLDER_CAPACITY_LIMIT" });

    expect(await repo.getNotes(target.id)).toHaveLength(3);
  });

  it("enforces the 3 unfiled notes capacity on create, move, and restore", async () => {
    const repo = createRepo();
    const target = await repo.createFolder("Carpeta");
    const filed = await repo.saveNote({ folderId: target.id, content: "Dentro" });
    const trashed = await repo.saveNote({ content: "Papelera" });
    await repo.deleteNote(trashed.id);
    const first = await repo.saveNote({ content: "R1" });
    await repo.saveNote({ content: "R2" });
    await repo.saveNote({ content: "R3" });

    await expect(repo.saveNote({ content: "R4" })).rejects.toMatchObject({
      code: "UNFILED_CAPACITY_LIMIT",
    });
    await expect(
      repo.saveNote({ id: filed.id, folderId: null }),
    ).rejects.toMatchObject({ code: "UNFILED_CAPACITY_LIMIT" });
    await expect(repo.restoreNote(trashed.id)).rejects.toMatchObject({
      code: "UNFILED_CAPACITY_LIMIT",
    });
    await expect(
      repo.saveNote({ id: first.id, content: "R1 editada" }),
    ).resolves.toMatchObject({ content: "R1 editada" });

    expect(await repo.getNotes(null)).toHaveLength(3);
  });

  it("limits authenticated accounts to 3 folders", async () => {
    const repo = createRepo();
    await repo.createFolder("Uno");
    await repo.createFolder("Dos");
    await repo.createFolder("Tres");

    await expect(repo.createFolder("Cuatro")).rejects.toMatchObject({
      code: "ACCOUNT_FOLDER_LIMIT",
    });
    expect(await repo.getFolders()).toHaveLength(3);
  });

  it("limits authenticated trash to 5 notes", async () => {
    const repo = createRepo();
    const target = await repo.createFolder("Carpeta");
    const notes = [];
    for (let i = 1; i <= 6; i += 1) {
      notes.push(
        await repo.saveNote({
          folderId: i <= 3 ? target.id : null,
          content: `N${i}`,
        }),
      );
    }
    for (let i = 0; i < 5; i += 1) {
      await repo.deleteNote(notes[i].id);
    }
    await expect(repo.deleteNote(notes[5].id)).rejects.toMatchObject({
      code: "ACCOUNT_TRASH_LIMIT",
    });
    expect(await repo.getTrashedNotes()).toHaveLength(5);
    expect(await repo.getNotes()).toHaveLength(1);
  });

  it("notifies subscribers when another writer updates the library", async () => {
    const repo = createRepo();
    const snapshots: string[][] = [];
    const unsubscribe = repo.subscribeLibrary((snapshot) => {
      snapshots.push(snapshot.notes.map((note) => note.content));
    });

    await repo.saveNote({ content: "Desde otro dispositivo" });
    await vi.waitFor(() => {
      expect(
        snapshots.some((contents) =>
          contents.includes("Desde otro dispositivo"),
        ),
      ).toBe(true);
    });
    unsubscribe();
  });

  it("serializes rapid edits so the last write wins", async () => {
    const repo = createRepo();
    const created = await repo.saveNote({ content: "v0" });

    await Promise.all([
      repo.saveNote({ id: created.id, content: "v1" }),
      repo.saveNote({ id: created.id, content: "v2" }),
      repo.saveNote({ id: created.id, content: "v3" }),
    ]);

    expect((await repo.getNotes())[0].content).toBe("v3");
  });

  it("rolls back a failed folder deletion batch", async () => {
    const repo = createRepo();
    const target = await repo.createFolder("Temporal");
    await repo.saveNote({ folderId: target.id, content: "Dentro" });

    driver.failNextCommit = true;
    await expect(repo.deleteFolder(target.id)).rejects.toThrow();

    const folders = await repo.getFolders();
    const notes = await repo.getNotes();
    expect(folders.map((f) => f.id)).toEqual([target.id]);
    expect(notes[0].folderId).toBe(target.id);
  });

  it("reports invalid stored documents instead of returning corrupt records", async () => {
    await driver.set("users/user-1/notes", "broken", { content: 42 });
    await expect(createRepo().getNotes()).rejects.toThrow(
      "Documento de nota inválido: broken",
    );
  });
});

describe("FirebaseRepository guest snapshot import", () => {
  beforeEach(() => {
    resetBackend();
  });

  it("imports folders and notes with their original ids in a single batch", async () => {
    const repo = createRepo();
    const snapshot = {
      folders: [folder("f1", { name: "  Ideas  " })],
      notes: [
        note("n1", "f1", {
          marks: [
            { type: "bold" as const, start: 0, end: 4 },
            { type: "underline" as const, start: 4, end: 9 },
          ],
        }),
      ],
    };

    await repo.importGuestSnapshot(snapshot);

    expect(await repo.getFolders()).toEqual([
      folder("f1", { name: "Ideas" }),
    ]);
    expect(await repo.getNotes()).toEqual(snapshot.notes);
    expect(driver.dump("users/user-1/notes").n1).toMatchObject({
      marks: [
        { type: "bold", start: 0, end: 4 },
        { type: "underline", start: 4, end: 9 },
      ],
    });
  });

  it("rejects snapshots containing malformed marks", async () => {
    const repo = createRepo();

    await expect(
      repo.importGuestSnapshot({
        folders: [],
        notes: [
          note("n1", null, {
            marks: [{ type: "bold", start: 0, end: 999 }],
          }),
        ],
      }),
    ).rejects.toMatchObject({ code: "INVALID_SAVE" });
    expect(await repo.getNotes()).toEqual([]);
  });

  it("keeps existing cloud data intact when the import batch fails", async () => {
    const repo = createRepo();
    await repo.saveNote({ content: "Nube" });

    driver.failNextCommit = true;
    await expect(
      repo.importGuestSnapshot({
        folders: [folder("f1")],
        notes: [note("n1", "f1")],
      }),
    ).rejects.toThrow();

    expect((await repo.getNotes()).map((n) => n.content)).toEqual(["Nube"]);
    expect(await repo.getFolders()).toEqual([]);
  });

  it("rejects invalid snapshots before writing anything", async () => {
    const repo = createRepo();

    await expect(
      repo.importGuestSnapshot({
        folders: [],
        notes: [note("n1", "missing-folder")],
      }),
    ).rejects.toMatchObject({ code: "FOLDER_NOT_FOUND" });

    await expect(
      repo.importGuestSnapshot({
        folders: [folder("f1", { depth: 2 })],
        notes: [],
      }),
    ).rejects.toMatchObject({ code: "FOLDER_DEPTH_LIMIT" });

    await expect(
      repo.importGuestSnapshot({
        folders: [folder("f1"), folder("f1")],
        notes: [],
      }),
    ).rejects.toMatchObject({ code: "INVALID_SAVE" });

    expect(await repo.getFolders()).toEqual([]);
    expect(await repo.getNotes()).toEqual([]);
  });

  it("counts notes per folder when validating snapshots", async () => {
    const repo = createRepo();
    const notes = Array.from({ length: 6 }, (_, index) =>
      note(`n${index + 1}`, "f1", { position: index }),
    );

    await expect(
      repo.importGuestSnapshot({
        folders: [folder("f1")],
        notes,
      }),
    ).rejects.toMatchObject({ code: "FOLDER_CAPACITY_LIMIT" });

    await expect(
      repo.importGuestSnapshot({
        folders: [],
        notes: notes.map((item) => ({ ...item, folderId: null })),
      }),
    ).rejects.toMatchObject({ code: "UNFILED_CAPACITY_LIMIT" });
  });
});
