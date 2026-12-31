"use client";

import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type { DragEndEvent, DragStartEvent } from "@dnd-kit/core";
import { FileText, Folder } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";

import { deriveNoteTitle, getDescendantFolderIds } from "@/domain/notes";
import { useI18n } from "@/lib/use-i18n";
import { useNotesStore } from "@/store/notes-store";

interface DragProviderProps {
  children: ReactNode;
}

interface DragData {
  kind?: "note" | "folder" | "root" | "folder-insert";
  noteId?: string;
  folderId?: string | null;
  parentId?: string | null;
  beforeFolderId?: string | null;
}

/**
 * Drag & drop for notes and folders. Rows can be grabbed from anywhere;
 * notes drop on a folder, another note or the root, and folders drop on
 * another folder, the root, or a sibling insertion line.
 */
export function DragProvider({ children }: DragProviderProps) {
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const notes = useNotesStore((state) => state.notes);
  const folders = useNotesStore((state) => state.folders);
  const moveNote = useNotesStore((state) => state.moveNote);
  const moveFolder = useNotesStore((state) => state.moveFolder);
  const { t } = useI18n();
  const untitledNote = t("untitledNote");

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 180, tolerance: 8 },
    }),
  );

  const activeNote = activeNoteId
    ? notes.find((note) => note.id === activeNoteId)
    : undefined;
  const activeFolder = activeFolderId
    ? folders.find((folder) => folder.id === activeFolderId)
    : undefined;

  function handleDragStart(event: DragStartEvent) {
    const data = event.active.data.current as DragData | undefined;
    if (data?.kind === "note" && data.noteId) {
      setActiveNoteId(data.noteId);
      setActiveFolderId(null);
      return;
    }
    if (data?.kind === "folder" && data.folderId) {
      setActiveFolderId(data.folderId);
      setActiveNoteId(null);
    }
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveNoteId(null);
    setActiveFolderId(null);

    const activeData = event.active.data.current as DragData | undefined;
    const overData = event.over?.data.current as DragData | undefined;

    if (!event.over || !overData || !activeData) return;

    if (activeData.kind === "note" && activeData.noteId) {
      const noteId = activeData.noteId;

      if (overData.kind === "folder" && overData.folderId) {
        void moveNote(noteId, overData.folderId);
        return;
      }

      if (overData.kind === "root") {
        void moveNote(noteId, null);
        return;
      }

      if (overData.kind === "note" && overData.noteId) {
        void moveNote(noteId, overData.folderId ?? null, overData.noteId);
      }
      return;
    }

    if (activeData.kind === "folder" && activeData.folderId) {
      const folderId = activeData.folderId;
      if (overData.kind === "folder-insert") {
        const parentId = overData.parentId ?? null;
        if (
          parentId === folderId ||
          (parentId !== null &&
            getDescendantFolderIds(folders, folderId).includes(parentId))
        ) {
          return;
        }
        void moveFolder(folderId, parentId, overData.beforeFolderId ?? null);
        return;
      }
      if (overData.kind === "root") {
        void moveFolder(folderId, null);
        return;
      }

      const targetFolderId =
        overData.kind === "folder"
          ? (overData.folderId ?? null)
          : overData.kind === "note"
            ? (overData.folderId ?? null)
            : null;

      if (!targetFolderId || targetFolderId === folderId) return;
      if (getDescendantFolderIds(folders, folderId).includes(targetFolderId)) {
        return;
      }
      void moveFolder(folderId, targetFolderId);
    }
  }

  function handleDragCancel() {
    setActiveNoteId(null);
    setActiveFolderId(null);
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      {children}
      <DragOverlay
        dropAnimation={{ duration: 160, easing: "cubic-bezier(0.2, 0, 0, 1)" }}
        className="pointer-events-none z-[120]"
      >
        {activeNote ? (
          <div className="flex max-w-[240px] cursor-grabbing items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-[13px] font-medium text-ink shadow-xl">
            <FileText
              className="size-3.5 shrink-0 text-accent"
              strokeWidth={1.9}
              aria-hidden="true"
            />
            <span className="truncate">
              {deriveNoteTitle(activeNote.content, untitledNote)}
            </span>
          </div>
        ) : activeFolder ? (
          <div className="flex max-w-[240px] cursor-grabbing items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-[13px] font-medium text-ink shadow-xl">
            <Folder
              className="size-3.5 shrink-0 text-accent"
              strokeWidth={1.9}
              aria-hidden="true"
            />
            <span className="truncate">{activeFolder.name}</span>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
