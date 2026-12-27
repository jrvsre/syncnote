"use client";

import Link from "next/link";

import { useI18n } from "@/lib/use-i18n";
import { useNotesStore } from "@/store/notes-store";

export function GuestNotesBanner() {
  const pending = useNotesStore((state) => state.guestNotesPending);
  const promptOpen = useNotesStore((state) => state.guestMergePromptOpen);
  const authenticated = useNotesStore(
    (state) => state.authStatus === "authenticated",
  );
  const uploadFittingGuestNotes = useNotesStore(
    (state) => state.uploadFittingGuestNotes,
  );
  const { t } = useI18n();

  if (!authenticated || !pending || promptOpen) return null;

  return (
    <div className="border-b border-line bg-accent-soft px-4 py-2.5 text-xs leading-relaxed text-ink">
      <p>{t("guestNotesBanner")}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void uploadFittingGuestNotes()}
          className="focus-ring rounded-lg bg-accent-solid px-2.5 py-1 font-medium text-on-accent"
        >
          {t("guestNotesUpload")}
        </button>
        <Link
          href="/faq"
          className="focus-ring rounded-lg px-2.5 py-1 font-medium text-accent hover:bg-hover"
        >
          {t("guestNotesFaq")}
        </Link>
      </div>
    </div>
  );
}
