"use client";

import { useId } from "react";

import { Modal, modalButtonClasses } from "@/components/ui/Modal";
import { useI18n } from "@/lib/use-i18n";
import { useNotesStore } from "@/store/notes-store";

export function GuestMergeDialog() {
  const open = useNotesStore((state) => state.guestMergePromptOpen);
  const keepGuestNotesLocal = useNotesStore((state) => state.keepGuestNotesLocal);
  const uploadFittingGuestNotes = useNotesStore(
    (state) => state.uploadFittingGuestNotes,
  );
  const { t } = useI18n();
  const titleId = useId();

  return (
    <Modal
      open={open}
      onClose={keepGuestNotesLocal}
      labelledBy={titleId}
    >
      <h2
        id={titleId}
        className="pr-6 text-lg font-semibold tracking-tight text-ink"
      >
        {t("guestMergeTitle")}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        {t("guestMergeBody")}
      </p>
      <div className="mt-6 flex flex-col gap-2">
        <button
          type="button"
          autoFocus
          onClick={() => void uploadFittingGuestNotes()}
          className={modalButtonClasses("primary", "h-11 w-full shrink-0")}
        >
          {t("guestMergeUpload")}
        </button>
        <button
          type="button"
          onClick={keepGuestNotesLocal}
          className={modalButtonClasses("secondary", "h-11 w-full shrink-0")}
        >
          {t("guestMergeKeep")}
        </button>
      </div>
    </Modal>
  );
}
