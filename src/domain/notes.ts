/**
 * Domain model and pure business rules for the minimalist notes app.
 *
 * This layer is UI-agnostic and side-effect free so it can be reused later by
 * the Expo/React Native client inside the monorepo (Phase 4) as well as by
 * every repository implementation (local guest, Firebase Firestore).
 */

import { stripParagraphTab } from "./formatting";
import type { TextMark } from "./formatting";

export type { TextMark, TextMarkType } from "./formatting";

export const NOTE_LIMITS = {
  MAX_FOLDER_DEPTH: 5,
  MAX_NOTES_PER_FOLDER: 3,
  GUEST_MAX_FOLDERS: 1,
  GUEST_MAX_NOTES: 2,
  GUEST_MAX_TRASH: 2,
  ACCOUNT_MAX_FOLDERS: 3,
  /** 3 notes in each of the 3 folders plus 3 notes without a folder. */
  ACCOUNT_MAX_NOTES: 12,
  ACCOUNT_MAX_TRASH: 5,
  MAX_FOLDER_NAME_LENGTH: 80,
  MAX_NOTE_TITLE_LENGTH: 120,
  TRASH_RETENTION_DAYS: 10,
} as const;

export type Theme = "light" | "dark";

export type UpgradeReason =
  | "general"
  | "folders"
  | "notes"
  | "trash"
  | "capacity"
  | "unfiledCapacity";

export interface Folder {
  id: string;
  name: string;
  parentId: string | null;
  /** 1-based depth. Root folders have depth 1; the hard limit is 5. */
  depth: number;
  createdAt: string;
  /** ISO timestamp when the folder was moved to the trash; null while active. */
  deletedAt?: string | null;
}

export interface Note {
  id: string;
  folderId: string | null;
  /** Body stored exclusively as plain text. */
  content: string;
  /** Inline formatting ranges over `content`; never stored as HTML. */
  marks: TextMark[];
  /** Manual ordering inside its folder. */
  position: number;
  createdAt: string;
  updatedAt: string;
  /** ISO timestamp when the note was moved to the trash; null while active. */
  deletedAt?: string | null;
}

/** In-memory blank note buffer. Never written to storage while empty. */
export interface EphemeralDraft {
  folderId: string | null;
  content: string;
  marks: TextMark[];
}

export type RuleErrorCode =
  | "GUEST_FOLDER_LIMIT"
  | "GUEST_NOTE_LIMIT"
  | "GUEST_TRASH_LIMIT"
  | "ACCOUNT_FOLDER_LIMIT"
  | "ACCOUNT_TRASH_LIMIT"
  | "FOLDER_DEPTH_LIMIT"
  | "FOLDER_CAPACITY_LIMIT"
  | "UNFILED_CAPACITY_LIMIT"
  | "EMPTY_FOLDER_NAME"
  | "FOLDER_NAME_TOO_LONG"
  | "FOLDER_NOT_FOUND"
  | "NOTE_NOT_FOUND"
  | "FOLDER_MOVE_CYCLE"
  | "INVALID_SAVE";

export type RuleResult =
  | { ok: true }
  | { ok: false; code: RuleErrorCode; message: string };

export const ruleOk = (): RuleResult => ({ ok: true });

export const ruleFail = (
  code: RuleErrorCode,
  message: string,
): RuleResult => ({ ok: false, code, message });

/** Error thrown by repositories when a domain rule is violated. */
export class DomainRuleError extends Error {
  readonly code: RuleErrorCode;

  constructor(code: RuleErrorCode, message: string) {
    super(message);
    this.name = "DomainRuleError";
    this.code = code;
  }
}

export function isDomainRuleError(error: unknown): error is DomainRuleError {
  return error instanceof DomainRuleError;
}

/* -------------------------------------------------------------------------- */
/*                                   Queries                                  */
/* -------------------------------------------------------------------------- */

export function isNoteTrashed(note: Pick<Note, "deletedAt">): boolean {
  return typeof note.deletedAt === "string" && note.deletedAt.length > 0;
}

export function isFolderTrashed(folder: Pick<Folder, "deletedAt">): boolean {
  return typeof folder.deletedAt === "string" && folder.deletedAt.length > 0;
}

export function activeFolders(folders: readonly Folder[]): Folder[] {
  return folders.filter((folder) => !isFolderTrashed(folder));
}

export function trashedFolders(folders: readonly Folder[]): Folder[] {
  return folders
    .filter((folder) => isFolderTrashed(folder))
    .sort((a, b) => (b.deletedAt ?? "").localeCompare(a.deletedAt ?? ""));
}

/** Trashed folders whose parent is missing or still active. */
export function trashRootFolders(folders: readonly Folder[]): Folder[] {
  const byId = new Map(folders.map((folder) => [folder.id, folder]));
  return trashedFolders(folders).filter((folder) => {
    if (!folder.parentId) return true;
    const parent = byId.get(folder.parentId);
    return !parent || !isFolderTrashed(parent);
  });
}

export function isTrashExpired(
  deletedAt: string,
  now: string,
  retentionDays: number = NOTE_LIMITS.TRASH_RETENTION_DAYS,
): boolean {
  const deleted = Date.parse(deletedAt);
  const current = Date.parse(now);
  if (!Number.isFinite(deleted) || !Number.isFinite(current)) return false;
  return current - deleted >= retentionDays * 24 * 60 * 60 * 1000;
}

export function activeNotes(notes: readonly Note[]): Note[] {
  return notes.filter((note) => !isNoteTrashed(note));
}

export function trashedNotes(notes: readonly Note[]): Note[] {
  return notes
    .filter((note) => isNoteTrashed(note))
    .sort((a, b) => (b.deletedAt ?? "").localeCompare(a.deletedAt ?? ""));
}

export function getNotesInFolder(
  notes: readonly Note[],
  folderId: string | null,
): Note[] {
  return notes
    .filter((note) => note.folderId === folderId && !isNoteTrashed(note))
    .sort(
      (a, b) =>
        a.position - b.position ||
        a.createdAt.localeCompare(b.createdAt) ||
        a.id.localeCompare(b.id),
    );
}

export function getChildFolders(
  folders: readonly Folder[],
  parentId: string | null,
): Folder[] {
  return folders.filter((folder) => folder.parentId === parentId);
}

export function nextNotePosition(
  notes: readonly Note[],
  folderId: string | null,
): number {
  const positions = getNotesInFolder(notes, folderId).map((n) => n.position);
  return positions.length === 0 ? 0 : Math.max(...positions) + 1;
}

/** Title shown in the sidebar: first non-empty line, capped at 120 chars. */
export function deriveNoteTitle(
  content: string,
  untitled = "Nota sin título",
): string {
  const firstLine = content
    .split(/\r?\n/)
    .map((line) => stripParagraphTab(line).trim())
    .find((line) => line.length > 0);

  if (!firstLine) return untitled;

  const max = NOTE_LIMITS.MAX_NOTE_TITLE_LENGTH;
  return firstLine.length > max
    ? `${firstLine.slice(0, max - 1)}…`
    : firstLine;
}

export function countWords(content: string): number {
  const withoutTabs = content
    .split(/\r?\n/)
    .map((line) => stripParagraphTab(line))
    .join("\n");
  const trimmed = withoutTabs.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

/** Ancestors from root to the given folder (inclusive). Cycle-safe. */
export function getFolderPath(
  folderId: string | null,
  folders: readonly Folder[],
): Folder[] {
  if (!folderId) return [];
  const byId = new Map(folders.map((f) => [f.id, f]));
  const path: Folder[] = [];
  const seen = new Set<string>();
  let current = byId.get(folderId);

  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    path.unshift(current);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return path;
}

/** Ids of every folder below `folderId` (children, grandchildren, ...). */
export function getDescendantFolderIds(
  folders: readonly Folder[],
  folderId: string,
): string[] {
  const descendants: string[] = [];
  const queue = [folderId];
  const visited = new Set<string>([folderId]);

  while (queue.length > 0) {
    const parentId = queue.shift() as string;
    for (const folder of folders) {
      if (folder.parentId === parentId && !visited.has(folder.id)) {
        visited.add(folder.id);
        descendants.push(folder.id);
        queue.push(folder.id);
      }
    }
  }
  return descendants;
}

/* -------------------------------------------------------------------------- */
/*                                  Validators                                */
/* -------------------------------------------------------------------------- */

export function validateFolderName(name: string): RuleResult {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    return ruleFail(
      "EMPTY_FOLDER_NAME",
      "El nombre de la carpeta no puede estar vacío.",
    );
  }
  if (trimmed.length > NOTE_LIMITS.MAX_FOLDER_NAME_LENGTH) {
    return ruleFail(
      "FOLDER_NAME_TOO_LONG",
      `El nombre no puede superar los ${NOTE_LIMITS.MAX_FOLDER_NAME_LENGTH} caracteres.`,
    );
  }
  return ruleOk();
}

export interface CreateFolderInput {
  folders: readonly Folder[];
  name: string;
  parentId: string | null;
  isGuest: boolean;
}

export function validateCreateFolder({
  folders,
  name,
  parentId,
  isGuest,
}: CreateFolderInput): RuleResult {
  const nameCheck = validateFolderName(name);
  if (!nameCheck.ok) return nameCheck;

  const liveFolders = activeFolders(folders);
  if (isGuest && liveFolders.length >= NOTE_LIMITS.GUEST_MAX_FOLDERS) {
    return ruleFail(
      "GUEST_FOLDER_LIMIT",
      "El modo invitado permite guardar hasta 1 carpeta.",
    );
  }

  if (!isGuest && liveFolders.length >= NOTE_LIMITS.ACCOUNT_MAX_FOLDERS) {
    return ruleFail(
      "ACCOUNT_FOLDER_LIMIT",
      `Una cuenta permite guardar hasta ${NOTE_LIMITS.ACCOUNT_MAX_FOLDERS} carpetas.`,
    );
  }

  let depth = 1;
  if (parentId) {
    const parent = liveFolders.find((folder) => folder.id === parentId);
    if (!parent) {
      return ruleFail("FOLDER_NOT_FOUND", "La carpeta destino no existe.");
    }
    depth = parent.depth + 1;
  }

  if (depth > NOTE_LIMITS.MAX_FOLDER_DEPTH) {
    return ruleFail(
      "FOLDER_DEPTH_LIMIT",
      `Solo se permiten hasta ${NOTE_LIMITS.MAX_FOLDER_DEPTH} niveles de carpetas.`,
    );
  }

  return ruleOk();
}

/** Error for a folder, or the unfiled root, that already holds the maximum notes. */
export function noteCapacityFailure(
  folderId: string | null,
): { ok: false; code: RuleErrorCode; message: string } {
  if (folderId === null) {
    return {
      ok: false,
      code: "UNFILED_CAPACITY_LIMIT",
      message: `Se admiten como máximo ${NOTE_LIMITS.MAX_NOTES_PER_FOLDER} notas sin carpeta.`,
    };
  }
  return {
    ok: false,
    code: "FOLDER_CAPACITY_LIMIT",
    message: `Una carpeta admite como máximo ${NOTE_LIMITS.MAX_NOTES_PER_FOLDER} notas.`,
  };
}

export interface NewNoteInput {
  folders: readonly Folder[];
  notes: readonly Note[];
  folderId: string | null;
  isGuest: boolean;
}

export function validateNewNote({
  folders,
  notes,
  folderId,
  isGuest,
}: NewNoteInput): RuleResult {
  if (folderId !== null) {
    const folder = folders.find(
      (item) => item.id === folderId && !isFolderTrashed(item),
    );
    if (!folder) {
      return ruleFail("FOLDER_NOT_FOUND", "La carpeta destino no existe.");
    }
  }

  if (isGuest && activeNotes(notes).length >= NOTE_LIMITS.GUEST_MAX_NOTES) {
    return ruleFail(
      "GUEST_NOTE_LIMIT",
      `El modo invitado permite crear hasta ${NOTE_LIMITS.GUEST_MAX_NOTES} notas.`,
    );
  }

  if (
    getNotesInFolder(notes, folderId).length >= NOTE_LIMITS.MAX_NOTES_PER_FOLDER
  ) {
    return noteCapacityFailure(folderId);
  }

  return ruleOk();
}

export interface TrashNoteInput {
  notes: readonly Note[];
  isGuest: boolean;
}

export function trashLimitFor(isGuest: boolean): number {
  return isGuest ? NOTE_LIMITS.GUEST_MAX_TRASH : NOTE_LIMITS.ACCOUNT_MAX_TRASH;
}

export function validateTrashNote({
  notes,
  isGuest,
}: TrashNoteInput): RuleResult {
  return validateTrashNotes({ notes, isGuest, incomingCount: 1 });
}

export function validateTrashNotes({
  notes,
  isGuest,
  incomingCount,
}: TrashNoteInput & { incomingCount: number }): RuleResult {
  const limit = trashLimitFor(isGuest);
  if (trashedNotes(notes).length + incomingCount > limit) {
    return ruleFail(
      isGuest ? "GUEST_TRASH_LIMIT" : "ACCOUNT_TRASH_LIMIT",
      isGuest
        ? `El modo invitado permite guardar hasta ${limit} notas en la papelera.`
        : `La papelera admite como máximo ${limit} notas.`,
    );
  }
  return ruleOk();
}

export function folderLimitFor(isGuest: boolean): number {
  return isGuest ? NOTE_LIMITS.GUEST_MAX_FOLDERS : NOTE_LIMITS.ACCOUNT_MAX_FOLDERS;
}

export function folderSubtreeIds(
  folders: readonly Folder[],
  folderId: string,
): string[] {
  return [folderId, ...getDescendantFolderIds(folders, folderId)];
}

export function activeNotesInFolderSubtree(
  folders: readonly Folder[],
  notes: readonly Note[],
  folderId: string,
): Note[] {
  const ids = new Set(folderSubtreeIds(folders, folderId));
  return notes.filter(
    (note) =>
      note.folderId !== null && ids.has(note.folderId) && !isNoteTrashed(note),
  );
}

export interface DeleteFolderInput {
  folders: readonly Folder[];
  notes: readonly Note[];
  folderId: string;
  isGuest: boolean;
}

export function validateDeleteFolder({
  folders,
  notes,
  folderId,
  isGuest,
}: DeleteFolderInput): RuleResult {
  const folder = folders.find((item) => item.id === folderId);
  if (!folder || isFolderTrashed(folder)) {
    return ruleFail("FOLDER_NOT_FOUND", "La carpeta no existe.");
  }
  const incoming = activeNotesInFolderSubtree(folders, notes, folderId);
  if (incoming.length === 0) return ruleOk();
  return validateTrashNotes({
    notes,
    isGuest,
    incomingCount: incoming.length,
  });
}

export interface MoveNoteInput {
  folders: readonly Folder[];
  notes: readonly Note[];
  noteId: string;
  targetFolderId: string | null;
}

export function validateMoveNote({
  folders,
  notes,
  noteId,
  targetFolderId,
}: MoveNoteInput): RuleResult {
  const note = notes.find((item) => item.id === noteId);
  if (!note) {
    return ruleFail("NOTE_NOT_FOUND", "La nota ya no existe.");
  }

  if (targetFolderId !== null) {
    const target = folders.find(
      (folder) => folder.id === targetFolderId && !isFolderTrashed(folder),
    );
    if (!target) {
      return ruleFail("FOLDER_NOT_FOUND", "La carpeta destino no existe.");
    }
  }

  if (targetFolderId !== note.folderId) {
    const occupancy = notes.filter(
      (item) =>
        item.folderId === targetFolderId &&
        item.id !== noteId &&
        !isNoteTrashed(item),
    ).length;
    if (occupancy >= NOTE_LIMITS.MAX_NOTES_PER_FOLDER) {
      if (targetFolderId === null) return noteCapacityFailure(null);
      return ruleFail(
        "FOLDER_CAPACITY_LIMIT",
        `La carpeta destino ya tiene ${NOTE_LIMITS.MAX_NOTES_PER_FOLDER} notas.`,
      );
    }
  }

  return ruleOk();
}

/* -------------------------------------------------------------------------- */
/*                              State transitions                             */
/* -------------------------------------------------------------------------- */

/**
 * Pure transition for moving/reordering a note on drop.
 *
 * `targetIndex` is the insertion index inside the target folder's list once
 * the dragged note has been removed from it. When omitted, the note is
 * appended at the end.
 */
export function moveNoteInList(
  notes: readonly Note[],
  noteId: string,
  targetFolderId: string | null,
  targetIndex?: number,
  now: string = new Date().toISOString(),
): Note[] {
  const note = notes.find((item) => item.id === noteId);
  if (!note) return [...notes];

  const sameFolder = note.folderId === targetFolderId;
  const targetList = getNotesInFolder(notes, targetFolderId).filter(
    (item) => item.id !== noteId,
  );
  const rawIndex =
    targetIndex === undefined ? targetList.length : targetIndex;
  const insertAt = Math.max(0, Math.min(rawIndex, targetList.length));

  const movedNote: Note = {
    ...note,
    folderId: targetFolderId,
    updatedAt: now,
  };
  targetList.splice(insertAt, 0, movedNote);

  const positions = new Map<string, number>();
  targetList.forEach((item, index) => positions.set(item.id, index));

  if (!sameFolder) {
    getNotesInFolder(notes, note.folderId)
      .filter((item) => item.id !== noteId)
      .forEach((item, index) => positions.set(item.id, index));
  }

  return notes.map((item) => {
    const position = positions.get(item.id);
    if (position === undefined) return item;

    if (item.id === noteId) {
      return { ...item, folderId: targetFolderId, position, updatedAt: now };
    }

    if (item.position === position) return item;
    return { ...item, position };
  });
}

export interface DeleteFolderResult {
  folders: Folder[];
  notes: Note[];
  deletedFolderIds: string[];
  /** `purge` when the folder had no notes; `trash` when notes went with it. */
  mode: "purge" | "trash";
}

/**
 * Empty folders are removed permanently. A folder that still holds notes goes
 * to the trash together with those notes, keeping the tree so it can be restored.
 */
export function applyFolderDeletion(
  folders: readonly Folder[],
  notes: readonly Note[],
  folderId: string,
  now: string = new Date().toISOString(),
): DeleteFolderResult {
  const deletedFolderIds = folderSubtreeIds(folders, folderId);
  const deleted = new Set(deletedFolderIds);
  const notesToTrash = activeNotesInFolderSubtree(folders, notes, folderId);

  if (notesToTrash.length === 0) {
    return {
      folders: folders.filter((folder) => !deleted.has(folder.id)),
      notes: notes.map((note) =>
        note.folderId !== null && deleted.has(note.folderId)
          ? { ...note, folderId: null, updatedAt: now }
          : note,
      ),
      deletedFolderIds,
      mode: "purge",
    };
  }

  const trashIds = new Set(notesToTrash.map((note) => note.id));
  return {
    folders: folders.map((folder) =>
      deleted.has(folder.id) ? { ...folder, deletedAt: now } : folder,
    ),
    notes: notes.map((note) =>
      trashIds.has(note.id)
        ? { ...note, deletedAt: now, updatedAt: now }
        : note,
    ),
    deletedFolderIds,
    mode: "trash",
  };
}

export interface RestoreFolderInput {
  folders: readonly Folder[];
  notes: readonly Note[];
  folderId: string;
  isGuest: boolean;
}

export function validateRestoreFolder({
  folders,
  notes,
  folderId,
  isGuest,
}: RestoreFolderInput): RuleResult {
  const folder = folders.find((item) => item.id === folderId);
  if (!folder || !isFolderTrashed(folder)) {
    return ruleFail("FOLDER_NOT_FOUND", "La carpeta ya no está en la papelera.");
  }

  const subtree = new Set(folderSubtreeIds(folders, folderId));
  const restoringFolders = folders.filter(
    (item) => subtree.has(item.id) && isFolderTrashed(item),
  );
  const folderLimit = folderLimitFor(isGuest);
  if (activeFolders(folders).length + restoringFolders.length > folderLimit) {
    return ruleFail(
      isGuest ? "GUEST_FOLDER_LIMIT" : "ACCOUNT_FOLDER_LIMIT",
      isGuest
        ? "El modo invitado permite guardar hasta 1 carpeta."
        : `Una cuenta permite guardar hasta ${folderLimit} carpetas.`,
    );
  }

  const restoringNotes = notes.filter(
    (note) =>
      note.folderId !== null &&
      subtree.has(note.folderId) &&
      isNoteTrashed(note),
  );
  if (
    isGuest &&
    activeNotes(notes).length + restoringNotes.length > NOTE_LIMITS.GUEST_MAX_NOTES
  ) {
    return ruleFail(
      "GUEST_NOTE_LIMIT",
      `El modo invitado permite crear hasta ${NOTE_LIMITS.GUEST_MAX_NOTES} notas.`,
    );
  }

  for (const item of restoringFolders) {
    const count = restoringNotes.filter((note) => note.folderId === item.id).length;
    if (count > NOTE_LIMITS.MAX_NOTES_PER_FOLDER) {
      return ruleFail(
        "FOLDER_CAPACITY_LIMIT",
        `Una carpeta admite como máximo ${NOTE_LIMITS.MAX_NOTES_PER_FOLDER} notas.`,
      );
    }
  }

  return ruleOk();
}

export interface RestoreFolderResult {
  folders: Folder[];
  notes: Note[];
  restoredFolderIds: string[];
  restoredNoteIds: string[];
}

export function applyFolderRestore(
  folders: readonly Folder[],
  notes: readonly Note[],
  folderId: string,
): RestoreFolderResult {
  const folder = folders.find((item) => item.id === folderId);
  if (!folder) {
    return {
      folders: folders.map((item) => ({ ...item })),
      notes: notes.map((item) => ({ ...item })),
      restoredFolderIds: [],
      restoredNoteIds: [],
    };
  }

  const subtree = new Set(folderSubtreeIds(folders, folderId));
  const parent = folder.parentId
    ? folders.find((item) => item.id === folder.parentId)
    : null;
  const parentActive = Boolean(parent && !isFolderTrashed(parent));
  const nextParentId = parentActive ? folder.parentId : null;
  const nextDepth = parentActive && parent ? parent.depth + 1 : 1;
  const depthDelta = nextDepth - folder.depth;

  const restoredFolderIds = folders
    .filter((item) => subtree.has(item.id) && isFolderTrashed(item))
    .map((item) => item.id);
  const restoredFolders = new Set(restoredFolderIds);

  const nextFolders = folders.map((item) => {
    if (!restoredFolders.has(item.id)) return { ...item };
    const restored: Folder = {
      ...item,
      parentId: item.id === folderId ? nextParentId : item.parentId,
      depth: item.depth + depthDelta,
    };
    delete restored.deletedAt;
    return restored;
  });

  const restoredNoteIds: string[] = [];
  const nextNotes = notes.map((note) => {
    if (
      note.folderId === null ||
      !subtree.has(note.folderId) ||
      !isNoteTrashed(note)
    ) {
      return { ...note };
    }
    restoredNoteIds.push(note.id);
    const restored: Note = { ...note };
    delete restored.deletedAt;
    return restored;
  });

  return {
    folders: nextFolders,
    notes: nextNotes,
    restoredFolderIds,
    restoredNoteIds,
  };
}

export interface RestoreNoteInput {
  folders: readonly Folder[];
  notes: readonly Note[];
  noteId: string;
  isGuest: boolean;
}

export function validateRestoreNote({
  folders,
  notes,
  noteId,
  isGuest,
}: RestoreNoteInput): RuleResult {
  const note = notes.find((item) => item.id === noteId);
  if (!note || !isNoteTrashed(note)) {
    return ruleFail("NOTE_NOT_FOUND", "La nota ya no está en la papelera.");
  }
  if (isGuest && activeNotes(notes).length >= NOTE_LIMITS.GUEST_MAX_NOTES) {
    return ruleFail(
      "GUEST_NOTE_LIMIT",
      `El modo invitado permite crear hasta ${NOTE_LIMITS.GUEST_MAX_NOTES} notas.`,
    );
  }

  const targetFolderId = restoreNoteFolderId(folders, note);
  if (
    getNotesInFolder(notes, targetFolderId).length >=
    NOTE_LIMITS.MAX_NOTES_PER_FOLDER
  ) {
    if (targetFolderId === null) return noteCapacityFailure(null);
    return ruleFail(
      "FOLDER_CAPACITY_LIMIT",
      `La carpeta destino ya tiene ${NOTE_LIMITS.MAX_NOTES_PER_FOLDER} notas.`,
    );
  }
  return ruleOk();
}

/** Folder a trashed note returns to. Missing or trashed folders fall back to root. */
export function restoreNoteFolderId(
  folders: readonly Folder[],
  note: Pick<Note, "folderId">,
): string | null {
  if (note.folderId === null) return null;
  const folder = folders.find((item) => item.id === note.folderId);
  if (!folder || isFolderTrashed(folder)) return null;
  return note.folderId;
}

/**
 * Drops expired trash and any trashed folder whose subtree no longer holds notes.
 * Notes that belonged to a purged folder stay in the trash at the root.
 */
export function purgeTrashSnapshot(
  folders: readonly Folder[],
  notes: readonly Note[],
  now: string,
): { folders: Folder[]; notes: Note[] } {
  const expiredFolderIds = new Set(
    folders
      .filter(
        (folder) =>
          isFolderTrashed(folder) &&
          folder.deletedAt &&
          isTrashExpired(folder.deletedAt, now),
      )
      .map((folder) => folder.id),
  );

  let nextNotes = notes.filter(
    (note) =>
      !(
        isNoteTrashed(note) &&
        note.deletedAt &&
        isTrashExpired(note.deletedAt, now)
      ),
  );

  if (expiredFolderIds.size > 0) {
    const expiredSubtree = new Set<string>();
    for (const id of expiredFolderIds) {
      for (const item of folderSubtreeIds(folders, id)) expiredSubtree.add(item);
    }
    nextNotes = nextNotes
      .filter(
        (note) =>
          !(
            note.folderId !== null &&
            expiredSubtree.has(note.folderId) &&
            isNoteTrashed(note)
          ),
      )
      .map((note) =>
        note.folderId !== null && expiredSubtree.has(note.folderId)
          ? { ...note, folderId: null }
          : note,
      );
  }

  let nextFolders = folders.filter((folder) => {
    if (!isFolderTrashed(folder)) return true;
    if (expiredFolderIds.has(folder.id)) return false;
    const parentExpired =
      folder.parentId !== null && expiredFolderIds.has(folder.parentId);
    return !parentExpired;
  });

  // A trashed folder with no remaining notes is removed permanently.
  const emptyTrashed = new Set<string>();
  for (const folder of nextFolders) {
    if (!isFolderTrashed(folder)) continue;
    const subtree = new Set(folderSubtreeIds(nextFolders, folder.id));
    const hasNotes = nextNotes.some(
      (note) => note.folderId !== null && subtree.has(note.folderId),
    );
    if (!hasNotes) emptyTrashed.add(folder.id);
  }

  if (emptyTrashed.size > 0) {
    nextFolders = nextFolders.filter((folder) => !emptyTrashed.has(folder.id));
  }

  return { folders: nextFolders, notes: nextNotes };
}

export interface MoveFolderInput {
  folders: readonly Folder[];
  folderId: string;
  parentId: string | null;
}

export function validateMoveFolder({
  folders,
  folderId,
  parentId,
}: MoveFolderInput): RuleResult {
  const folder = folders.find(
    (item) => item.id === folderId && !isFolderTrashed(item),
  );
  if (!folder) {
    return ruleFail("FOLDER_NOT_FOUND", "La carpeta no existe.");
  }
  if (parentId === folderId) {
    return ruleFail(
      "FOLDER_MOVE_CYCLE",
      "Una carpeta no puede moverse dentro de sí misma.",
    );
  }

  let nextDepth = 1;
  if (parentId) {
    const parent = folders.find(
      (item) => item.id === parentId && !isFolderTrashed(item),
    );
    if (!parent) {
      return ruleFail("FOLDER_NOT_FOUND", "La carpeta destino no existe.");
    }
    if (getDescendantFolderIds(folders, folderId).includes(parentId)) {
      return ruleFail(
        "FOLDER_MOVE_CYCLE",
        "Una carpeta no puede moverse dentro de una de sus subcarpetas.",
      );
    }
    nextDepth = parent.depth + 1;
  }

  const depthDelta = nextDepth - folder.depth;
  const subtreeDepths = [
    folder.depth,
    ...getDescendantFolderIds(folders, folderId).map((id) => {
      return folders.find((item) => item.id === id)?.depth ?? folder.depth;
    }),
  ];
  const deepest = Math.max(...subtreeDepths) + depthDelta;
  if (deepest > NOTE_LIMITS.MAX_FOLDER_DEPTH) {
    return ruleFail(
      "FOLDER_DEPTH_LIMIT",
      `Solo se permiten hasta ${NOTE_LIMITS.MAX_FOLDER_DEPTH} niveles de carpetas.`,
    );
  }

  return ruleOk();
}

/** Moves a folder and keeps descendant depths aligned with the new parent. */
export function applyFolderMove(
  folders: readonly Folder[],
  folderId: string,
  parentId: string | null,
): Folder[] {
  const folder = folders.find((item) => item.id === folderId);
  if (!folder) return folders.map((item) => ({ ...item }));

  const parent = parentId
    ? folders.find((item) => item.id === parentId)
    : null;
  const nextDepth = parent ? parent.depth + 1 : 1;
  const depthDelta = nextDepth - folder.depth;
  const movedIds = new Set([
    folderId,
    ...getDescendantFolderIds(folders, folderId),
  ]);

  return folders.map((item) => {
    if (!movedIds.has(item.id)) return { ...item };
    return {
      ...item,
      parentId: item.id === folderId ? parentId : item.parentId,
      depth: item.depth + depthDelta,
    };
  });
}

export type GuestMergeBlock = "folders" | "notes" | "trash";

export interface GuestMergePlan {
  folders: Folder[];
  notes: Note[];
  leftoverFolders: Folder[];
  leftoverNotes: Note[];
  blockedBy: GuestMergeBlock[];
}

/**
 * Chooses which guest folders and notes can join an account that already has
 * data. Nothing already in the account is overwritten. Items that would pass
 * a limit stay in the leftover snapshot.
 */
export function planGuestMerge(
  cloudFolders: readonly Folder[],
  cloudNotes: readonly Note[],
  guestFolders: readonly Folder[],
  guestNotes: readonly Note[],
): GuestMergePlan {
  const cloudFolderIds = new Set(cloudFolders.map((folder) => folder.id));
  const cloudNoteIds = new Set(cloudNotes.map((note) => note.id));
  const folders: Folder[] = [];
  const notes: Note[] = [];
  const leftoverFolders: Folder[] = [];
  const leftoverNotes: Note[] = [];
  const blocked = new Set<GuestMergeBlock>();

  let activeFolderCount = activeFolders(cloudFolders).length;
  let trashCount = trashedNotes(cloudNotes).length;
  const occupancy = new Map<string | null, number>();
  for (const note of activeNotes(cloudNotes)) {
    occupancy.set(note.folderId, (occupancy.get(note.folderId) ?? 0) + 1);
  }

  const importedFolderIds = new Set<string>();

  for (const folder of guestFolders) {
    if (cloudFolderIds.has(folder.id)) {
      leftoverFolders.push(folder);
      continue;
    }
    if (!isFolderTrashed(folder)) {
      if (activeFolderCount >= NOTE_LIMITS.ACCOUNT_MAX_FOLDERS) {
        leftoverFolders.push(folder);
        blocked.add("folders");
        continue;
      }
      activeFolderCount += 1;
    }
    folders.push({ ...folder });
    importedFolderIds.add(folder.id);
  }

  const canUseFolder = (folderId: string | null) =>
    folderId === null ||
    importedFolderIds.has(folderId) ||
    cloudFolders.some(
      (folder) => folder.id === folderId && !isFolderTrashed(folder),
    );

  for (const note of guestNotes) {
    if (cloudNoteIds.has(note.id)) {
      leftoverNotes.push(note);
      continue;
    }
    if (isNoteTrashed(note)) {
      if (trashCount >= NOTE_LIMITS.ACCOUNT_MAX_TRASH) {
        leftoverNotes.push(note);
        blocked.add("trash");
        continue;
      }
      trashCount += 1;
      notes.push({ ...note });
      continue;
    }
    if (!canUseFolder(note.folderId)) {
      leftoverNotes.push(note);
      blocked.add("folders");
      continue;
    }
    const used = occupancy.get(note.folderId) ?? 0;
    if (used >= NOTE_LIMITS.MAX_NOTES_PER_FOLDER) {
      leftoverNotes.push(note);
      blocked.add("notes");
      continue;
    }
    occupancy.set(note.folderId, used + 1);
    notes.push({ ...note });
  }

  // A leftover note keeps its folder locally even if that folder was imported.
  for (const note of leftoverNotes) {
    if (
      note.folderId &&
      !leftoverFolders.some((folder) => folder.id === note.folderId)
    ) {
      const folder = guestFolders.find((item) => item.id === note.folderId);
      if (folder) leftoverFolders.push(folder);
    }
  }

  return {
    folders,
    notes,
    leftoverFolders,
    leftoverNotes,
    blockedBy: [...blocked],
  };
}

export function createClientId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}
