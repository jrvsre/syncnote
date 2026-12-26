"use client";

import { useDraggable, useDroppable } from "@dnd-kit/core";
import { GripVertical } from "lucide-react";

import { deriveNoteTitle } from "@/domain/notes";
import type { Note } from "@/domain/notes";
import { cn } from "@/lib/cn";
import { useI18n } from "@/lib/use-i18n";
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
  const { t } = useI18n();

  const {
    attributes,
    listeners,
    setNodeRef: setDragRef,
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

  const title = deriveNoteTitle(note.content, t("untitledNote"));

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
        {...listeners}
        {...attributes}
        role={undefined}
        tabIndex={undefined}
        style={{ paddingLeft: indent }}
        className={cn(
          "group flex cursor-grab items-center gap-0.5 rounded-lg pr-1.5 transition-colors active:cursor-grabbing",
          selected
            ? "bg-active text-ink"
            : "text-ink-soft hover:bg-hover",
          isDragging && "opacity-35",
        )}
      >
        <span
          aria-hidden="true"
          className="flex h-7 w-5 shrink-0 items-center justify-center text-muted opacity-0 transition-opacity group-hover:opacity-100 [@media(hover:none)]:opacity-100"
        >
          <GripVertical className="size-3" strokeWidth={2} />
        </span>
        <button
          type="button"
          onClick={() => selectNote(note.id)}
          title={title}
          aria-label={t("noteAria", { title })}
          className={cn(
            "min-w-0 flex-1 cursor-grab truncate rounded-md py-1.5 pr-1.5 text-left text-[13px] leading-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing",
            selected ? "font-medium" : "font-normal",
          )}
        >
          {title}
        </button>
      </div>
    </div>
  );
}
