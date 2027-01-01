import { deriveNoteTitle } from "./notes";
import type { Folder, Note } from "./notes";

export type ExportFormat = "text" | "markdown";

function folderPath(
  folders: readonly Folder[],
  folderId: string | null,
): string {
  if (!folderId) return "";
  const names: string[] = [];
  let current = folders.find((folder) => folder.id === folderId) ?? null;
  const seen = new Set<string>();
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    names.unshift(current.name);
    current = current.parentId
      ? (folders.find((folder) => folder.id === current?.parentId) ?? null)
      : null;
  }
  return names.join(" / ");
}

function noteHeading(note: Note, untitled: string): string {
  return deriveNoteTitle(note.content, untitled);
}

/** Serializes one note as plain text or Markdown. */
export function exportNote(
  note: Note,
  options: {
    format: ExportFormat;
    untitled?: string;
    folderName?: string;
  },
): string {
  const untitled = options.untitled ?? "Untitled note";
  const title = noteHeading(note, untitled);
  const body = markdownBody(note.content, title);
  if (options.format === "text") {
    const folder = options.folderName ? `Folder: ${options.folderName}\n\n` : "";
    return `${folder}${note.content.trimEnd()}\n`;
  }
  const folder = options.folderName ? `\n_${options.folderName}_\n` : "";
  return body ? `# ${title}\n${folder}\n${body}\n` : `# ${title}\n${folder}`;
}

function markdownBody(content: string, title: string): string {
  const trimmed = content.trimEnd();
  const breakAt = trimmed.indexOf("\n");
  const firstLine = (breakAt === -1 ? trimmed : trimmed.slice(0, breakAt)).trim();
  if (firstLine !== title) return trimmed;
  if (breakAt === -1) return "";
  return trimmed.slice(breakAt + 1).trimEnd();
}

/** Serializes the active library as plain text or Markdown. */
export function exportLibrary(
  folders: readonly Folder[],
  notes: readonly Note[],
  options: { format: ExportFormat; untitled?: string },
): string {
  const untitled = options.untitled ?? "Untitled note";
  const active = notes.filter((note) => !note.deletedAt);
  if (active.length === 0) {
    return options.format === "markdown" ? "# SyncNote\n" : "SyncNote\n";
  }
  return active
    .map((note) =>
      exportNote(note, {
        format: options.format,
        untitled,
        folderName: folderPath(folders, note.folderId) || undefined,
      }),
    )
    .join(options.format === "markdown" ? "\n---\n\n" : "\n\n");
}

export function exportFileName(
  format: ExportFormat,
  scope: "note" | "library",
): string {
  const stamp = "syncnote";
  if (scope === "library") {
    return format === "markdown" ? `${stamp}-notes.md` : `${stamp}-notes.txt`;
  }
  return format === "markdown" ? `${stamp}-note.md` : `${stamp}-note.txt`;
}
