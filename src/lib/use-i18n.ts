"use client";

import { t } from "@/lib/i18n";
import type { Locale, MessageKey } from "@/lib/i18n";
import { useNotesStore } from "@/store/notes-store";

export function useI18n(): {
  locale: Locale;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
} {
  const locale = useNotesStore((state) => state.language);
  return {
    locale,
    t: (key, vars) => t(locale, key, vars),
  };
}
