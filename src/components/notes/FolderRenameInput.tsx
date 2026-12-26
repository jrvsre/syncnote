"use client";

import { useRef, useState } from "react";
import type { KeyboardEvent } from "react";

import { NOTE_LIMITS } from "@/domain/notes";
import { useI18n } from "@/lib/use-i18n";
import { useNotesStore } from "@/store/notes-store";

interface FolderRenameInputProps {
  folderId: string;
  initialName: string;
}

/** Inline rename field. Mounted only while the folder is being renamed. */
export function FolderRenameInput({
  folderId,
  initialName,
}: FolderRenameInputProps) {
  const [value, setValue] = useState(initialName);
  const finishedRef = useRef(false);
  const { t } = useI18n();

  async function finish(cancel: boolean) {
    if (finishedRef.current) return;
    finishedRef.current = true;

    if (!cancel) {
      await useNotesStore.getState().renameFolder(folderId, value);
    }

    const current = useNotesStore.getState();
    if (current.renamingFolderId === folderId) {
      current.setRenamingFolderId(null);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;

    if (event.key === "Enter") {
      event.preventDefault();
      void finish(false);
    } else if (event.key === "Escape") {
      event.preventDefault();
      void finish(true);
    }
  }

  return (
    <input
      autoFocus
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onKeyDown={handleKeyDown}
      onFocus={(event) => event.currentTarget.select()}
      onBlur={() => void finish(false)}
      maxLength={NOTE_LIMITS.MAX_FOLDER_NAME_LENGTH}
      aria-label={t("folderName")}
      spellCheck={false}
      className="mr-1.5 min-w-0 flex-1 rounded-md border border-accent/40 bg-surface px-1.5 py-0.5 text-[13px] leading-5 text-ink outline-none ring-2 ring-ring"
    />
  );
}
