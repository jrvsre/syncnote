"use client";

import { useDraggable, useDroppable } from "@dnd-kit/core";
import {
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  FolderPlus,
  Pencil,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";

import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  activeNotesInFolderSubtree,
  getChildFolders,
  getNotesInFolder,
  isNotePinned,
  NOTE_LIMITS,
} from "@/domain/notes";
import type { Folder as FolderModel, Note } from "@/domain/notes";
import { cn } from "@/lib/cn";
import { useI18n } from "@/lib/use-i18n";
import { useNotesStore } from "@/store/notes-store";

import { FolderInsertSlot } from "./FolderInsertSlot";
import { FolderRenameInput } from "./FolderRenameInput";
import { NoteRow } from "./NoteRow";

interface FolderNodeProps {
  folder: FolderModel;
  folders: readonly FolderModel[];
  notes: readonly Note[];
}

const actionButtonClasses =
  "focus-ring flex size-6 items-center justify-center rounded-md text-muted transition-colors hover:bg-active hover:text-ink";

export function FolderNode({ folder, folders, notes }: FolderNodeProps) {
  const expanded = useNotesStore((state) =>
    Boolean(state.expandedFolderIds[folder.id]),
  );
  const toggleFolderExpanded = useNotesStore(
    (state) => state.toggleFolderExpanded,
  );
  const selectFolder = useNotesStore((state) => state.selectFolder);
  const selectedFolderId = useNotesStore((state) => state.selectedFolderId);
  const selectedNoteId = useNotesStore((state) => state.selectedNoteId);
  const hasDraft = useNotesStore((state) => state.draft !== null);
  const isRenaming = useNotesStore(
    (state) => state.renamingFolderId === folder.id,
  );
  const setRenamingFolderId = useNotesStore(
    (state) => state.setRenamingFolderId,
  );
  const createFolder = useNotesStore((state) => state.createFolder);
  const deleteFolder = useNotesStore((state) => state.deleteFolder);
  const { t } = useI18n();

  const [confirmDelete, setConfirmDelete] = useState(false);

  const {
    attributes,
    listeners,
    setNodeRef: setDragRef,
    isDragging,
  } = useDraggable({
    id: `folder-drag:${folder.id}`,
    data: { kind: "folder", folderId: folder.id },
    disabled: isRenaming,
  });

  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: `folder-drop:${folder.id}`,
    data: { kind: "folder", folderId: folder.id },
    disabled: isDragging,
  });

  const childFolders = useMemo(
    () => getChildFolders(folders, folder.id),
    [folders, folder.id],
  );
  const childNotes = useMemo(
    () =>
      getNotesInFolder(notes, folder.id).filter((note) => !isNotePinned(note)),
    [notes, folder.id],
  );

  const isSelectedView =
    selectedFolderId === folder.id && !selectedNoteId && !hasDraft;
  const isActiveBranch =
    selectedFolderId === folder.id && (Boolean(selectedNoteId) || hasDraft);
  const isMaxDepth = folder.depth >= NOTE_LIMITS.MAX_FOLDER_DEPTH;
  const indent = 8 + (folder.depth - 1) * 14;
  const iconTone =
    isActiveBranch || isSelectedView ? "text-accent" : "text-muted";

  return (
    <div className="relative">
      <FolderInsertSlot
        parentId={folder.parentId}
        beforeFolderId={folder.id}
        indent={indent}
      />
      <div
        ref={(node) => {
          setDropRef(node);
          setDragRef(node);
        }}
        style={{ paddingLeft: indent }}
        {...(isRenaming ? {} : listeners)}
        {...(isRenaming ? {} : attributes)}
        role={undefined}
        tabIndex={undefined}
        className={cn(
          "group flex items-center gap-0.5 rounded-lg pr-1 transition-colors",
          !isRenaming && "cursor-grab active:cursor-grabbing",
          isOver
            ? "bg-accent-soft ring-1 ring-inset ring-accent/40"
            : isSelectedView
              ? "bg-active"
              : "hover:bg-hover",
          isDragging && "opacity-35",
        )}
      >
        <button
          type="button"
          aria-label={expanded ? t("collapseFolder") : t("expandFolder")}
          aria-expanded={expanded}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => toggleFolderExpanded(folder.id)}
          className="focus-ring flex size-6 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:text-ink"
        >
          {expanded ? (
            <ChevronDown className="size-3.5" strokeWidth={2} aria-hidden="true" />
          ) : (
            <ChevronRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
          )}
        </button>

        {isRenaming ? (
          <FolderRenameInput
            key={folder.id}
            folderId={folder.id}
            initialName={folder.name}
          />
        ) : (
          <>
            <button
              type="button"
              onClick={() => selectFolder(folder.id)}
              title={folder.name}
              className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md py-1.5 text-left text-[13px] leading-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {expanded ? (
                <FolderOpen
                  className={cn("size-3.5 shrink-0", iconTone)}
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
              ) : (
                <Folder
                  className={cn("size-3.5 shrink-0", iconTone)}
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
              )}
              <span
                className={cn(
                  "truncate",
                  isSelectedView ? "font-medium text-ink" : "text-ink-soft",
                )}
              >
                {folder.name}
              </span>
              {childNotes.length > 0 && (
                <span
                  title={t("notesInFolder", {
                    count: childNotes.length,
                    unit: childNotes.length === 1 ? t("note") : t("notesLower"),
                  })}
                  className="ml-0.5 shrink-0 rounded-full bg-hover px-1.5 py-px text-[10px] font-medium tabular-nums text-muted"
                >
                  {childNotes.length}
                </span>
              )}
            </button>

            <div
              className="flex shrink-0 items-center opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
              onPointerDown={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => void createFolder(folder.id)}
                aria-label={t("newSubfolder")}
                aria-disabled={isMaxDepth}
                title={isMaxDepth ? t("maxDepth") : t("newSubfolder")}
                className={cn(actionButtonClasses, isMaxDepth && "opacity-40")}
              >
                <FolderPlus className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setRenamingFolderId(folder.id)}
                aria-label={t("renameFolder", { name: folder.name })}
                title={t("rename")}
                className={actionButtonClasses}
              >
                <Pencil className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                aria-label={t("deleteFolder", { name: folder.name })}
                title={t("delete")}
                className={cn(
                  actionButtonClasses,
                  "text-danger hover:bg-danger-soft hover:text-danger",
                )}
              >
                <Trash2 className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
              </button>
            </div>
          </>
        )}
      </div>

      {expanded && (
        <div>
          {childNotes.map((note) => (
            <NoteRow key={note.id} note={note} indent={indent + 20} />
          ))}
          {childFolders.map((child) => (
            <FolderNode
              key={child.id}
              folder={child}
              folders={folders}
              notes={notes}
            />
          ))}
          {childFolders.length > 0 && (
            <FolderInsertSlot
              parentId={folder.id}
              beforeFolderId={null}
              indent={indent + 14}
              atEnd
            />
          )}
          {childNotes.length === 0 && childFolders.length === 0 && (
            <p
              style={{ paddingLeft: indent + 26 }}
              className="py-1 text-[11px] italic text-muted/70"
            >
              {t("emptyFolder")}
            </p>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmDelete}
        title={t("deleteFolderTitle", { name: folder.name })}
        description={
          activeNotesInFolderSubtree(folders, notes, folder.id).length === 0
            ? t("deleteFolderBodyEmpty")
            : t("deleteFolderBody")
        }
        confirmLabel={t("deleteFolderConfirm")}
        tone="danger"
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          void deleteFolder(folder.id);
        }}
      />
    </div>
  );
}
