import { describe, expect, it } from "vitest";

import {
  LocalPendingEditJournal,
  PENDING_EDITS_STORAGE_KEY,
  shouldReplayEdit,
} from "./pending-edit-journal";
import type { JournaledEdit } from "./pending-edit-journal";

function setup() {
  const data = new Map<string, string>();
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
  };
  return { data, journal: new LocalPendingEditJournal(() => storage) };
}

const edit: JournaledEdit = {
  noteId: "n1",
  content: "Note title",
  marks: [{ type: "bold", start: 0, end: 4 }],
  updatedAt: "2026-01-01T10:00:01.000Z",
  baseContent: "Note",
};

describe("LocalPendingEditJournal", () => {
  it("keeps edits per user and clears storage when empty", () => {
    const { data, journal } = setup();
    journal.put("u1", edit);
    expect(journal.list("u1")).toEqual([edit]);
    expect(journal.list("u2")).toEqual([]);

    journal.remove("u1", edit);
    expect(data.has(PENDING_EDITS_STORAGE_KEY)).toBe(false);
  });

  it("does not remove a newer edit of the same note", () => {
    const { journal } = setup();
    const newer = { ...edit, content: "Note title!" };
    journal.put("u1", newer);
    journal.remove("u1", edit);
    expect(journal.list("u1")).toEqual([newer]);
  });

  it("ignores corrupt storage", () => {
    const { data, journal } = setup();
    data.set(PENDING_EDITS_STORAGE_KEY, "{broken");
    expect(journal.list("u1")).toEqual([]);
  });

  it("replays only when the cloud note was not changed afterwards", () => {
    expect(
      shouldReplayEdit(edit, { content: "Note", updatedAt: "2026-01-01T10:00:02.000Z" }),
    ).toBe(true);
    expect(
      shouldReplayEdit(edit, { content: "Other", updatedAt: "2026-01-01T10:00:02.000Z" }),
    ).toBe(false);
  });
});
