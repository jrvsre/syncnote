import { describe, expect, it } from "vitest";

import { exportFileName, exportLibrary, exportNote } from "./export-notes";
import type { Folder, Note } from "./notes";

const folder: Folder = {
  id: "work",
  name: "Work",
  parentId: null,
  depth: 1,
  createdAt: "2026-01-01T00:00:00.000Z",
};

const note: Note = {
  id: "n1",
  folderId: "work",
  content: "Standup\nShip the export",
  marks: [],
  position: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("note export", () => {
  it("writes a Markdown note with its folder", () => {
    expect(
      exportNote(note, {
        format: "markdown",
        folderName: "Work",
      }),
    ).toContain("# Standup");
    expect(
      exportNote(note, {
        format: "markdown",
        folderName: "Work",
      }),
    ).toContain("_Work_");
    expect(
      exportNote(note, {
        format: "markdown",
        folderName: "Work",
      }),
    ).toContain("Ship the export");
    expect(
      exportNote(note, {
        format: "markdown",
        folderName: "Work",
      }).match(/^Standup$/m),
    ).toBeNull();
  });

  it("writes a plain-text library grouped by folder path", () => {
    const text = exportLibrary([folder], [note], { format: "text" });
    expect(text).toContain("Folder: Work");
    expect(text).toContain("Ship the export");
    expect(exportFileName("markdown", "library")).toBe("syncnote-notes.md");
  });
});
