"use client";

import { useDndMonitor, useDroppable } from "@dnd-kit/core";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  Folder,
  FolderPlus,
  LoaderCircle,
  LogIn,
  LogOut,
  Moon,
  PanelLeftClose,
  Search,
  Settings,
  StickyNote,
  Sun,
  Trash2,
  RotateCcw,
  User,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { AppLogo } from "@/components/ui/AppLogo";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { InfoHint } from "@/components/ui/InfoHint";
import {
  deriveNoteTitle,
  getChildFolders,
  getNotesInFolder,
  getPinnedNotes,
  isNotePinned,
  NOTE_LIMITS,
  folderSubtreeIds,
  searchNotes,
  trashRootFolders,
} from "@/domain/notes";
import { accountAvatarInitial } from "@/lib/account-avatar";
import { cn } from "@/lib/cn";
import { downloadTextFile } from "@/lib/download-file";
import { exportFileName, exportLibrary } from "@/domain/export-notes";
import {
  VAULT_SECRET_FIELD,
  VAULT_SECRET_FIELD_CLASS,
} from "@/lib/vault-secret-field";
import { useInstallPrompt } from "@/components/pwa/InstallPrompt";
import type { DictationLanguagePreference } from "@/lib/speech-dictation";
import { useI18n } from "@/lib/use-i18n";
import { useNotesStore } from "@/store/notes-store";

import { FolderInsertSlot } from "./FolderInsertSlot";
import { FolderNode } from "./FolderNode";
import { LanguageDialog } from "./LanguageDialog";
import { NoteRow } from "./NoteRow";

function trashDaysLeft(deletedAt: string): number {
  const elapsed = Date.now() - Date.parse(deletedAt);
  if (!Number.isFinite(elapsed)) return NOTE_LIMITS.TRASH_RETENTION_DAYS;
  const remaining =
    NOTE_LIMITS.TRASH_RETENTION_DAYS - Math.floor(elapsed / 86_400_000);
  return Math.max(0, remaining);
}

function TrashSection() {
  const { t } = useI18n();
  const trash = useNotesStore((state) => state.trashedNotes);
  const trashedFolderList = useNotesStore((state) => state.trashedFolders);
  const restoreNote = useNotesStore((state) => state.restoreNote);
  const restoreFolder = useNotesStore((state) => state.restoreFolder);
  const deleteNoteForever = useNotesStore((state) => state.deleteNoteForever);
  const deleteFolderForever = useNotesStore((state) => state.deleteFolderForever);
  const emptyTrash = useNotesStore((state) => state.emptyTrash);
  const trashRoots = trashRootFolders(trashedFolderList);
  const trashedFolderIds = new Set(trashedFolderList.map((folder) => folder.id));
  const looseNotes = trash.filter(
    (note) => note.folderId === null || !trashedFolderIds.has(note.folderId),
  );
  const trashCount = trash.length;
  const [open, setOpen] = useState(trashCount > 0);
  const [confirmEmpty, setConfirmEmpty] = useState(false);
  const [foreverId, setForeverId] = useState<string | null>(null);
  const [foreverFolderId, setForeverFolderId] = useState<string | null>(null);
  const previousCount = useRef(trashCount);

  useEffect(() => {
    if (trashCount > previousCount.current) setOpen(true);
    previousCount.current = trashCount;
  }, [trashCount]);

  return (
    <div className="mt-3 border-t border-line pt-2">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={open ? t("collapseTrash") : t("expandTrash")}
        className="focus-ring mx-1 flex w-[calc(100%-0.5rem)] items-center gap-1.5 rounded-lg px-2 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted transition-colors hover:bg-hover hover:text-ink"
      >
        {open ? (
          <ChevronDown className="size-3.5" strokeWidth={2} aria-hidden="true" />
        ) : (
          <ChevronRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
        )}
        <Trash2 className="size-3" strokeWidth={2} aria-hidden="true" />
        <span>{t("trash")}</span>
        <span className="ml-auto text-[10px] font-medium tabular-nums tracking-normal">
          {trashCount}
        </span>
      </button>

      {open && (
        <div className="mt-1 space-y-0.5">
          {trashCount === 0 ? (
            <p className="px-3 py-1 text-[11px] italic text-muted/70">
              {t("trashEmpty")}
            </p>
          ) : (
            <>
              {trashRoots.map((folder) => {
                const days = folder.deletedAt
                  ? trashDaysLeft(folder.deletedAt)
                  : NOTE_LIMITS.TRASH_RETENTION_DAYS;
                const subtree = new Set(
                  folderSubtreeIds(trashedFolderList, folder.id),
                );
                const folderNotes = trash.filter(
                  (note) => note.folderId !== null && subtree.has(note.folderId),
                );
                return (
                  <div key={folder.id} className="mx-1 rounded-lg px-2 py-1 text-ink-soft">
                    <div className="flex items-center gap-1">
                      <Folder className="size-3.5 shrink-0 text-muted" strokeWidth={1.9} aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] leading-5">{folder.name}</p>
                        <p className="text-[10px] text-muted">
                          {days === 0
                            ? t("trashDeletesToday")
                            : t("trashDays", {
                                count: days,
                                unit: days === 1 ? t("day") : t("days"),
                              })}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void restoreFolder(folder.id)}
                        aria-label={t("restoreFolder", { name: folder.name })}
                        title={t("restore")}
                        className="focus-ring flex size-6 items-center justify-center rounded-md text-muted hover:bg-hover hover:text-ink"
                      >
                        <RotateCcw className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setForeverFolderId(folder.id)}
                        aria-label={t("deleteForeverFolder", { name: folder.name })}
                        title={t("deleteForever")}
                        className="focus-ring flex size-6 items-center justify-center rounded-md text-danger hover:bg-danger-soft"
                      >
                        <Trash2 className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                      </button>
                    </div>
                    {folderNotes.map((note) => (
                      <p
                        key={note.id}
                        className="truncate pl-5 text-[12px] leading-5 text-muted"
                      >
                        {deriveNoteTitle(note.content, t("untitledNote"))}
                      </p>
                    ))}
                  </div>
                );
              })}
              {looseNotes.map((note) => {
                const title = deriveNoteTitle(note.content, t("untitledNote"));
                const days = note.deletedAt
                  ? trashDaysLeft(note.deletedAt)
                  : NOTE_LIMITS.TRASH_RETENTION_DAYS;
                return (
                  <div
                    key={note.id}
                    className="mx-1 flex items-center gap-1 rounded-lg px-2 py-1 text-ink-soft"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] leading-5">{title}</p>
                      <p className="text-[10px] text-muted">
                        {days === 0
                          ? t("trashDeletesToday")
                          : t("trashDays", {
                              count: days,
                              unit: days === 1 ? t("day") : t("days"),
                            })}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void restoreNote(note.id)}
                      aria-label={t("restoreNote", { title })}
                      title={t("restore")}
                      className="focus-ring flex size-6 items-center justify-center rounded-md text-muted hover:bg-hover hover:text-ink"
                    >
                      <RotateCcw className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setForeverId(note.id)}
                      aria-label={t("deleteForeverNote", { title })}
                      title={t("deleteForever")}
                      className="focus-ring flex size-6 items-center justify-center rounded-md text-danger hover:bg-danger-soft"
                    >
                      <Trash2 className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
              <button
                type="button"
                onClick={() => setConfirmEmpty(true)}
                className="focus-ring mx-1 mt-1 flex h-8 w-[calc(100%-0.5rem)] items-center justify-center rounded-lg text-[12px] font-medium text-danger hover:bg-danger-soft"
              >
                {t("emptyTrash")}
              </button>
            </>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmEmpty}
        title={t("emptyTrashTitle")}
        description={t("emptyTrashBody")}
        confirmLabel={t("emptyTrash")}
        tone="danger"
        onClose={() => setConfirmEmpty(false)}
        onConfirm={() => {
          setConfirmEmpty(false);
          void emptyTrash();
        }}
      />
      <ConfirmDialog
        open={foreverId !== null}
        title={t("deleteForeverTitle")}
        description={t("deleteForeverBody")}
        confirmLabel={t("deleteForever")}
        tone="danger"
        onClose={() => setForeverId(null)}
        onConfirm={() => {
          const id = foreverId;
          setForeverId(null);
          if (id) void deleteNoteForever(id);
        }}
      />
      <ConfirmDialog
        open={foreverFolderId !== null}
        title={t("deleteForeverFolderTitle")}
        description={t("deleteForeverFolderBody")}
        confirmLabel={t("deleteForever")}
        tone="danger"
        onClose={() => setForeverFolderId(null)}
        onConfirm={() => {
          const id = foreverFolderId;
          setForeverFolderId(null);
          if (id) void deleteFolderForever(id);
        }}
      />
    </div>
  );
}

function SettingsMenu() {
  const { t, locale } = useI18n();
  const theme = useNotesStore((state) => state.theme);
  const toggleTheme = useNotesStore((state) => state.toggleTheme);
  const rememberLastNote = useNotesStore((state) => state.rememberLastNote);
  const setRememberLastNote = useNotesStore((state) => state.setRememberLastNote);
  const dictationLanguage = useNotesStore((state) => state.dictationLanguage);
  const setDictationLanguage = useNotesStore((state) => state.setDictationLanguage);
  const user = useNotesStore((state) => state.user);
  const isAdmin = useNotesStore((state) => state.isAdmin);
  const authBusy = useNotesStore((state) => state.authBusy);
  const signOut = useNotesStore((state) => state.signOut);
  const folders = useNotesStore((state) => state.folders);
  const notes = useNotesStore((state) => state.notes);
  const changeVaultPassphrase = useNotesStore(
    (state) => state.changeVaultPassphrase,
  );
  const { canInstall, install } = useInstallPrompt();
  const [open, setOpen] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [dictationOpen, setDictationOpen] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const [currentPassphrase, setCurrentPassphrase] = useState("");
  const [nextPassphrase, setNextPassphrase] = useState("");
  const [confirmPassphrase, setConfirmPassphrase] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const signOutBackRef = useRef<HTMLButtonElement>(null);

  function closeMenu() {
    setOpen(false);
    setConfirmSignOut(false);
    setDictationOpen(false);
    setVaultOpen(false);
    setCurrentPassphrase("");
    setNextPassphrase("");
    setConfirmPassphrase("");
  }

  function dictationLanguageLabel(preference: DictationLanguagePreference) {
    if (preference === "es") return t("languageSpanish");
    if (preference === "en") return t("languageEnglish");
    return t("dictationLanguageBrowser");
  }

  useEffect(() => {
    if (!open) return;
    function handlePointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) closeMenu();
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (confirmSignOut) {
        setConfirmSignOut(false);
        return;
      }
      if (dictationOpen) {
        setDictationOpen(false);
        return;
      }
      closeMenu();
    }
    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open, confirmSignOut, dictationOpen]);

  useEffect(() => {
    if (confirmSignOut) signOutBackRef.current?.focus();
  }, [confirmSignOut]);

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => {
          if (open) closeMenu();
          else setOpen(true);
        }}
        aria-label={t("settings")}
        aria-expanded={open}
        title={t("settings")}
        className="focus-ring flex size-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-ink"
      >
        <Settings className="size-4" strokeWidth={1.9} aria-hidden="true" />
      </button>

      {open && (
        <div className="absolute bottom-[calc(100%+8px)] right-0 z-20 max-h-[min(70dvh,32rem)] w-64 overflow-y-auto rounded-xl border border-line bg-surface p-1.5 shadow-xl">
          {confirmSignOut && user ? (
            <div
              className="animate-pop-in px-1 py-0.5"
              role="group"
              aria-labelledby="sign-out-confirm-title"
            >
              <div className="flex items-start justify-between gap-2 px-1.5 pt-1">
                <div className="min-w-0">
                  <p
                    id="sign-out-confirm-title"
                    className="text-xs font-semibold text-ink"
                  >
                    {t("signOutConfirmTitle")}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted">
                    {t("signOutConfirmBody")}
                  </p>
                </div>
                <button
                  ref={signOutBackRef}
                  type="button"
                  onClick={() => setConfirmSignOut(false)}
                  aria-label={t("signOutBackToSettings")}
                  title={t("signOutBackToSettings")}
                  className="focus-ring flex size-6 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-hover hover:text-ink"
                >
                  <X className="size-3.5" strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
              <div className="mt-2.5 flex flex-col gap-1">
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => {
                    closeMenu();
                    void signOut();
                  }}
                  className="focus-ring flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-danger-soft text-xs font-medium text-danger transition-colors hover:opacity-90 disabled:pointer-events-none disabled:opacity-50"
                >
                  {authBusy ? (
                    <LoaderCircle
                      className="size-3.5 animate-spin"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  ) : (
                    <LogOut className="size-3.5" strokeWidth={2} aria-hidden="true" />
                  )}
                  {t("signOut")}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmSignOut(false)}
                  className="focus-ring flex h-8 w-full items-center justify-center rounded-lg text-xs font-medium text-ink-soft transition-colors hover:bg-hover hover:text-ink"
                >
                  {t("signOutBack")}
                </button>
              </div>
            </div>
          ) : dictationOpen ? (
            <div className="animate-fade-in" role="group" aria-label={t("chooseDictationLanguage")}>
              <div className="flex items-center gap-1 px-0.5 pb-1">
                <button
                  type="button"
                  onClick={() => setDictationOpen(false)}
                  aria-label={t("signOutBackToSettings")}
                  title={t("signOutBackToSettings")}
                  className="focus-ring flex size-7 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-hover hover:text-ink"
                >
                  <ChevronLeft className="size-3.5" strokeWidth={2} aria-hidden="true" />
                </button>
                <p className="min-w-0 truncate text-xs font-semibold text-ink">
                  {t("dictationLanguageMenu")}
                </p>
              </div>
              {(
                [
                  ["browser", "dictationLanguageBrowser"],
                  ["en", "languageEnglish"],
                  ["es", "languageSpanish"],
                ] as const
              ).map(([value, labelKey]) => {
                const selected = dictationLanguage === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      setDictationLanguage(value);
                      setDictationOpen(false);
                    }}
                    className={cn(
                      "focus-ring flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors",
                      selected
                        ? "bg-accent-soft text-ink"
                        : "text-ink-soft hover:bg-hover hover:text-ink",
                    )}
                  >
                    <span>{t(labelKey)}</span>
                    {selected ? (
                      <span
                        aria-hidden="true"
                        className="size-1.5 rounded-full bg-accent"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="animate-fade-in">
              <button
                type="button"
                role="switch"
                aria-checked={theme === "dark"}
                aria-label={t("darkTheme")}
                title={theme === "dark" ? t("switchToLight") : t("switchToDark")}
                onClick={toggleTheme}
                className="focus-ring flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left"
              >
                <span className="flex items-center gap-2 text-xs text-ink-soft">
                  {theme === "dark" ? (
                    <Moon className="size-3.5 text-accent" strokeWidth={1.9} aria-hidden="true" />
                  ) : (
                    <Sun className="size-3.5 text-accent" strokeWidth={1.9} aria-hidden="true" />
                  )}
                  <span>{t("darkTheme")}</span>
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "relative h-6 w-11 shrink-0 rounded-full transition-colors",
                    theme === "dark" ? "bg-accent-solid" : "bg-active",
                  )}
                >
                  <span
                    className={cn(
                      "absolute left-0 top-0.5 size-5 rounded-full bg-white shadow-sm transition-transform",
                      theme === "dark" ? "translate-x-[22px]" : "translate-x-0.5",
                    )}
                  />
                </span>
              </button>
              <div className="flex items-center justify-between gap-3 rounded-lg px-2.5 py-2">
                <span className="flex min-w-0 items-center gap-1 text-xs leading-snug text-ink-soft">
                  <span className="min-w-0">{t("rememberLastNote")}</span>
                  <InfoHint label={t("rememberLastNoteHint")}>
                    <span className="block">{t("rememberLastNoteHintOn")}</span>
                    <span className="mt-1 block">{t("rememberLastNoteHintOff")}</span>
                  </InfoHint>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={rememberLastNote}
                  aria-label={t("rememberLastNote")}
                  title={t("rememberLastNote")}
                  onClick={() => setRememberLastNote(!rememberLastNote)}
                  className={cn(
                    "focus-ring relative h-6 w-11 shrink-0 rounded-full transition-colors",
                    rememberLastNote ? "bg-accent-solid" : "bg-active",
                  )}
                >
                  <span
                    className={cn(
                      "absolute left-0 top-0.5 size-5 rounded-full bg-white shadow-sm transition-transform",
                      rememberLastNote ? "translate-x-[22px]" : "translate-x-0.5",
                    )}
                  />
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  closeMenu();
                  setLanguageOpen(true);
                }}
                className="focus-ring flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs text-ink-soft transition-colors hover:bg-hover hover:text-ink"
              >
                <span>{t("language")}</span>
                <span className="text-[11px] text-muted">
                  {locale === "es" ? t("languageSpanish") : t("languageEnglish")}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setDictationOpen(true)}
                className="focus-ring flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs text-ink-soft transition-colors hover:bg-hover hover:text-ink"
              >
                <span>{t("dictation")}</span>
                <span className="max-w-[7.5rem] truncate text-[11px] text-muted">
                  {dictationLanguageLabel(dictationLanguage)}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadTextFile(
                    exportFileName("markdown", "library"),
                    exportLibrary(folders, notes, {
                      format: "markdown",
                      untitled: t("untitledNote"),
                    }),
                  );
                  toast.success(t("toastExported"));
                }}
                className="focus-ring flex w-full items-center rounded-lg px-2.5 py-2 text-left text-xs text-ink-soft transition-colors hover:bg-hover hover:text-ink"
              >
                {t("exportLibraryMarkdown")}
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadTextFile(
                    exportFileName("text", "library"),
                    exportLibrary(folders, notes, {
                      format: "text",
                      untitled: t("untitledNote"),
                    }),
                  );
                  toast.success(t("toastExported"));
                }}
                className="focus-ring flex w-full items-center rounded-lg px-2.5 py-2 text-left text-xs text-ink-soft transition-colors hover:bg-hover hover:text-ink"
              >
                {t("exportLibraryText")}
              </button>
              {canInstall ? (
                <button
                  type="button"
                  onClick={() => void install()}
                  className="focus-ring flex w-full items-center rounded-lg px-2.5 py-2 text-left text-xs text-ink-soft transition-colors hover:bg-hover hover:text-ink"
                >
                  {t("installApp")}
                </button>
              ) : null}
              {user ? (
                <button
                  type="button"
                  onClick={() => setVaultOpen((open) => !open)}
                  className="focus-ring flex w-full items-center rounded-lg px-2.5 py-2 text-left text-xs text-ink-soft transition-colors hover:bg-hover hover:text-ink"
                >
                  {t("vaultChangeTitle")}
                </button>
              ) : null}
              {vaultOpen && user ? (
                <form
                  className="space-y-2 px-2.5 pb-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void changeVaultPassphrase(
                      currentPassphrase,
                      nextPassphrase,
                      confirmPassphrase,
                    ).then((ok) => {
                      if (!ok) return;
                      setCurrentPassphrase("");
                      setNextPassphrase("");
                      setConfirmPassphrase("");
                      setVaultOpen(false);
                    });
                  }}
                >
                  <input
                    {...VAULT_SECRET_FIELD}
                    value={currentPassphrase}
                    onChange={(event) => setCurrentPassphrase(event.target.value)}
                    placeholder={t("vaultCurrentPassphrase")}
                    aria-label={t("vaultCurrentPassphrase")}
                    className={cn(
                      "focus-ring h-8 w-full rounded-lg border border-line bg-canvas px-2 text-xs",
                      VAULT_SECRET_FIELD_CLASS,
                    )}
                  />
                  <input
                    {...VAULT_SECRET_FIELD}
                    value={nextPassphrase}
                    onChange={(event) => setNextPassphrase(event.target.value)}
                    placeholder={t("vaultNewPassphrase")}
                    aria-label={t("vaultNewPassphrase")}
                    className={cn(
                      "focus-ring h-8 w-full rounded-lg border border-line bg-canvas px-2 text-xs",
                      VAULT_SECRET_FIELD_CLASS,
                    )}
                  />
                  <input
                    {...VAULT_SECRET_FIELD}
                    value={confirmPassphrase}
                    onChange={(event) => setConfirmPassphrase(event.target.value)}
                    placeholder={t("vaultPassphraseConfirm")}
                    aria-label={t("vaultPassphraseConfirm")}
                    className={cn(
                      "focus-ring h-8 w-full rounded-lg border border-line bg-canvas px-2 text-xs",
                      VAULT_SECRET_FIELD_CLASS,
                    )}
                  />
                  <button
                    type="submit"
                    className="focus-ring w-full rounded-lg bg-accent-solid px-2 py-1.5 text-xs font-medium text-on-accent"
                  >
                    {t("vaultChangeTitle")}
                  </button>
                </form>
              ) : null}
              <Link
                href="/faq"
                onClick={() => closeMenu()}
                className="focus-ring flex w-full items-center rounded-lg px-2.5 py-2 text-left text-xs text-ink-soft transition-colors hover:bg-hover hover:text-ink"
              >
                {t("faqTitle")}
              </Link>
              <Link
                href="/policies"
                onClick={() => closeMenu()}
                className="focus-ring flex w-full items-center rounded-lg px-2.5 py-2 text-left text-xs text-ink-soft transition-colors hover:bg-hover hover:text-ink"
              >
                {t("privacyPolicies")}
              </Link>
              {isAdmin ? (
                <>
                  <Link
                    href="/admin/suggestions"
                    onClick={() => closeMenu()}
                    className="focus-ring flex w-full items-center rounded-lg px-2.5 py-2 text-left text-xs text-ink-soft transition-colors hover:bg-hover hover:text-ink"
                  >
                    {t("adminSuggestions")}
                  </Link>
                  <Link
                    href="/admin/users"
                    onClick={() => closeMenu()}
                    className="focus-ring flex w-full items-center rounded-lg px-2.5 py-2 text-left text-xs text-ink-soft transition-colors hover:bg-hover hover:text-ink"
                  >
                    {t("adminUsers")}
                  </Link>
                </>
              ) : null}
              {user ? (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => setConfirmSignOut(true)}
                  className="focus-ring flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-danger transition-colors hover:bg-danger-soft disabled:pointer-events-none disabled:opacity-50"
                >
                  <LogOut className="size-3.5" strokeWidth={2} aria-hidden="true" />
                  {t("signOut")}
                </button>
              ) : null}
            </div>
          )}
        </div>
      )}

      <LanguageDialog
        open={languageOpen}
        onClose={() => setLanguageOpen(false)}
      />
    </div>
  );
}

function GuestQuotaMeter({
  label,
  used,
  max,
}: {
  label: string;
  used: number;
  max: number;
}) {
  const ratio = max <= 0 ? 0 : Math.min(1, used / max);
  const full = used >= max;

  return (
    <div
      className={cn(
        "rounded-lg px-2 py-1.5",
        full ? "bg-accent-soft" : "bg-raised",
      )}
    >
      <div className="flex items-center justify-between gap-1 text-[11px]">
        <span className={full ? "font-medium text-accent" : "text-ink-soft"}>
          {label}
        </span>
        <span
          className={cn(
            "font-semibold tabular-nums",
            full ? "text-accent" : "text-ink",
          )}
        >
          {used}/{max}
        </span>
      </div>
      <div
        className="mt-1 h-1.5 overflow-hidden rounded-full bg-line"
        aria-hidden="true"
      >
        <div
          className={cn(
            "h-full rounded-full bg-accent-solid transition-[width] duration-300 ease-out",
            full && "animate-soft-pulse",
          )}
          style={{ width: `${ratio * 100}%` }}
        />
      </div>
    </div>
  );
}

function AccountQuotaMeters() {
  const { t } = useI18n();
  const folders = useNotesStore((state) => state.folders);
  const notes = useNotesStore((state) => state.notes);
  const trashedNotes = useNotesStore((state) => state.trashedNotes);

  return (
    <div className="mt-2.5 grid grid-cols-2 gap-1.5">
      <GuestQuotaMeter
        label={t("folders")}
        used={folders.length}
        max={NOTE_LIMITS.ACCOUNT_MAX_FOLDERS}
      />
      <GuestQuotaMeter
        label={t("notes")}
        used={notes.length}
        max={NOTE_LIMITS.ACCOUNT_MAX_NOTES}
      />
      <div className="col-span-2">
        <GuestQuotaMeter
          label={t("trash")}
          used={trashedNotes.length}
          max={NOTE_LIMITS.ACCOUNT_MAX_TRASH}
        />
      </div>
    </div>
  );
}

function AccountPanel() {
  const { t } = useI18n();
  const user = useNotesStore((state) => state.user);
  const folders = useNotesStore((state) => state.folders);
  const notes = useNotesStore((state) => state.notes);
  const trashedNotes = useNotesStore((state) => state.trashedNotes);
  const openAuthModal = useNotesStore((state) => state.openAuthModal);
  const syncStatus = useNotesStore((state) => state.syncStatus);

  if (user) {
    const name = user.displayName?.trim() || "";
    const email = user.email?.trim() || "";
    const primary = name || email || t("yourAccount");
    const syncLabel =
      syncStatus === "offline" ? t("offlineSaved") : t("syncedCloud");
    const secondary = name && email ? email : syncLabel;

    return (
      <div className="rounded-xl border border-line bg-surface/70 p-3">
        <div className="flex items-center gap-2.5">
          <div
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[11px] font-semibold text-accent"
            aria-hidden="true"
          >
            {accountAvatarInitial(primary) || (
              <User className="size-4" strokeWidth={1.9} aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p
              className="truncate text-xs font-medium text-ink"
              title={primary}
            >
              {primary}
            </p>
            <p
              className="truncate text-[11px] text-muted"
              title={secondary}
            >
              {secondary}
            </p>
            {name && email ? (
              <p className="truncate text-[11px] text-muted" title={syncLabel}>
                {syncLabel}
              </p>
            ) : null}
          </div>
          <SettingsMenu />
        </div>

        <AccountQuotaMeters />
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-line bg-surface/70 p-3">
      <div className="flex items-center gap-2.5">
        <div
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent"
          aria-hidden="true"
        >
          <User className="size-4" strokeWidth={1.9} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-medium text-ink">
            {t("guestMode")}
          </p>
          <p className="truncate text-[11px] text-muted">
            {t("guestLocalOnly")}
          </p>
        </div>
        <SettingsMenu />
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-1.5">
        <GuestQuotaMeter
          label={t("folders")}
          used={folders.length}
          max={NOTE_LIMITS.GUEST_MAX_FOLDERS}
        />
        <GuestQuotaMeter
          label={t("notes")}
          used={notes.length}
          max={NOTE_LIMITS.GUEST_MAX_NOTES}
        />
        <div className="col-span-2">
          <GuestQuotaMeter
            label={t("trash")}
            used={trashedNotes.length}
            max={NOTE_LIMITS.GUEST_MAX_TRASH}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={() => openAuthModal("signup")}
        className="focus-ring mt-2.5 flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-accent-solid text-xs font-medium text-on-accent transition-colors hover:bg-accent-solid-hover"
      >
        {t("createFreeAccount")}
      </button>
      <button
        type="button"
        onClick={() => openAuthModal("signin")}
        className="focus-ring mt-1.5 flex h-7 w-full items-center justify-center gap-1.5 rounded-lg text-[11px] font-medium text-muted transition-colors hover:bg-hover hover:text-ink"
      >
        <LogIn className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
        {t("alreadyHaveAccount")}
      </button>
    </div>
  );
}

export function Sidebar() {
  const { t } = useI18n();
  const sidebarOpen = useNotesStore((state) => state.sidebarOpen);
  const toggleSidebar = useNotesStore((state) => state.toggleSidebar);
  const folders = useNotesStore((state) => state.folders);
  const notes = useNotesStore((state) => state.notes);
  const createFolder = useNotesStore((state) => state.createFolder);
  const goHome = useNotesStore((state) => state.goHome);
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  const [dragging, setDragging] = useState(false);
  useDndMonitor({
    onDragStart: () => setDragging(true),
    onDragEnd: () => setDragging(false),
    onDragCancel: () => setDragging(false),
  });

  const { setNodeRef: setRootDropRef, isOver: isRootOver } = useDroppable({
    id: "root-drop",
    data: { kind: "root" },
  });

  const rootFolders = useMemo(
    () => getChildFolders(folders, null),
    [folders],
  );
  const rootNotes = useMemo(
    () => getNotesInFolder(notes, null).filter((note) => !isNotePinned(note)),
    [notes],
  );
  const pinnedNotes = useMemo(() => getPinnedNotes(notes), [notes]);
  const matchingNotes = useMemo(
    () => searchNotes(notes, query, t("untitledNote")),
    [notes, query, t],
  );
  const searching = query.trim().length > 0;

  useEffect(() => {
    function focusSearch() {
      searchRef.current?.focus();
      searchRef.current?.select();
    }
    window.addEventListener("syncnote:focus-search", focusSearch);
    return () => window.removeEventListener("syncnote:focus-search", focusSearch);
  }, []);

  const isEmpty = folders.length === 0 && notes.length === 0;

  return (
    <aside
      aria-label={t("sidebarPanel")}
      aria-hidden={!sidebarOpen}
      inert={!sidebarOpen}
      className={cn(
        "fixed inset-y-0 left-0 z-50 flex h-full shrink-0 flex-col overflow-hidden border-r border-line bg-sidebar transition-[transform,width] duration-200 ease-out md:static md:z-auto md:translate-x-0",
        sidebarOpen
          ? "w-[min(86vw,320px)] translate-x-0 md:w-[304px]"
          : "-translate-x-full md:w-0 md:border-r-0",
      )}
    >
      <div className="flex h-full w-[min(86vw,320px)] shrink-0 flex-col md:w-[304px]">
        <header className="flex h-14 shrink-0 items-center gap-2 px-3.5">
          <button
            type="button"
            onClick={goHome}
            aria-label={t("goHome")}
            title={t("goHome")}
            className="focus-ring flex min-w-0 flex-1 items-center gap-2.5 rounded-lg text-left"
          >
            <AppLogo className="size-8" />
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold tracking-tight text-ink">
                {t("appName")}
              </p>
              <p className="truncate text-[11px] leading-tight text-muted">
                {t("tagline")}
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={t("hideSidebar")}
            title={t("hideSidebar")}
            className="focus-ring flex size-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-ink"
          >
            <PanelLeftClose
              className="size-4.5"
              strokeWidth={1.8}
              aria-hidden="true"
            />
          </button>
        </header>

        <div className="shrink-0 px-3 pb-2 pt-1">
          <label className="relative mb-2 block">
            <span className="sr-only">{t("searchNotes")}</span>
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted"
              strokeWidth={1.9}
              aria-hidden="true"
            />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("searchNotes")}
              aria-label={t("searchNotes")}
              title={t("searchNotesShortcut")}
              className="focus-ring h-9 w-full rounded-xl border border-line bg-surface/70 pl-8 pr-3 text-[13px] text-ink placeholder:text-muted"
            />
          </label>
          <button
            type="button"
            onClick={() => void createFolder(null)}
            className="focus-ring flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-line bg-surface/70 text-[13px] font-medium text-ink-soft shadow-[0_1px_0_rgba(0,0,0,0.02)] transition-colors hover:bg-surface hover:text-ink"
          >
            <FolderPlus className="size-4" strokeWidth={1.9} aria-hidden="true" />
            {t("newFolder")}
          </button>
        </div>

        <nav
          aria-label={t("foldersAndNotes")}
          className="thin-scrollbar min-h-0 flex-1 overflow-y-auto px-2 pb-4"
        >
          {searching ? (
            matchingNotes.length > 0 ? (
              matchingNotes.map((note) => (
                <NoteRow
                  key={note.id}
                  note={note}
                  indent={8}
                  instance="search"
                />
              ))
            ) : (
              <p className="px-3 py-4 text-center text-xs text-muted">
                {t("searchNoResults")}
              </p>
            )
          ) : (
            <>
          {pinnedNotes.length > 0 && (
            <div className="mb-2">
              <div className="mx-1 mb-1 flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
                <span className="min-w-0 truncate">{t("pinnedNotes")}</span>
                <span className="ml-auto shrink-0 text-[10px] font-medium tabular-nums tracking-normal">
                  {pinnedNotes.length}
                </span>
              </div>
              {pinnedNotes.map((note) => (
                <NoteRow
                  key={`pinned-${note.id}`}
                  note={note}
                  indent={8}
                  instance="pinned"
                />
              ))}
            </div>
          )}
          <div
            ref={setRootDropRef}
            className={cn(
              "mx-1 mb-1 flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] transition-colors",
              isRootOver
                ? "bg-accent-soft text-accent ring-1 ring-inset ring-accent/40"
                : "text-muted",
            )}
          >
            <FileText className="size-3" strokeWidth={2} aria-hidden="true" />
            <span className="min-w-0 truncate">{t("unfiled")}</span>
            {dragging ? (
              <span className="ml-auto shrink-0 text-[10px] font-medium normal-case tracking-normal text-accent">
                {t("dropHere")}
              </span>
            ) : (
              rootNotes.length > 0 && (
                <span className="ml-auto shrink-0 text-[10px] font-medium tabular-nums tracking-normal">
                  {rootNotes.length}
                </span>
              )
            )}
          </div>

          {rootNotes.map((note) => (
            <NoteRow key={note.id} note={note} indent={28} />
          ))}

          {rootFolders.map((folder) => (
            <FolderNode
              key={folder.id}
              folder={folder}
              folders={folders}
              notes={notes}
            />
          ))}

          {rootFolders.length > 0 && (
            <FolderInsertSlot
              parentId={null}
              beforeFolderId={null}
              indent={8}
              atEnd
            />
          )}

          <TrashSection />

          {isEmpty && !dragging && (
            <div className="mx-1 mt-5 rounded-2xl border border-dashed border-line px-4 py-6 text-center">
              <div className="mx-auto flex size-10 items-center justify-center rounded-xl bg-hover text-muted">
                <StickyNote
                  className="size-5"
                  strokeWidth={1.7}
                  aria-hidden="true"
                />
              </div>
              <p className="mt-3 text-[13px] font-medium text-ink-soft">
                {t("emptySpaceTitle")}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {t("emptySpaceBody")}
              </p>
            </div>
          )}
            </>
          )}
        </nav>

        <footer className="shrink-0 border-t border-line p-3">
          <AccountPanel />
        </footer>
      </div>
    </aside>
  );
}
