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
  getDescendantFolderIds,
  getFolderPath,
  getNotesInFolder,
  isTrashExpired,
  moveNoteInList,
  NOTE_LIMITS,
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
  return { id, name: `Carpeta ${id}`, parentId, depth, createdAt: NOW };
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
        name: "Otra",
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
        name: "Otra",
        parentId: null,
        isGuest: false,
      }),
    ).toEqual({ ok: true });
  });

  it("limits an authenticated account to 3 folders", () => {
    const folders = [
      makeFolder("f1", null, 1),
      makeFolder("f2", null, 1),
      makeFolder("f3", null, 1),
    ];
    expect(
      validateCreateFolder({
        folders,
        name: "Cuarta",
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
        name: "Hija",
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

  it("enforces max 3 notes per folder, even for unfiled notes", () => {
    const folders = [makeFolder("f1", null, 1), makeFolder("f2", null, 1)];
    const folderNotes = Array.from({ length: 3 }, (_, index) =>
      makeNote(`n${index}`, "f1", index),
    );

    expect(
      validateNewNote({
        folders,
        notes: folderNotes,
        folderId: "f1",
        isGuest: false,
      }),
    ).toMatchObject({ ok: false, code: "FOLDER_CAPACITY_LIMIT" });

    // Another folder still has room.
    expect(
      validateNewNote({
        folders,
        notes: folderNotes,
        folderId: "f2",
        isGuest: false,
      }),
    ).toEqual({ ok: true });

    const rootNotes = Array.from({ length: 3 }, (_, index) =>
      makeNote(`r${index}`, null, index),
    );
    expect(
      validateNewNote({
        folders,
        notes: rootNotes.slice(0, 2),
        folderId: null,
        isGuest: false,
      }),
    ).toEqual({ ok: true });
    expect(
      validateNewNote({
        folders,
        notes: rootNotes,
        folderId: null,
        isGuest: false,
      }),
    ).toMatchObject({ ok: false, code: "UNFILED_CAPACITY_LIMIT" });
  });

  it("derives the account note total from folders and the unfiled root", () => {
    expect(NOTE_LIMITS.ACCOUNT_MAX_NOTES).toBe(
      (NOTE_LIMITS.ACCOUNT_MAX_FOLDERS + 1) * NOTE_LIMITS.MAX_NOTES_PER_FOLDER,
    );
  });

  it("limits guest trash to 2 notes and account trash to 5", () => {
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

    const accountTrash = Array.from({ length: 5 }, (_, index) => ({
      ...makeNote(`a${index}`, null, index),
      deletedAt: NOW,
    }));
    expect(
      validateTrashNote({ notes: accountTrash, isGuest: false }),
    ).toMatchObject({ ok: false, code: "ACCOUNT_TRASH_LIMIT" });
    expect(
      validateTrashNote({
        notes: accountTrash.slice(0, 4),
        isGuest: false,
      }),
    ).toEqual({ ok: true });
  });

  it("rejects moving a note into a full folder", () => {
    const folders = [makeFolder("full", null, 1), makeFolder("empty", null, 1)];
    const notes = [
      ...Array.from({ length: 3 }, (_, index) =>
        makeNote(`n${index}`, "full", index),
      ),
      makeNote("moving", null, 0),
    ];

    expect(
      validateMoveNote({
        folders,
        notes,
        noteId: "moving",
        targetFolderId: "full",
      }),
    ).toMatchObject({ ok: false, code: "FOLDER_CAPACITY_LIMIT" });

    expect(
      validateMoveNote({
        folders,
        notes,
        noteId: "moving",
        targetFolderId: "empty",
      }),
    ).toEqual({ ok: true });
  });

  it("rejects moving a note into a full unfiled root", () => {
    const folders = [makeFolder("f1", null, 1)];
    const notes = [
      ...Array.from({ length: 3 }, (_, index) =>
        makeNote(`r${index}`, null, index),
      ),
      makeNote("moving", "f1", 0),
    ];

    expect(
      validateMoveNote({
        folders,
        notes,
        noteId: "moving",
        targetFolderId: null,
      }),
    ).toMatchObject({ ok: false, code: "UNFILED_CAPACITY_LIMIT" });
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
      makeNote("root", null, 0, "ya en raíz"),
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

  it("blocks restoring a note into a full folder", () => {
    const folders = [makeFolder("full", null, 1)];
    const notes = [
      makeNote("a", "full", 0),
      makeNote("b", "full", 1),
      makeNote("c", "full", 2),
      { ...makeNote("trashed", "full", 3), deletedAt: NOW },
    ];
    expect(
      validateRestoreNote({
        folders,
        notes,
        noteId: "trashed",
        isGuest: false,
      }),
    ).toMatchObject({ ok: false, code: "FOLDER_CAPACITY_LIMIT" });
  });

  it("blocks restoring a note into a full unfiled root", () => {
    const folders = [{ ...makeFolder("gone", null, 1), deletedAt: NOW }];
    const rootNotes = Array.from({ length: 3 }, (_, index) =>
      makeNote(`r${index}`, null, index),
    );
    for (const folderId of [null, "gone"]) {
      const trashed = { ...makeNote("trashed", folderId, 3), deletedAt: NOW };
      expect(
        validateRestoreNote({
          folders,
          notes: [...rootNotes, trashed],
          noteId: "trashed",
          isGuest: false,
        }),
      ).toMatchObject({ ok: false, code: "UNFILED_CAPACITY_LIMIT" });
      expect(
        validateRestoreNote({
          folders,
          notes: [...rootNotes.slice(0, 2), trashed],
          noteId: "trashed",
          isGuest: false,
        }),
      ).toEqual({ ok: true });
    }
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
});

describe("guest merge plan", () => {
  it("imports loose guest notes while the destination still has room", () => {
    const plan = planGuestMerge(
      [],
      [makeNote("cloud", null, 0, "Cuenta")],
      [],
      [makeNote("guest", null, 0, "Invitado")],
    );
    expect(plan.notes.map((item) => item.id)).toEqual(["guest"]);
    expect(plan.leftoverNotes).toEqual([]);
  });

  it("keeps a guest folder locally when the account already has the folder limit", () => {
    const cloudFolders = [
      makeFolder("a", null, 1),
      makeFolder("b", null, 1),
      makeFolder("c", null, 1),
    ];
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

  it("keeps a guest note locally when its destination folder is full", () => {
    const plan = planGuestMerge(
      [],
      [
        makeNote("n1", null, 0),
        makeNote("n2", null, 1),
        makeNote("n3", null, 2),
      ],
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
    expect(deriveNoteTitle("\n\n  Comprar pan  \nOtra línea")).toBe(
      "Comprar pan",
    );
    expect(deriveNoteTitle("   \n\n")).toBe("Nota sin título");
    expect(deriveNoteTitle("• \n• Comprar pan")).toBe("Comprar pan");
    expect(deriveNoteTitle("\t\n\tComprar pan")).toBe("Comprar pan");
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
