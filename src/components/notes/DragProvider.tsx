"use client";

import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type { DragEndEvent, DragStartEvent } from "@dnd-kit/core";
import { FileText } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";

import { deriveNoteTitle } from "@/domain/notes";
import { useNotesStore } from "@/store/notes-store";

interface DragProviderProps {
  children: ReactNode;
}

interface DragData {
  kind?: "note" | "folder" | "root";
  noteId?: string;
  folderId?: string | null;
}

/**
 * Notes-only drag & drop layer. Notes can be dropped on a folder header, on
 * another note (move + reorder) or on the "Sin carpeta" root zone.
 */
export function DragProvider({ children }: DragProviderProps) {
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const notes = useNotesStore((state) => state.notes);
  const moveNote = useNotesStore((state) => state.moveNote);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  const activeNote = activeNoteId
    ? notes.find((note) => note.id === activeNoteId)
    : undefined;

  function handleDragStart(event: DragStartEvent) {
    const data = event.active.data.current as DragData | undefined;
    if (data?.kind === "note" && data.noteId) {
      setActiveNoteId(data.noteId);
    }
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveNoteId(null);

    const activeData = event.active.data.current as DragData | undefined;
    const overData = event.over?.data.current as DragData | undefined;

    if (
      !event.over ||
      !overData ||
      activeData?.kind !== "note" ||
      !activeData.noteId
    ) {
      return;
    }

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
  }

  function handleDragCancel() {
    setActiveNoteId(null);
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
              {deriveNoteTitle(activeNote.content)}
            </span>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
