"use client";

import { downloadTextFile } from "@/lib/download-file";
import { exportFileName, exportLibrary } from "@/domain/export-notes";
import { useI18n } from "@/lib/use-i18n";
import { useNotesStore } from "@/store/notes-store";
import { modalButtonClasses } from "@/components/ui/Modal";

export function InactivityNotice() {
  const { t } = useI18n();
  const status = useNotesStore((state) => state.inactivityStatus);
  const folders = useNotesStore((state) => state.folders);
  const notes = useNotesStore((state) => state.notes);
  const keepInactiveAccount = useNotesStore((state) => state.keepInactiveAccount);
  const deleteExpiredAccount = useNotesStore(
    (state) => state.deleteExpiredAccount,
  );
  const dismissInactivityWarning = useNotesStore(
    (state) => state.dismissInactivityWarning,
  );

  if (!status) return null;

  function exportBackup() {
    downloadTextFile(
      exportFileName("markdown", "library"),
      exportLibrary(folders, notes, {
        format: "markdown",
        untitled: t("untitledNote"),
      }),
    );
  }

  if (status === "approaching") {
    return (
      <div className="border-b border-line bg-accent-soft px-4 py-3 text-sm text-ink">
        <p className="font-medium">{t("inactivityWarningTitle")}</p>
        <p className="mt-1 text-muted">{t("inactivityWarningBody")}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            className={modalButtonClasses("secondary")}
            onClick={exportBackup}
          >
            {t("exportLibraryMarkdown")}
          </button>
          <button
            type="button"
            className={modalButtonClasses("primary")}
            onClick={dismissInactivityWarning}
          >
            {t("inactivityDismiss")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay px-5">
      <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-sm">
        <h2 className="text-lg font-semibold tracking-tight">
          {t("inactivityExpiredTitle")}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {t("inactivityExpiredBody")}
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            className={modalButtonClasses("primary", "w-full")}
            onClick={() => void keepInactiveAccount()}
          >
            {t("inactivityKeep")}
          </button>
          <button
            type="button"
            className={modalButtonClasses("secondary", "w-full")}
            onClick={exportBackup}
          >
            {t("exportLibraryMarkdown")}
          </button>
          <button
            type="button"
            className={modalButtonClasses("danger", "w-full")}
            onClick={() => void deleteExpiredAccount()}
          >
            {t("inactivityDelete")}
          </button>
        </div>
      </div>
    </div>
  );
}
