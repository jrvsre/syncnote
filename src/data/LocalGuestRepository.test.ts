import { describe, expect, it } from "vitest";

import { DomainRuleError } from "@/domain/notes";

import { LocalGuestRepository } from "./LocalGuestRepository";
import type { StorageLike } from "./LocalGuestRepository";
import { runNotesRepositoryContract } from "./notes-repository.contract";

class MemoryStorage implements StorageLike {
  private readonly data = new Map<string, string>();

  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }

  clear(): void {
    this.data.clear();
  }
}

function makeRepository(storage = new MemoryStorage()) {
  let counter = 0;
  const timestamps = [
    "2026-01-01T10:00:00.000Z",
    "2026-01-01T10:00:01.000Z",
    "2026-01-01T10:00:02.000Z",
    "2026-01-01T10:00:03.000Z",
    "2026-01-01T10:00:04.000Z",
  ];
  let tick = 0;

  const repository = new LocalGuestRepository(storage, {
    newId: () => `id-${(counter += 1)}`,
    now: () => timestamps[Math.min(tick++, timestamps.length - 1)],
  });

  return { repository, storage };
}

describe("LocalGuestRepository", () => {
  it("starts empty and persists folders and notes across instances", async () => {
    const storage = new MemoryStorage();
    const first = makeRepository(storage).repository;

    expect(await first.getFolders()).toEqual([]);
    expect(await first.getNotes()).toEqual([]);

    const folder = await first.createFolder("Ideas");
    expect(folder).toMatchObject({
      id: "id-1",
      name: "Ideas",
      parentId: null,
      depth: 1,
    });

    const note = await first.saveNote({ content: "First note" });
    expect(note).toMatchObject({
      id: "id-2",
      folderId: null,
      content: "First note",
      position: 0,
    });

    // A brand new instance reading the same storage sees the same data.
    const second = new LocalGuestRepository(storage, {
      newId: () => "unused",
    });
    expect(await second.getFolders()).toEqual([folder]);
    expect(await second.getNotes()).toEqual([note]);
  });

  it("enforces the guest quota of 1 folder at repository level", async () => {
    const { repository } = makeRepository();
    await repository.createFolder("Only");

    const error = await repository.createFolder("Second").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DomainRuleError);
    expect((error as DomainRuleError).code).toBe("GUEST_FOLDER_LIMIT");
    expect(await repository.getFolders()).toHaveLength(1);
  });

  it("enforces the guest quota of 2 notes at repository level", async () => {
    const { repository } = makeRepository();
    await repository.saveNote({ content: "One" });
    await repository.saveNote({ content: "Two" });

    const error = await repository
      .saveNote({ content: "Three" })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DomainRuleError);
    expect((error as DomainRuleError).code).toBe("GUEST_NOTE_LIMIT");
    expect(await repository.getNotes()).toHaveLength(2);

    // Updating an existing note is always allowed, even at the quota.
    const notes = await repository.getNotes();
    const updated = await repository.saveNote({
      id: notes[0].id,
      content: "One edited",
    });
    expect(updated.content).toBe("One edited");
    expect(await repository.getNotes()).toHaveLength(2);
  });

  it("validates folder names and missing parents", async () => {
    const { repository } = makeRepository();

    await expect(repository.createFolder("   ")).rejects.toMatchObject({
      code: "EMPTY_FOLDER_NAME",
    });
    await expect(
      repository.createFolder("x".repeat(81)),
    ).rejects.toMatchObject({ code: "FOLDER_NAME_TOO_LONG" });
    await expect(
      repository.createFolder("Child", "missing-folder"),
    ).rejects.toMatchObject({ code: "FOLDER_NOT_FOUND" });
  });

  it("renames a folder and persists the new name", async () => {
    const storage = new MemoryStorage();
    const { repository } = makeRepository(storage);

    const folder = await repository.createFolder("Old");
    const renamed = await repository.renameFolder(folder.id, "  New  ");
    expect(renamed.name).toBe("New");

    const reloaded = new LocalGuestRepository(storage);
    expect((await reloaded.getFolders())[0].name).toBe("New");

    await expect(repository.renameFolder(folder.id, "")).rejects.toMatchObject({
      code: "EMPTY_FOLDER_NAME",
    });
    await expect(
      repository.renameFolder("missing", "Name"),
    ).rejects.toMatchObject({ code: "FOLDER_NOT_FOUND" });
  });

  it("moves a folder with notes to the trash instead of the root", async () => {
    const storage = new MemoryStorage();
    const { repository } = makeRepository(storage);

    const folder = await repository.createFolder("Temp");
    const rootNote = await repository.saveNote({ content: "Root" });
    const folderNote = await repository.saveNote({
      folderId: folder.id,
      content: "Inside",
    });

    await repository.deleteFolder(folder.id);

    expect(await repository.getFolders()).toEqual([]);
    expect(await repository.getTrashedFolders()).toHaveLength(1);
    expect((await repository.getNotes()).map((note) => note.id)).toEqual([
      rootNote.id,
    ]);
    expect((await repository.getTrashedNotes()).map((note) => note.id)).toEqual([
      folderNote.id,
    ]);

    await expect(repository.deleteFolder(folder.id)).resolves.toBeUndefined();
  });

  it("rejects deleting a folder when the trash cannot hold its notes", async () => {
    const { repository } = makeRepository();
    const loose = await repository.saveNote({ content: "Loose" });
    await repository.deleteNote(loose.id);
    const folder = await repository.createFolder("Full");
    await repository.saveNote({ folderId: folder.id, content: "One" });
    await repository.saveNote({ folderId: folder.id, content: "Two" });

    await expect(repository.deleteFolder(folder.id)).rejects.toMatchObject({
      code: "GUEST_TRASH_LIMIT",
    });
    expect(await repository.getFolders()).toHaveLength(1);
    expect(await repository.getTrashedNotes()).toHaveLength(1);
  });

  it("deletes notes and ignores unknown ids", async () => {
    const { repository } = makeRepository();
    const note = await repository.saveNote({ content: "Delete" });

    await repository.deleteNote(note.id);
    await repository.deleteNote("missing");
    expect(await repository.getNotes()).toEqual([]);
    expect(await repository.getTrashedNotes()).toHaveLength(1);
  });

  it("limits guest trash to 2 notes", async () => {
    const { repository } = makeRepository();
    const first = await repository.saveNote({ content: "One" });
    const second = await repository.saveNote({ content: "Two" });
    await repository.deleteNote(first.id);
    await repository.deleteNote(second.id);
    const third = await repository.saveNote({ content: "Three" });

    await expect(repository.deleteNote(third.id)).rejects.toMatchObject({
      code: "GUEST_TRASH_LIMIT",
    });
    expect(await repository.getTrashedNotes()).toHaveLength(2);
    expect(await repository.getNotes()).toHaveLength(1);
  });

  it("lets a guest create a note after moving one to the trash", async () => {
    const { repository } = makeRepository();
    const first = await repository.saveNote({ content: "One" });
    await repository.saveNote({ content: "Two" });
    await repository.deleteNote(first.id);
    await expect(repository.saveNote({ content: "Three" })).resolves.toMatchObject({
      content: "Three",
    });
  });

  it("moves a note between folders and keeps positions consistent", async () => {
    const { repository } = makeRepository();
    const folder = await repository.createFolder("Target");
    const noteA = await repository.saveNote({ content: "A" });
    const noteB = await repository.saveNote({ content: "B" });

    const moved = await repository.saveNote({
      id: noteA.id,
      folderId: folder.id,
      position: 0,
    });
    expect(moved.folderId).toBe(folder.id);
    expect(moved.position).toBe(0);

    const folderNotes = await repository.getNotes(folder.id);
    expect(folderNotes.map((n) => n.id)).toEqual([noteA.id]);
    expect((await repository.getNotes(null)).map((n) => n.id)).toEqual([noteB.id]);
  });

  it("exposes dump/bulkInsert/clear for the future account migration", async () => {
    const { repository, storage } = makeRepository();
    const folder = await repository.createFolder("Local");
    const note = await repository.saveNote({ content: "Migrate" });

    const dump = await repository.dump();
    expect(dump).toEqual({
      folders: [folder],
      notes: [note],
    });

    await repository.clear();
    expect(await repository.getFolders()).toEqual([]);
    expect(await repository.getNotes()).toEqual([]);
    expect(storage.getItem("mynotes:guest:v1")).toBeNull();

    await repository.bulkInsert(dump);
    expect(await repository.getFolders()).toEqual([folder]);
    expect(await repository.getNotes()).toEqual([note]);
  });

  it("recovers gracefully from corrupted storage", async () => {
    const storage = new MemoryStorage();
    storage.setItem("mynotes:guest:v1", "{not valid json");
    const { repository } = makeRepository(storage);

    expect(await repository.getFolders()).toEqual([]);
    expect(await repository.getNotes()).toEqual([]);
  });

  it("loads legacy notes without marks and keeps persisted marks", async () => {
    const storage = new MemoryStorage();
    storage.setItem(
      "mynotes:guest:v1",
      JSON.stringify({
        version: 1,
        folders: [],
        notes: [
          {
            id: "legacy",
            folderId: null,
            content: "Old note",
            position: 0,
            createdAt: "2025-12-01T09:00:00.000Z",
            updatedAt: "2025-12-01T09:00:00.000Z",
          },
          {
            id: "formatted",
            folderId: null,
            content: "Note title",
            marks: [
              { type: "bold", start: 0, end: 4 },
              { type: "highlight", start: 5, end: 10 },
            ],
            position: 1,
            createdAt: "2025-12-01T09:00:00.000Z",
            updatedAt: "2025-12-01T09:00:00.000Z",
          },
        ],
      }),
    );

    const notes = await makeRepository(storage).repository.getNotes();
    expect(notes[0].marks).toEqual([]);
    expect(notes[1].marks).toEqual([
      { type: "bold", start: 0, end: 4 },
      { type: "highlight", start: 5, end: 10 },
    ]);
  });

  it("purges trash older than 10 days", async () => {
    const storage = new MemoryStorage();
    let now = "2026-01-01T10:00:00.000Z";
    const repository = new LocalGuestRepository(storage, {
      now: () => now,
      newId: () => "note-1",
    });
    await repository.saveNote({ content: "Old" });
    await repository.deleteNote("note-1");
    now = "2026-01-11T10:00:00.000Z";
    await repository.purgeExpiredTrash();
    expect(await repository.getNotes()).toEqual([]);
    expect(await repository.getTrashedNotes()).toEqual([]);
  });

  it("rejects a note body over the content cap and persists pins", async () => {
    const repository = makeRepository().repository;
    await expect(
      repository.saveNote({ content: "x".repeat(20_001) }),
    ).rejects.toMatchObject({ code: "NOTE_CONTENT_TOO_LONG" });

    const note = await repository.saveNote({ content: "Keep me" });
    const pinned = await repository.saveNote({ id: note.id, pinned: true });
    expect(pinned.pinned).toBe(true);
    expect((await repository.getNotes())[0]?.pinned).toBe(true);
  });
});

const contractStorage = new MemoryStorage();
runNotesRepositoryContract("LocalGuestRepository", {
  createRepository: () => new LocalGuestRepository(contractStorage),
  reset: () => contractStorage.clear(),
});
