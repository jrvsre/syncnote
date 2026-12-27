import { parseStoredMarks } from "@/domain/formatting";
import type { TextMark } from "@/domain/notes";

export const PENDING_EDITS_STORAGE_KEY = "mynotes:pending-edits:v1";

export interface JournaledEdit {
  noteId: string;
  content: string;
  marks: TextMark[];
  updatedAt: string;
  /** Last saved content this edit started from. */
  baseContent: string;
}

export interface PendingEditJournal {
  list(userId: string): JournaledEdit[];
  put(userId: string, edit: JournaledEdit): void;
  /** Removes the entry unless a newer edit of the same note replaced it. */
  remove(userId: string, edit: JournaledEdit): void;
}

interface JournalStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

type JournalData = Record<string, Record<string, JournaledEdit>>;

/**
 * Keeps account edits that have not reached Firestore yet, so a reload or a
 * closed tab during the autosave delay does not lose them.
 */
export class LocalPendingEditJournal implements PendingEditJournal {
  constructor(private readonly storage: () => JournalStorage | null) {}

  private read(): JournalData {
    try {
      const raw = this.storage()?.getItem(PENDING_EDITS_STORAGE_KEY);
      const value: unknown = raw ? JSON.parse(raw) : {};
      return value && typeof value === "object" && !Array.isArray(value)
        ? (value as JournalData)
        : {};
    } catch {
      return {};
    }
  }

  private write(data: JournalData): void {
    try {
      const storage = this.storage();
      if (!storage) return;
      if (Object.keys(data).length === 0) storage.removeItem(PENDING_EDITS_STORAGE_KEY);
      else storage.setItem(PENDING_EDITS_STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Best effort: the regular autosave still runs.
    }
  }

  list(userId: string): JournaledEdit[] {
    const entries = this.read()[userId];
    if (!entries || typeof entries !== "object") return [];
    const edits: JournaledEdit[] = [];
    for (const [noteId, entry] of Object.entries(entries)) {
      if (
        typeof entry?.content !== "string" ||
        typeof entry.updatedAt !== "string" ||
        typeof entry.baseContent !== "string"
      ) {
        continue;
      }
      const marks = parseStoredMarks(entry.marks ?? [], entry.content.length);
      if (marks === null) continue;
      edits.push({
        noteId,
        content: entry.content,
        marks,
        updatedAt: entry.updatedAt,
        baseContent: entry.baseContent,
      });
    }
    return edits;
  }

  put(userId: string, edit: JournaledEdit): void {
    const data = this.read();
    data[userId] = { ...data[userId], [edit.noteId]: edit };
    this.write(data);
  }

  remove(userId: string, edit: JournaledEdit): void {
    const data = this.read();
    const entries = data[userId];
    const entry = entries?.[edit.noteId];
    if (
      !entry ||
      entry.updatedAt !== edit.updatedAt ||
      entry.content !== edit.content
    ) {
      return;
    }
    delete entries[edit.noteId];
    if (Object.keys(entries).length === 0) delete data[userId];
    this.write(data);
  }
}

/** Whether a journaled edit should replace the note loaded from the cloud. */
export function shouldReplayEdit(
  edit: JournaledEdit,
  saved: { content: string; updatedAt: string },
): boolean {
  if (saved.content === edit.baseContent) return true;
  return edit.updatedAt > saved.updatedAt;
}
