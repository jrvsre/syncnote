"use client";

import { useDraggable, useDroppable } from "@dnd-kit/core";
import { GripVertical } from "lucide-react";

import { deriveNoteTitle } from "@/domain/notes";
import type { Note } from "@/domain/notes";
import { cn } from "@/lib/cn";
import { useNotesStore } from "@/store/notes-store";

interface NoteRowProps {
  note: Note;
  /** Left padding in pixels so the row follows the folder hierarchy. */
  indent: number;
}

export function NoteRow({ note, indent }: NoteRowProps) {
  const selected = useNotesStore(
    (state) => state.selectedNoteId === note.id,
  );
  const selectNote = useNotesStore((state) => state.selectNote);

  const {
    attributes,
    listeners,
    setNodeRef: setDragRef,
    setActivatorNodeRef,
    isDragging,
  } = useDraggable({
    id: `note-drag:${note.id}`,
    data: { kind: "note", noteId: note.id },
  });

  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: `note-drop:${note.id}`,
    data: { kind: "note", noteId: note.id, folderId: note.folderId },
    disabled: isDragging,
  });

  const title = deriveNoteTitle(note.content);

  return (
    <div ref={setDropRef} className="relative">
      {isOver && !isDragging && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-2 top-0 z-10 h-0.5 rounded-full bg-accent"
        />
      )}
      <div
        ref={setDragRef}
        style={{ paddingLeft: indent }}
        className={cn(
          "group flex items-center gap-0.5 rounded-lg pr-1.5 transition-colors",
          selected
            ? "bg-active text-ink"
            : "text-ink-soft hover:bg-hover",
          isDragging && "opacity-35",
        )}
      >
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...listeners}
          {...attributes}
          aria-label={`Arrastrar nota: ${title}`}
          title="Arrastrar nota"
          className="flex h-7 w-5 shrink-0 cursor-grab touch-none items-center justify-center rounded text-muted opacity-0 transition-opacity hover:text-ink focus-visible:opacity-100 group-hover:opacity-100 active:cursor-grabbing [@media(hover:none)]:opacity-100"
        >
          <GripVertical className="size-3" strokeWidth={2} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => selectNote(note.id)}
          title={title}
          className={cn(
            "min-w-0 flex-1 truncate rounded-md py-1.5 pr-1.5 text-left text-[13px] leading-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            selected ? "font-medium" : "font-normal",
          )}
        >
          {title}
        </button>
      </div>
    </div>
  );
}
