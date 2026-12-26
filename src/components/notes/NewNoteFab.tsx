"use client";

import { Plus } from "lucide-react";

import { useI18n } from "@/lib/use-i18n";
import { useNotesStore } from "@/store/notes-store";

export function NewNoteFab() {
  const startNewNote = useNotesStore((state) => state.startNewNote);
  const { t } = useI18n();

  return (
    <button
      type="button"
      onClick={startNewNote}
      aria-label={t("newNote")}
      title={t("newNoteShortcut")}
      className="focus-ring fixed bottom-5 right-5 z-30 flex size-14 items-center justify-center rounded-full bg-accent-solid text-on-accent shadow-[0_14px_32px_-10px_var(--shadow-color)] transition-all duration-150 hover:scale-105 hover:bg-accent-solid-hover active:scale-95 sm:bottom-7 sm:right-7"
    >
      <Plus className="size-6" strokeWidth={2.2} aria-hidden="true" />
    </button>
  );
}
