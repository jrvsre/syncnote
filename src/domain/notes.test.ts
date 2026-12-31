import { describe, expect, it } from "vitest";

import {
  applyFolderDeletion,
  applyFolderMove,
  applyFolderRestore,
  validateDeleteFolder,
  validateRestoreFolder,
  validateRestoreNote,
  deriveNoteTitle,
  planGuestMerge,
  getChildFolders,
  getDescendantFolderIds,
  getFolderPath,
  getNotesInFolder,
  getPinnedNotes,
  isTrashExpired,
  limitNoteContent,
  moveNoteInList,
  NOTE_LIMITS,
  searchNotes,
  validateNoteContent,
  validateCreateFolder,
  validateFolderName,
  validateMoveFolder,
  validateMoveNote,
  validateNewNote,
  validateTrashNote,
} from "./notes";
import type { Folder, Note } from "./notes";

const NOW = "2026-01-01T00:00:00.000Z";

function makeFolder(
  id: string,
  parentId: string | null,
  depth: number,
): Folder {
  return { id, name: `Folder ${id}`, parentId, depth, createdAt: NOW };
}

function makeNote(
  id: string,
  folderId: string | null,
  position: number,
  content = id,
): Note {
  return {
    id,
    folderId,
    position,
    content,
    marks: [],
    createdAt: NOW,
    updatedAt: NOW,
  };
}

/** Builds a chain of folders root -> c1 -> c2 -> c3 -> c4 -> c5. */
function fiveLevelTree(): Folder[] {
  const folders: Folder[] = [];
  let parentId: string | null = null;
  for (let depth = 1; depth <= 5; depth += 1) {
    const id = `f${depth}`;
    folders.push(makeFolder(id, parentId, depth));
    parentId = id;
  }
  return folders;
}

describe("folder validators", () => {
  it("accepts a valid root folder name", () => {
    expect(
      validateCreateFolder({
        folders: [],
        name: "Ideas",
        parentId: null,
        isGuest: false,
      }),
    ).toEqual({ ok: true });
  });

  it("rejects empty and too long names", () => {
    expect(validateFolderName("   ")).toMatchObject({
      ok: false,
      code: "EMPTY_FOLDER_NAME",
    });
    expect(
      validateFolderName("x".repeat(NOTE_LIMITS.MAX_FOLDER_NAME_LENGTH + 1)),
    ).toMatchObject({ ok: false, code: "FOLDER_NAME_TOO_LONG" });
    expect(
      validateFolderName("x".repeat(NOTE_LIMITS.MAX_FOLDER_NAME_LENGTH)),
    ).toEqual({ ok: true });
  });

  it("limits the guest account to exactly 1 folder", () => {
    const folders = [makeFolder("f1", null, 1)];
    expect(
      validateCreateFolder({
        folders,
        name: "Other",
        parentId: null,
        isGuest: true,
      }),
    ).toMatchObject({ ok: false, code: "GUEST_FOLDER_LIMIT" });
  });

  it("allows an authenticated user to create more folders up to the account cap", () => {
    const folders = [makeFolder("f1", null, 1)];
    expect(
      validateCreateFolder({
        folders,
        name: "Other",
        parentId: null,
        isGuest: false,
      }),
    ).toEqual({ ok: true });
  });

  it("limits an authenticated account to its folder quota", () => {
    const folders = Array.from(
      { length: NOTE_LIMITS.ACCOUNT_MAX_FOLDERS },
      (_, index) => makeFolder(`f${index}`, null, 1),
    );
    expect(
      validateCreateFolder({
        folders,
        name: "Other",
        parentId: null,
        isGuest: false,
      }),
    ).toMatchObject({ ok: false, code: "ACCOUNT_FOLDER_LIMIT" });
  });

  it("enforces the hard limit of 5 nesting levels", () => {
    const folders = [...fiveLevelTree(), makeFolder("extra", null, 1)];

    expect(
      validateMoveFolder({
        folders,
        folderId: "extra",
        parentId: "f4",
      }),
    ).toEqual({ ok: true });

    expect(
      validateMoveFolder({
        folders,
        folderId: "extra",
        parentId: "f5",
      }),
    ).toMatchObject({ ok: false, code: "FOLDER_DEPTH_LIMIT" });
  });

  it("rejects a missing parent folder", () => {
    expect(
      validateCreateFolder({
        folders: [],
        name: "Child",
        parentId: "missing",
        isGuest: false,
      }),
    ).toMatchObject({ ok: false, code: "FOLDER_NOT_FOUND" });
  });
});

describe("note validators", () => {
  it("limits guests to 2 notes total", () => {
    const notes = [makeNote("n1", null, 0), makeNote("n2", null, 1)];
    expect(
      validateNewNote({
        folders: [],
        notes,
        folderId: null,
        isGuest: true,
      }),
    ).toMatchObject({ ok: false, code: "GUEST_NOTE_LIMIT" });
  });

  it("does not count trashed notes toward the guest quota", () => {
    const notes = [
      makeNote("n1", null, 0),
      { ...makeNote("n2", null, 1), deletedAt: NOW },
    ];
    expect(
      validateNewNote({
        folders: [],
        notes,
        folderId: null,
        isGuest: true,
      }),
    ).toEqual({ ok: true });
  });

  it("limits accounts by their total of active notes", () => {
    const folders = [makeFolder("f1", null, 1), makeFolder("f2", null, 1)];
    const notes = Array.from(
      { length: NOTE_LIMITS.ACCOUNT_MAX_NOTES },
      (_, index) => makeNote(`n${index}`, "f1", index),
    );

    for (const folderId of ["f1", "f2", null]) {
      expect(
        validateNewNote({ folders, notes, folderId, isGuest: false }),
      ).toMatchObject({ ok: false, code: "ACCOUNT_NOTE_LIMIT" });
      expect(
        validateNewNote({
          folders,
          notes: notes.slice(1),
          folderId,
          isGuest: false,
        }),
      ).toEqual({ ok: true });
    }

    const withTrashed = [{ ...notes[0], deletedAt: NOW }, ...notes.slice(1)];
    expect(
      validateNewNote({ folders, notes: withTrashed, folderId: null, isGuest: false }),
    ).toEqual({ ok: true });
  });

  it("limits guest trash to 2 notes and account trash to its quota", () => {
    const guestTrash = [
      { ...makeNote("t1", null, 0), deletedAt: NOW },
      { ...makeNote("t2", null, 1), deletedAt: NOW },
    ];
    expect(
      validateTrashNote({ notes: guestTrash, isGuest: true }),
    ).toMatchObject({ ok: false, code: "GUEST_TRASH_LIMIT" });
    expect(
      validateTrashNote({
        notes: guestTrash.slice(0, 1),
        isGuest: true,
      }),
    ).toEqual({ ok: true });

    const accountTrash = Array.from({ length: NOTE_LIMITS.ACCOUNT_MAX_TRASH }, (_, index) => ({
      ...makeNote(`a${index}`, null, index),
      deletedAt: NOW,
    }));
    expect(
      validateTrashNote({ notes: accountTrash, isGuest: false }),
    ).toMatchObject({ ok: false, code: "ACCOUNT_TRASH_LIMIT" });
    expect(
      validateTrashNote({
        notes: accountTrash.slice(1),
        isGuest: false,
      }),
    ).toEqual({ ok: true });
  });

  it("allows moving a note to any folder or the unfiled root", () => {
    const folders = [makeFolder("f1", null, 1)];
    const notes = [
      ...Array.from({ length: 10 }, (_, index) =>
        makeNote(`n${index}`, "f1", index),
      ),
      ...Array.from({ length: 10 }, (_, index) =>
        makeNote(`r${index}`, null, index),
      ),
    ];

    expect(
      validateMoveNote({ folders, notes, noteId: "r0", targetFolderId: "f1" }),
    ).toEqual({ ok: true });
    expect(
      validateMoveNote({ folders, notes, noteId: "n0", targetFolderId: null }),
    ).toEqual({ ok: true });
  });
});

describe("moveNoteInList", () => {
  it("reorders notes inside the same folder and normalizes positions", () => {
    const notes = [
      makeNote("a", "f1", 0),
      makeNote("b", "f1", 1),
      makeNote("c", "f1", 2),
    ];

    const result = moveNoteInList(notes, "a", "f1", 2, NOW);
    const ordered = getNotesInFolder(result, "f1");

    expect(ordered.map((note) => note.id)).toEqual(["b", "c", "a"]);
    expect(ordered.map((note) => note.position)).toEqual([0, 1, 2]);
  });

  it("moves a note into another folder before a target note", () => {
    const notes = [
      makeNote("root", null, 0),
      makeNote("a", "f1", 0),
      makeNote("b", "f1", 1),
    ];

    const result = moveNoteInList(notes, "root", "f1", 1, NOW);
    const ordered = getNotesInFolder(result, "f1");

    expect(ordered.map((note) => note.id)).toEqual(["a", "root", "b"]);
    expect(ordered.map((note) => note.position)).toEqual([0, 1, 2]);
    expect(getNotesInFolder(result, null)).toHaveLength(0);
  });

  it("appends at the end when no target index is provided", () => {
    const notes = [makeNote("a", "f1", 0), makeNote("root", null, 4)];
    const result = moveNoteInList(notes, "root", "f1", undefined, NOW);
    expect(getNotesInFolder(result, "f1").map((n) => n.id)).toEqual([
      "a",
      "root",
    ]);
  });
});

describe("applyFolderDeletion", () => {
  it("moves a folder with notes to the trash and keeps the tree", () => {
    const folders: Folder[] = [
      makeFolder("a", null, 1),
      makeFolder("b", "a", 2),
      makeFolder("keep", null, 1),
    ];
    const notes: Note[] = [
      makeNote("root", null, 0, "already at root"),
      makeNote("n1", "a", 0, "en a"),
      makeNote("n2", "b", 0, "en b"),
      makeNote("n3", "keep", 0, "en keep"),
    ];

    const result = applyFolderDeletion(folders, notes, "a", NOW);

    expect(result.mode).toBe("trash");
    expect(result.deletedFolderIds.sort()).toEqual(["a", "b"]);
    expect(result.folders.find((folder) => folder.id === "a")?.deletedAt).toBe(NOW);
    expect(result.folders.find((folder) => folder.id === "keep")?.deletedAt).toBeUndefined();
    expect(result.notes.find((note) => note.id === "n1")?.deletedAt).toBe(NOW);
    expect(result.notes.find((note) => note.id === "n2")?.folderId).toBe("b");
    expect(getNotesInFolder(result.notes, null).map((note) => note.id)).toEqual([
      "root",
    ]);
  });

  it("permanently deletes a folder that has no notes", () => {
    const folders = [makeFolder("empty", null, 1)];
    const result = applyFolderDeletion(folders, [], "empty", NOW);
    expect(result.mode).toBe("purge");
    expect(result.folders).toEqual([]);
  });

  it("blocks deleting a folder when its notes would overflow the trash", () => {
    const folders = [makeFolder("a", null, 1)];
    const notes = [
      { ...makeNote("t1", null, 0), deletedAt: NOW },
      makeNote("n1", "a", 0),
      makeNote("n2", "a", 1),
    ];
    expect(
      validateDeleteFolder({
        folders,
        notes,
        folderId: "a",
        isGuest: true,
      }),
    ).toMatchObject({ ok: false, code: "GUEST_TRASH_LIMIT" });
  });

  it("blocks restoring a folder when notes or folders would exceed the limit", () => {
    const folders = [
      { ...makeFolder("trashed", null, 1), deletedAt: NOW },
      makeFolder("live", null, 1),
    ];
    const notes = [
      { ...makeNote("n1", "trashed", 0), deletedAt: NOW },
      makeNote("live-note", null, 0),
      makeNote("live-note-2", null, 1),
    ];
    expect(
      validateRestoreFolder({
        folders,
        notes,
        folderId: "trashed",
        isGuest: true,
      }),
    ).toMatchObject({ ok: false, code: "GUEST_FOLDER_LIMIT" });

    const restored = applyFolderRestore(
      [{ ...makeFolder("trashed", null, 1), deletedAt: NOW }],
      [{ ...makeNote("n1", "trashed", 0), deletedAt: NOW }],
      "trashed",
    );
    expect(restored.folders[0]?.deletedAt).toBeUndefined();
    expect(restored.notes[0]?.deletedAt).toBeUndefined();
  });

  it("blocks restoring notes or folders past the account note quota", () => {
    const folders = [
      makeFolder("f1", null, 1),
      { ...makeFolder("gone", null, 1), deletedAt: NOW },
    ];
    const active = Array.from(
      { length: NOTE_LIMITS.ACCOUNT_MAX_NOTES },
      (_, index) => makeNote(`n${index}`, null, index),
    );
    const trashed = { ...makeNote("trashed", "f1", 0), deletedAt: NOW };
    expect(
      validateRestoreNote({
        folders,
        notes: [...active, trashed],
        noteId: "trashed",
        isGuest: false,
      }),
    ).toMatchObject({ ok: false, code: "ACCOUNT_NOTE_LIMIT" });
    expect(
      validateRestoreNote({
        folders,
        notes: [...active.slice(1), trashed],
        noteId: "trashed",
        isGuest: false,
      }),
    ).toEqual({ ok: true });

    const inGone = { ...makeNote("inside", "gone", 0), deletedAt: NOW };
    expect(
      validateRestoreFolder({
        folders,
        notes: [...active, inGone],
        folderId: "gone",
        isGuest: false,
      }),
    ).toMatchObject({ ok: false, code: "ACCOUNT_NOTE_LIMIT" });
  });
});

describe("trash and folder move", () => {
  it("expires trash after 10 days", () => {
    expect(isTrashExpired("2026-01-01T00:00:00.000Z", "2026-01-10T23:59:59.000Z")).toBe(
      false,
    );
    expect(isTrashExpired("2026-01-01T00:00:00.000Z", "2026-01-11T00:00:00.000Z")).toBe(
      true,
    );
  });

  it("moves a folder and updates descendant depths", () => {
    const folders = [
      makeFolder("a", null, 1),
      makeFolder("b", "a", 2),
      makeFolder("c", null, 1),
    ];
    expect(
      validateMoveFolder({ folders, folderId: "a", parentId: "b" }),
    ).toMatchObject({ ok: false, code: "FOLDER_MOVE_CYCLE" });

    const moved = applyFolderMove(folders, "a", "c");
    expect(moved.find((folder) => folder.id === "a")).toMatchObject({
      parentId: "c",
      depth: 2,
    });
    expect(moved.find((folder) => folder.id === "b")).toMatchObject({
      parentId: "a",
      depth: 3,
    });
  });

  it("places a root folder last without nesting it", () => {
    const folders = [
      makeFolder("home", null, 1),
      makeFolder("work", null, 1),
      makeFolder("projects", null, 1),
    ];
    const moved = applyFolderMove(folders, "home", null, null);
    expect(getChildFolders(moved, null).map((folder) => folder.id)).toEqual([
      "work",
      "projects",
      "home",
    ]);
    expect(moved.find((folder) => folder.id === "home")).toMatchObject({
      parentId: null,
      depth: 1,
      position: 2,
    });
  });
});

describe("guest merge plan", () => {
  it("imports loose guest notes while the destination still has room", () => {
    const plan = planGuestMerge(
      [],
      [makeNote("cloud", null, 0, "Account")],
      [],
      [makeNote("guest", null, 0, "Guest")],
    );
    expect(plan.notes.map((item) => item.id)).toEqual(["guest"]);
    expect(plan.leftoverNotes).toEqual([]);
  });

  it("keeps a guest folder locally when the account already has the folder limit", () => {
    const cloudFolders = Array.from(
      { length: NOTE_LIMITS.ACCOUNT_MAX_FOLDERS },
      (_, index) => makeFolder(`c${index}`, null, 1),
    );
    const plan = planGuestMerge(
      cloudFolders,
      [],
      [makeFolder("guest-folder", null, 1)],
      [makeNote("guest-note", "guest-folder", 0)],
    );
    expect(plan.folders).toEqual([]);
    expect(plan.notes).toEqual([]);
    expect(plan.leftoverFolders.map((item) => item.id)).toEqual(["guest-folder"]);
    expect(plan.leftoverNotes.map((item) => item.id)).toEqual(["guest-note"]);
    expect(plan.blockedBy).toContain("folders");
  });

  it("keeps a guest note locally when the account has no notes left", () => {
    const plan = planGuestMerge(
      [],
      Array.from({ length: NOTE_LIMITS.ACCOUNT_MAX_NOTES }, (_, index) =>
        makeNote(`n${index}`, null, index),
      ),
      [],
      [makeNote("guest", null, 0)],
    );
    expect(plan.notes).toEqual([]);
    expect(plan.leftoverNotes.map((item) => item.id)).toEqual(["guest"]);
    expect(plan.blockedBy).toContain("notes");
  });
});

describe("title and tree helpers", () => {
  it("derives the title from the first non-empty line", () => {
    expect(deriveNoteTitle("\n\n  Buy bread  \nAnother line")).toBe(
      "Buy bread",
    );
    expect(deriveNoteTitle("   \n\n")).toBe("Untitled note");
    expect(deriveNoteTitle("• \n• Buy bread")).toBe("Buy bread");
    expect(deriveNoteTitle("☐ \n☑ Buy bread")).toBe("Buy bread");
    expect(deriveNoteTitle("\t\n\tBuy bread")).toBe("Buy bread");
  });

  it("caps titles at 120 characters with an ellipsis", () => {
    const title = deriveNoteTitle("x".repeat(200));
    expect(title).toHaveLength(NOTE_LIMITS.MAX_NOTE_TITLE_LENGTH);
    expect(title.endsWith("…")).toBe(true);
  });

  it("builds folder paths and descendant lists", () => {
    const folders = fiveLevelTree();
    expect(getFolderPath("f5", folders).map((f) => f.id)).toEqual([
      "f1",
      "f2",
      "f3",
      "f4",
      "f5",
    ]);
    expect(getDescendantFolderIds(folders, "f2")).toEqual([
      "f3",
      "f4",
      "f5",
    ]);
    expect(getFolderPath(null, folders)).toEqual([]);
  });
});

describe("note content, search, and pins", () => {
  it("caps a note at 20,000 characters and lets an oversized note shrink", () => {
    expect(NOTE_LIMITS.MAX_NOTE_CONTENT_LENGTH).toBe(20_000);
    expect(validateNoteContent("x".repeat(20_000))).toEqual({ ok: true });
    expect(validateNoteContent("x".repeat(20_001))).toMatchObject({
      ok: false,
      code: "NOTE_CONTENT_TOO_LONG",
    });
    expect(
      validateNoteContent("x".repeat(20_000), "x".repeat(20_010)),
    ).toEqual({ ok: true });
    expect(
      validateNoteContent("x".repeat(20_011), "x".repeat(20_010)),
    ).toMatchObject({ ok: false, code: "NOTE_CONTENT_TOO_LONG" });
    expect(limitNoteContent("abcd", "")).toBe("abcd");
    expect(limitNoteContent("x".repeat(20_005))).toHaveLength(20_000);
    expect(limitNoteContent("x".repeat(20_008), "x".repeat(20_010))).toHaveLength(
      20_008,
    );
    expect(limitNoteContent("x".repeat(20_012), "x".repeat(20_010))).toHaveLength(
      20_010,
    );
  });

  it("finds notes by title or body and lists pinned notes first by recency", () => {
    const notes = [
      makeNote("a", null, 0, "Shopping list\nmilk"),
      makeNote("b", null, 1, "Meeting notes"),
      { ...makeNote("c", null, 2, "Pinned idea"), pinned: true, updatedAt: "2026-01-02T00:00:00.000Z" },
    ];
    expect(searchNotes(notes, "milk").map((note) => note.id)).toEqual(["a"]);
    expect(searchNotes(notes, "MEETING").map((note) => note.id)).toEqual(["b"]);
    expect(searchNotes(notes, "   ")).toEqual([]);
    expect(getPinnedNotes(notes).map((note) => note.id)).toEqual(["c"]);
  });
});
