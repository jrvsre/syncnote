"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";

import { AuthDialog } from "@/components/auth/AuthDialog";
import { EmailVerificationGate } from "@/components/auth/EmailVerificationGate";
import { VaultGate } from "@/components/auth/VaultGate";
import { SuggestionFab } from "@/components/suggestions/SuggestionFab";
import { AppLogo } from "@/components/ui/AppLogo";
import { DEFAULT_LOCALE, readLanguagePreference, t } from "@/lib/i18n";
import {
  DICTATION_SHORTCUT_EVENT,
  isDictationShortcut,
} from "@/lib/speech-dictation";
import { useI18n } from "@/lib/use-i18n";
import { useNotesStore } from "@/store/notes-store";

import { AppToaster } from "./AppToaster";
import { DragProvider } from "./DragProvider";
import { Editor } from "./Editor";
import { GuestMergeDialog } from "./GuestMergeDialog";
import { GuestNotesBanner } from "./GuestNotesBanner";
import { InactivityNotice } from "./InactivityNotice";
import { GuestUpgradeModal } from "./GuestUpgradeModal";
import { NewNoteFab } from "./NewNoteFab";
import { PrivacyNoticeDialog } from "./PrivacyNoticeDialog";
import { Sidebar } from "./Sidebar";

function subscribeLanguage() {
  return () => {};
}

function AppLoading() {
  const locale = useSyncExternalStore(
    subscribeLanguage,
    readLanguagePreference,
    () => DEFAULT_LOCALE,
  );

  return (
    <div className="flex h-dvh items-center justify-center bg-canvas text-ink">
      <div className="flex flex-col items-center gap-3">
        <AppLogo className="animate-soft-pulse size-11" />
        <p className="text-xs text-muted">{t(locale, "loadingNotes")}</p>
      </div>
    </div>
  );
}

export function NotesApp({
  openNewNote = false,
}: {
  openNewNote?: boolean;
}) {
  const hydrated = useNotesStore((state) => state.hydrated);
  const authStatus = useNotesStore((state) => state.authStatus);
  const hydrate = useNotesStore((state) => state.hydrate);
  const sidebarOpen = useNotesStore((state) => state.sidebarOpen);
  const toggleSidebar = useNotesStore((state) => state.toggleSidebar);
  const startNewNote = useNotesStore((state) => state.startNewNote);
  const { t: translate } = useI18n();
  const openedNewNote = useRef(false);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (!hydrated || !openNewNote || openedNewNote.current) return;
    if (
      authStatus === "unverified" ||
      authStatus === "locked" ||
      authStatus === "initializing"
    ) {
      return;
    }
    openedNewNote.current = true;
    startNewNote();
  }, [hydrated, openNewNote, authStatus, startNewNote]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (isDictationShortcut(event)) {
        if (document.querySelector('[role="dialog"]')) return;
        event.preventDefault();
        window.dispatchEvent(new Event(DICTATION_SHORTCUT_EVENT));
        return;
      }

      const modifier = event.ctrlKey || event.metaKey;
      if (!modifier || event.shiftKey) return;

      if (event.altKey && event.key.toLowerCase() === "n") {
        if (document.querySelector('[role="dialog"]')) return;
        event.preventDefault();
        startNewNote();
        return;
      }

      if (!event.altKey && event.key.toLowerCase() === "k") {
        if (document.querySelector('[role="dialog"]')) return;
        event.preventDefault();
        window.dispatchEvent(new Event("syncnote:focus-search"));
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [startNewNote]);

  if (!hydrated) return <AppLoading />;
  if (authStatus === "unverified") {
    return (
      <>
        <EmailVerificationGate />
        <AppToaster />
      </>
    );
  }
  if (authStatus === "locked") {
    return (
      <>
        <VaultGate />
        <AppToaster />
      </>
    );
  }

  return (
    <DragProvider>
      <div className="flex h-dvh w-full overflow-hidden bg-canvas text-ink">
        <Sidebar />

        {sidebarOpen && (
          <button
            type="button"
            aria-label={translate("closeSidebar")}
            onClick={toggleSidebar}
            className="animate-fade-in fixed inset-0 z-40 cursor-default bg-overlay backdrop-blur-[1px] md:hidden"
          />
        )}

        <main className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-canvas">
          <GuestNotesBanner />
          <InactivityNotice />
          <Editor />
          <NewNoteFab />
          <SuggestionFab />
        </main>

        <GuestUpgradeModal />
        <GuestMergeDialog />
        <AuthDialog />
        <PrivacyNoticeDialog />
      </div>
      <AppToaster />
    </DragProvider>
  );
}
