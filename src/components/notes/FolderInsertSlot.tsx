"use client";

import { useDndContext, useDroppable } from "@dnd-kit/core";

import { getDescendantFolderIds } from "@/domain/notes";
import { cn } from "@/lib/cn";
import { useNotesStore } from "@/store/notes-store";

interface FolderInsertSlotProps {
  parentId: string | null;
  /** Sibling to insert before. `null` places the folder last at this level. */
  beforeFolderId: string | null;
  indent: number;
  /** Leaves a short strip after the last folder so it can be dropped below. */
  atEnd?: boolean;
}

/**
 * Drop target between folders. The blue line means the dragged folder will
 * stay at this level, outside the neighboring folders.
 */
export function FolderInsertSlot({
  parentId,
  beforeFolderId,
  indent,
  atEnd = false,
}: FolderInsertSlotProps) {
  const folders = useNotesStore((state) => state.folders);
  const { active } = useDndContext();
  const activeData = active?.data.current as
    | { kind?: string; folderId?: string }
    | undefined;
  const draggedFolderId =
    activeData?.kind === "folder" ? (activeData.folderId ?? null) : null;

  const blocked =
    draggedFolderId !== null &&
    (parentId === draggedFolderId ||
      beforeFolderId === draggedFolderId ||
      (parentId !== null &&
        getDescendantFolderIds(folders, draggedFolderId).includes(parentId)));

  const { setNodeRef, isOver } = useDroppable({
    id: `folder-insert:${parentId ?? "root"}:${beforeFolderId ?? "end"}`,
    data: { kind: "folder-insert", parentId, beforeFolderId },
    disabled: !draggedFolderId || blocked,
  });

  if (!draggedFolderId || blocked) return null;

  return (
    <div
      className={cn("relative", atEnd ? "h-10" : "h-0")}
      style={{ marginLeft: indent }}
    >
      <div
        ref={setNodeRef}
        data-folder-insert={beforeFolderId ?? "end"}
        data-folder-insert-parent={parentId ?? "root"}
        className={cn(
          "absolute inset-x-0 z-20",
          atEnd ? "inset-y-0" : "-top-2 h-4",
        )}
      >
        <span
          aria-hidden="true"
          data-folder-insert-line={isOver ? "active" : "idle"}
          className={cn(
            "pointer-events-none absolute inset-x-2 h-0.5 rounded-full transition-colors",
            atEnd ? "top-1" : "top-1/2 -translate-y-1/2",
            isOver ? "bg-accent" : "bg-transparent",
          )}
        />
      </div>
    </div>
  );
}
