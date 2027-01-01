"use client";

import { useEffect } from "react";

import { applyDocumentTitle } from "@/lib/document-title";
import { applyLanguageToDocument, readLanguagePreference } from "@/lib/i18n";
import { useNotesStore } from "@/store/notes-store";

/**
 * Applies the saved language, or the browser language on a first visit,
 * on pages that do not hydrate the notes store.
 */
export function LanguageBootstrap() {
  useEffect(() => {
    const language = readLanguagePreference();
    applyLanguageToDocument(language);
    applyDocumentTitle(language, window.location.pathname);
    useNotesStore.setState({ language });
  }, []);

  return null;
}
