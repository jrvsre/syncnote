"use client";

import { useDraggable, useDroppable } from "@dnd-kit/core";
import { GripVertical, Pin } from "lucide-react";

import { deriveNoteTitle, isNotePinned } from "@/domain/notes";
import type { Note } from "@/domain/notes";
import { cn } from "@/lib/cn";
import { useI18n } from "@/lib/use-i18n";
import { useNotesStore } from "@/store/notes-store";

interface NoteRowProps {
  note: Note;
  /** Left padding in pixels so the row follows the folder hierarchy. */
  indent: number;
  /** Distinguishes the same note when it is listed twice (pinned + folder). */
  instance?: string;
}

export function NoteRow({ note, indent, instance = "tree" }: NoteRowProps) {
  const selected = useNotesStore(
    (state) => state.selectedNoteId === note.id,
  );
  const selectNote = useNotesStore((state) => state.selectNote);
  const toggleNotePin = useNotesStore((state) => state.toggleNotePin);
  const { t } = useI18n();
  const pinned = isNotePinned(note);

  const {
    attributes,
    listeners,
    setNodeRef: setDragRef,
    isDragging,
  } = useDraggable({
    id: `note-drag:${instance}:${note.id}`,
    data: { kind: "note", noteId: note.id },
  });

  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: `note-drop:${instance}:${note.id}`,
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
        <button
          type="button"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            void toggleNotePin(note.id);
          }}
          aria-label={t(pinned ? "unpinNoteAria" : "pinNoteAria", { title })}
          title={t(pinned ? "unpinNote" : "pinNote")}
          aria-pressed={pinned}
          className={cn(
            "focus-ring flex size-6 shrink-0 items-center justify-center rounded-md transition-colors",
            pinned
              ? "text-accent"
              : "text-muted opacity-0 group-hover:opacity-100 [@media(hover:none)]:opacity-100 hover:text-ink",
          )}
        >
          <Pin
            className="size-3.5"
            strokeWidth={pinned ? 2.2 : 1.9}
            aria-hidden="true"
          />
        </button>
      </div>
    </div>
  );
}
