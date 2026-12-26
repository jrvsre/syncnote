"use client";

import { useId } from "react";

import { Modal } from "@/components/ui/Modal";
import { cn } from "@/lib/cn";
import type { Locale } from "@/lib/i18n";
import { useI18n } from "@/lib/use-i18n";
import { useNotesStore } from "@/store/notes-store";

interface LanguageDialogProps {
  open: boolean;
  onClose: () => void;
}

const OPTIONS: { id: Locale; titleKey: "languageEnglish" | "languageSpanish"; native: string }[] =
  [
    { id: "en", titleKey: "languageEnglish", native: "English" },
    { id: "es", titleKey: "languageSpanish", native: "Español" },
  ];

export function LanguageDialog({ open, onClose }: LanguageDialogProps) {
  const { t, locale } = useI18n();
  const setLanguage = useNotesStore((state) => state.setLanguage);
  const titleId = useId();

  function choose(next: Locale) {
    setLanguage(next);
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy={titleId}
      className="max-w-lg p-5 sm:p-6"
    >
      <h2
        id={titleId}
        className="pr-8 text-lg font-semibold tracking-tight text-ink"
      >
        {t("chooseLanguage")}
      </h2>

      <div className="mt-5 grid grid-cols-2 gap-3">
        {OPTIONS.map((option) => {
          const selected = locale === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => choose(option.id)}
              className={cn(
                "focus-ring relative rounded-xl border px-4 py-4 text-left transition-colors",
                selected
                  ? "border-ink/70 bg-raised"
                  : "border-line bg-surface hover:bg-hover",
              )}
            >
              {selected && (
                <span
                  aria-hidden="true"
                  className="absolute right-3 top-3 size-2 rounded-full bg-accent"
                />
              )}
              <p className="text-sm font-semibold text-ink">{option.native}</p>
              <p className="mt-0.5 text-xs text-muted">{t(option.titleKey)}</p>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}
