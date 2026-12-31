import { beforeEach, describe, expect, it, vi } from "vitest";

import { NOTE_LIMITS } from "@/domain/notes";
import type { Folder, Note } from "@/domain/notes";

import { FirebaseRepository } from "./FirebaseRepository";
import { MemoryFirestoreDriver } from "./MemoryFirestoreDriver";
import type { NoteCipher } from "./note-cipher";
import { runNotesRepositoryContract } from "./notes-repository.contract";
import { getTestNoteCipher } from "./test-cipher";

const driver = new MemoryFirestoreDriver();
let nowTick = 0;
let idCounter = 0;
let cipher: NoteCipher;

async function resetBackend() {
  driver.reset();
  nowTick = 0;
  idCounter = 0;
  cipher = await getTestNoteCipher();
}

function createRepo(userId = "user-1"): FirebaseRepository {
  return new FirebaseRepository(userId, driver, {
    cipher,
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
    pinned: false,
    ...overrides,
  };
}

runNotesRepositoryContract("FirebaseRepository", {
  createRepository: () => createRepo(),
  reset: resetBackend,
});

describe("FirebaseRepository cloud limits and storage shape", () => {
  beforeEach(async () => {
    await resetBackend();
  });

  it("moves a folder under another folder and updates depths", async () => {
    const repo = createRepo();
    const parent = await repo.createFolder("Parent");
    const child = await repo.createFolder("Child");

    const moved = await repo.moveFolder(child.id, parent.id);
    expect(moved.find((folder) => folder.id === child.id)).toMatchObject({
      parentId: parent.id,
      depth: 2,
    });
  });

  it("reorders a root folder to the end and keeps it outside other folders", async () => {
    const repo = createRepo();
    const home = await repo.createFolder("Home");
    const work = await repo.createFolder("Work");
    const projects = await repo.createFolder("Projects");

    await repo.moveFolder(home.id, null, null);
    const listed = await repo.getFolders();
    expect(
      listed
        .filter((folder) => folder.parentId === null)
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
        .map((folder) => folder.id),
    ).toEqual([work.id, projects.id, home.id]);
    expect(listed.find((folder) => folder.id === home.id)?.parentId).toBeNull();
  });

  it("allows multiple folders and more than two notes for authenticated users", async () => {
    const repo = createRepo();
    await repo.createFolder("One");
    await repo.createFolder("Two");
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
      content: "Note",
    });

    const storedFolder = driver.dump("users/user-1/folders")[createdFolder.id];
    const storedNote = driver.dump("users/user-1/notes")[createdNote.id];
    expect(storedFolder).toMatchObject({
      enc: 1,
      parentId: null,
      depth: 1,
      createdAt: createdFolder.createdAt,
    });
    expect(storedFolder).not.toHaveProperty("name");
    expect(String(storedFolder?.ciphertext)).toMatch(/^v1\./);
    expect(JSON.stringify(storedFolder)).not.toContain("Ideas");
    expect(storedNote).toMatchObject({
      enc: 1,
      folderId: createdFolder.id,
      position: 0,
      pinned: false,
      createdAt: createdNote.createdAt,
      updatedAt: createdNote.updatedAt,
    });
    expect(storedNote).not.toHaveProperty("content");
    expect(storedNote).not.toHaveProperty("marks");
    expect(String(storedNote?.ciphertext)).toMatch(/^v1\./);
    expect(JSON.stringify(storedNote)).not.toContain("Note");
  });

  it("stores inline marks as plain ranges, never HTML", async () => {
    const repo = createRepo();
    const created = await repo.saveNote({
      content: "Note title",
      marks: [
        { type: "bold", start: 0, end: 4 },
        { type: "code", start: 5, end: 10 },
      ],
    });

    const stored = driver.dump("users/user-1/notes")[created.id];
    expect(stored).toMatchObject({
      enc: 1,
      folderId: null,
      position: 0,
      pinned: false,
      createdAt: created.createdAt,
      updatedAt: created.updatedAt,
    });
    expect(stored).not.toHaveProperty("content");
    expect(stored).not.toHaveProperty("marks");
    expect(JSON.stringify(stored)).not.toContain("Note title");
    expect((await repo.getNotes())[0]?.marks).toEqual([
      { type: "bold", start: 0, end: 4 },
      { type: "code", start: 5, end: 10 },
    ]);
  });

  it("reads legacy notes without marks and rejects malformed marks", async () => {
    const repo = createRepo();
    const legacy = {
      folderId: null,
      content: "Old note",
      position: 0,
      createdAt: "2026-01-01T10:00:00.000Z",
      updatedAt: "2026-01-01T10:00:00.000Z",
    };
    await driver.set("users/user-1/notes", "legacy", legacy);
    expect((await repo.getNotes())[0]).toMatchObject({
      id: "legacy",
      content: "Old note",
      marks: [],
    });
    expect(driver.dump("users/user-1/notes").legacy).toMatchObject({ enc: 1 });
    expect(driver.dump("users/user-1/notes").legacy).not.toHaveProperty("content");

    await driver.set("users/user-1/notes", "bad-type", {
      ...legacy,
      marks: [{ type: "strike", start: 0, end: 2 }],
    });
    await expect(repo.getNotes()).rejects.toThrow(
      "Invalid note document: bad-type",
    );

    await driver.delete("users/user-1/notes", "bad-type");
    await driver.set("users/user-1/notes", "out-of-range", {
      ...legacy,
      marks: [{ type: "bold", start: 0, end: 99 }],
    });
    await expect(repo.getNotes()).rejects.toThrow(
      "Invalid note document: out-of-range",
    );
  });

  it("enforces the account note total on create and restore", async () => {
    const repo = createRepo();
    const seeded = Array.from(
      { length: NOTE_LIMITS.ACCOUNT_MAX_NOTES },
      (_, index) => note(`seed-${index}`, "f1", { position: index }),
    );
    await repo.importGuestSnapshot({
      folders: [folder("f1")],
      notes: [...seeded, note("trashed", null, { deletedAt: "2026-01-01T10:00:00.000Z" })],
    });

    await expect(
      repo.saveNote({ folderId: "f1", content: "Other" }),
    ).rejects.toMatchObject({ code: "ACCOUNT_NOTE_LIMIT" });
    await expect(repo.saveNote({ content: "Root" })).rejects.toMatchObject({
      code: "ACCOUNT_NOTE_LIMIT",
    });
    await expect(repo.restoreNote("trashed")).rejects.toMatchObject({
      code: "ACCOUNT_NOTE_LIMIT",
    });
    await expect(
      repo.saveNote({ id: "seed-0", folderId: null, content: "Edited" }),
    ).resolves.toMatchObject({ folderId: null, content: "Edited" });

    expect(await repo.getNotes()).toHaveLength(NOTE_LIMITS.ACCOUNT_MAX_NOTES);
  });

  it("limits authenticated accounts to their folder quota", async () => {
    const repo = createRepo();
    for (let i = 0; i < NOTE_LIMITS.ACCOUNT_MAX_FOLDERS; i += 1) {
      await repo.createFolder(`Folder ${i}`);
    }

    await expect(repo.createFolder("Other")).rejects.toMatchObject({
      code: "ACCOUNT_FOLDER_LIMIT",
    });
    expect(await repo.getFolders()).toHaveLength(NOTE_LIMITS.ACCOUNT_MAX_FOLDERS);
  });

  it("limits authenticated trash to its quota", async () => {
    const repo = createRepo();
    const trash = Array.from(
      { length: NOTE_LIMITS.ACCOUNT_MAX_TRASH },
      (_, index) =>
        note(`t-${index}`, null, { deletedAt: "2026-01-01T10:00:00.000Z" }),
    );
    await repo.importGuestSnapshot({ folders: [], notes: [...trash, note("live")] });

    await expect(repo.deleteNote("live")).rejects.toMatchObject({
      code: "ACCOUNT_TRASH_LIMIT",
    });
    expect(await repo.getTrashedNotes()).toHaveLength(NOTE_LIMITS.ACCOUNT_MAX_TRASH);
    expect(await repo.getNotes()).toHaveLength(1);
  });

  it("loads the whole library with one read per collection", async () => {
    const repo = createRepo();
    await repo.importGuestSnapshot({
      folders: [folder("f1")],
      notes: [note("n1", "f1")],
    });
    const list = vi.spyOn(driver, "list");

    const library = await repo.loadLibrary();
    expect(library.folders.map((item) => item.id)).toEqual(["f1"]);
    expect(library.notes.map((item) => item.id)).toEqual(["n1"]);
    expect(list).toHaveBeenCalledTimes(2);
    list.mockRestore();
  });

  it("reads the cached library without waiting for a server list or purging trash", async () => {
    const repo = createRepo();
    await repo.importGuestSnapshot({
      folders: [folder("f1")],
      notes: [
        note("n1", "f1"),
        note("old", "f1", { deletedAt: "2025-12-01T10:00:00.000Z" }),
      ],
    });
    const list = vi.spyOn(driver, "list");
    const listFromCache = vi.spyOn(driver, "listFromCache");

    const cached = await repo.loadLibraryFromCache();
    expect(cached?.folders.map((item) => item.id)).toEqual(["f1"]);
    expect(cached?.notes.map((item) => item.id).sort()).toEqual(["n1", "old"]);
    expect(listFromCache).toHaveBeenCalledTimes(2);
    expect(list).not.toHaveBeenCalled();

    const library = await repo.loadLibrary();
    expect(library.notes.map((item) => item.id)).toEqual(["n1"]);
    list.mockRestore();
    listFromCache.mockRestore();
  });

  it("validates saves against the live snapshot instead of re-reading", async () => {
    const repo = createRepo();
    const created = await repo.saveNote({ content: "Note" });
    await new Promise<void>((resolve) => {
      repo.subscribeLibrary(() => resolve());
    });
    const list = vi.spyOn(driver, "list");
    await repo.getNotes();
    expect(list).not.toHaveBeenCalled();
    list.mockRestore();

    await repo.saveNote({ id: created.id, content: "Note title" });
    const target = await repo.createFolder("Folder");
    await repo.saveNote({ id: created.id, folderId: target.id });
    await repo.deleteNote(created.id);
    await repo.restoreNote(created.id);

    expect(await repo.getNotes(target.id)).toMatchObject([
      { id: created.id, content: "Note title" },
    ]);
  });

  it("saves several note placements in one batch and keeps their content", async () => {
    const repo = createRepo();
    const target = await repo.createFolder("Folder");
    const a = await repo.saveNote({ content: "A" });
    const b = await repo.saveNote({ content: "B" });
    const commit = vi.spyOn(driver, "commit");

    await repo.saveNotePlacements([
      { id: a.id, folderId: target.id, position: 0 },
      { id: b.id, folderId: null, position: 0 },
    ]);
    expect(commit).toHaveBeenCalledTimes(1);
    expect(await repo.getNotes(target.id)).toMatchObject([{ id: a.id, content: "A" }]);
    commit.mockRestore();

    await expect(
      repo.saveNotePlacements([{ id: "missing", folderId: null, position: 0 }]),
    ).rejects.toMatchObject({ code: "NOTE_NOT_FOUND" });
  });

  it("notifies subscribers when another writer updates the library", async () => {
    const repo = createRepo();
    const snapshots: string[][] = [];
    const unsubscribe = repo.subscribeLibrary((snapshot) => {
      snapshots.push(snapshot.notes.map((note) => note.content));
    });

    await repo.saveNote({ content: "From another device" });
    await vi.waitFor(() => {
      expect(
        snapshots.some((contents) =>
          contents.includes("From another device"),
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
    const target = await repo.createFolder("Temp");
    await repo.saveNote({ folderId: target.id, content: "Inside" });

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
      "Invalid note document: broken",
    );
  });
});

describe("FirebaseRepository guest snapshot import", () => {
  beforeEach(async () => {
    await resetBackend();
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
    expect(driver.dump("users/user-1/notes").n1).toMatchObject({ enc: 1 });
    expect(driver.dump("users/user-1/notes").n1).not.toHaveProperty("content");
    expect((await repo.getNotes())[0]?.marks).toEqual([
      { type: "bold", start: 0, end: 4 },
      { type: "underline", start: 4, end: 9 },
    ]);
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
    await repo.saveNote({ content: "Cloud" });

    driver.failNextCommit = true;
    await expect(
      repo.importGuestSnapshot({
        folders: [folder("f1")],
        notes: [note("n1", "f1")],
      }),
    ).rejects.toThrow();

    expect((await repo.getNotes()).map((n) => n.content)).toEqual(["Cloud"]);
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

  it("counts the note total when validating snapshots", async () => {
    const repo = createRepo();
    const notes = Array.from(
      { length: NOTE_LIMITS.ACCOUNT_MAX_NOTES + 1 },
      (_, index) => note(`n${index + 1}`, index % 2 ? "f1" : null, { position: index }),
    );

    await expect(
      repo.importGuestSnapshot({
        folders: [folder("f1")],
        notes,
      }),
    ).rejects.toMatchObject({ code: "ACCOUNT_NOTE_LIMIT" });
  });

  it("rejects a note body over the content cap and stores pins", async () => {
    const repo = createRepo();
    await expect(
      repo.saveNote({ content: "x".repeat(NOTE_LIMITS.MAX_NOTE_CONTENT_LENGTH + 1) }),
    ).rejects.toMatchObject({ code: "NOTE_CONTENT_TOO_LONG" });

    const created = await repo.saveNote({ content: "Cloud note" });
    expect(created.pinned).toBe(false);
    const pinned = await repo.saveNote({ id: created.id, pinned: true });
    expect(pinned.pinned).toBe(true);
    expect(driver.dump("users/user-1/notes")[created.id]).toMatchObject({
      pinned: true,
    });
  });

  it("reads a legacy note without a pin as unpinned", async () => {
    const repo = createRepo();
    await driver.set("users/user-1/notes", "legacy-pin", {
      folderId: null,
      content: "Old note",
      marks: [],
      position: 0,
      createdAt: "2026-01-01T10:00:00.000Z",
      updatedAt: "2026-01-01T10:00:00.000Z",
    });
    expect((await repo.getNotes())[0]).toMatchObject({
      id: "legacy-pin",
      pinned: false,
    });
  });
});
