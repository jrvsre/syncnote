"use client";

import {
  Check,
  Copy,
  Feather,
  FolderOpen,
  PanelLeftOpen,
  Plus,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type {
  ClipboardEvent,
  ChangeEvent,
  ReactNode,
} from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { modalButtonClasses } from "@/components/ui/Modal";
import {
  countWords,
  getFolderPath,
  NOTE_LIMITS,
} from "@/domain/notes";
import type { Folder } from "@/domain/notes";
import { useNotesStore } from "@/store/notes-store";

/* -------------------------------------------------------------------------- */
/*                                  Top bar                                   */
/* -------------------------------------------------------------------------- */

function SidebarOpenButton() {
  const toggleSidebar = useNotesStore((state) => state.toggleSidebar);

  return (
    <button
      type="button"
      onClick={toggleSidebar}
      aria-label="Abrir panel lateral"
      title="Abrir panel lateral"
      className="focus-ring flex size-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-ink"
    >
      <PanelLeftOpen className="size-4.5" strokeWidth={1.8} aria-hidden="true" />
    </button>
  );
}

function EditorTopBar({ children }: { children: ReactNode }) {
  const sidebarOpen = useNotesStore((state) => state.sidebarOpen);

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-3 md:px-5">
      {!sidebarOpen && <SidebarOpenButton />}
      {children}
    </header>
  );
}

function FolderBreadcrumb({ folderId }: { folderId: string | null }) {
  const folders = useNotesStore((state) => state.folders);
  const path = useMemo(
    () => getFolderPath(folderId, folders).map((folder) => folder.name),
    [folderId, folders],
  );
  const label = path.length > 0 ? path.join(" / ") : "Sin carpeta";

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2 text-[12.5px] text-muted">
      <FolderOpen className="size-3.5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
      <span className="truncate" title={label}>
        {label}
      </span>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                Note editor                                 */
/* -------------------------------------------------------------------------- */

interface NoteEditorProps {
  mode: "draft" | "note";
  noteId?: string;
  content: string;
  folderId: string | null;
}

function NoteEditor({ mode, noteId, content, folderId }: NoteEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const updateDraftContent = useNotesStore((state) => state.updateDraftContent);
  const updateNoteContent = useNotesStore((state) => state.updateNoteContent);
  const deleteNote = useNotesStore((state) => state.deleteNote);
  const archiveEmptyDraft = useNotesStore((state) => state.archiveEmptyDraft);
  const isGuest = useNotesStore((state) => state.authStatus !== "authenticated");

  // Each note/draft mounts its own editor instance (keyed by the parent), so
  // focusing once on mount puts the caret at the end of the active note.
  useEffect(() => {
    const element = textareaRef.current;
    if (!element) return;

    const isDesktop =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(min-width: 768px)").matches;

    if (mode === "draft" || isDesktop) {
      element.focus({ preventScroll: true });
      const end = element.value.length;
      element.setSelectionRange(end, end);
    }
  }, [mode]);

  const words = useMemo(() => countWords(content), [content]);

  function commitValue(next: string) {
    if (mode === "draft") {
      updateDraftContent(next);
    } else if (noteId) {
      updateNoteContent(noteId, next);
    }
  }

  function handleChange(event: ChangeEvent<HTMLTextAreaElement>) {
    commitValue(event.target.value);
  }

  /**
   * Plain-text-only paste: cancels the browser default, reads exclusively
   * `text/plain` from the clipboard and injects it at the caret. No HTML,
   * fonts, colours, links or bold marks can enter the note.
   */
  function handlePaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    event.preventDefault();
    const raw = event.clipboardData.getData("text/plain");
    const plainText = raw.replace(/\r\n?/g, "\n").replace(/\u0000/g, "");
    if (!plainText) return;

    const element = event.currentTarget;
    const start = element.selectionStart ?? element.value.length;
    const end = element.selectionEnd ?? element.value.length;
    const next = element.value.slice(0, start) + plainText + element.value.slice(end);

    commitValue(next);

    const caret = start + plainText.length;
    requestAnimationFrame(() => {
      const current = textareaRef.current;
      if (!current) return;
      current.focus({ preventScroll: true });
      current.setSelectionRange(caret, caret);
    });
  }

  /**
   * Copy/cut only expose `text/plain`. Even in dark mode, the clipboard never
   * carries HTML, font colours or background styles into external editors.
   */
  function handleCopy(event: ClipboardEvent<HTMLTextAreaElement>) {
    const element = event.currentTarget;
    const start = element.selectionStart ?? 0;
    const end = element.selectionEnd ?? 0;
    if (start === end) return;

    event.preventDefault();
    event.clipboardData.setData("text/plain", element.value.slice(start, end));
  }

  function handleCut(event: ClipboardEvent<HTMLTextAreaElement>) {
    const element = event.currentTarget;
    const start = element.selectionStart ?? 0;
    const end = element.selectionEnd ?? 0;
    if (start === end) return;

    event.preventDefault();
    event.clipboardData.setData("text/plain", element.value.slice(start, end));

    const next = element.value.slice(0, start) + element.value.slice(end);
    commitValue(next);

    requestAnimationFrame(() => {
      const current = textareaRef.current;
      if (!current) return;
      current.focus({ preventScroll: true });
      current.setSelectionRange(start, start);
    });
  }

  async function handleCopyAll() {
    if (!content) {
      toast.info("No hay texto para copiar.");
      return;
    }
    try {
      await navigator.clipboard.writeText(content);
      toast.success("Texto copiado en texto plano");
    } catch {
      toast.error("No se pudo copiar al portapapeles.");
    }
  }

  function handleDelete() {
    if (mode === "draft") {
      archiveEmptyDraft();
      return;
    }
    setConfirmDelete(true);
  }

  return (
    <>
      <EditorTopBar>
        <FolderBreadcrumb folderId={folderId} />

        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
          <span
            className="mr-1 hidden items-center gap-1.5 text-[11.5px] text-muted sm:flex"
            aria-live="polite"
          >
            {mode === "draft" ? (
              <>
                <span
                  aria-hidden="true"
                  className="animate-soft-pulse size-1.5 rounded-full bg-accent"
                />
                Borrador en memoria
              </>
            ) : (
              <>
                <Check className="size-3.5 text-accent" strokeWidth={2.2} aria-hidden="true" />
                Guardado
              </>
            )}
          </span>

          <button
            type="button"
            onClick={() => void handleCopyAll()}
            aria-label="Copiar nota en texto plano"
            title="Copiar nota en texto plano"
            className="focus-ring flex h-8 items-center gap-1.5 rounded-lg px-2 text-[12px] font-medium text-muted transition-colors hover:bg-hover hover:text-ink"
          >
            <Copy className="size-4" strokeWidth={1.8} aria-hidden="true" />
            <span className="hidden md:inline">Copiar</span>
          </button>

          <button
            type="button"
            onClick={handleDelete}
            aria-label={mode === "draft" ? "Descartar borrador" : "Eliminar nota"}
            title={mode === "draft" ? "Descartar borrador" : "Eliminar nota"}
            className="focus-ring flex size-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-danger-soft hover:text-danger"
          >
            <Trash2 className="size-4" strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>
      </EditorTopBar>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col px-5 pt-6 sm:px-10 sm:pt-10">
          <textarea
            ref={textareaRef}
            value={content}
            onChange={handleChange}
            onPaste={handlePaste}
            onCopy={handleCopy}
            onCut={handleCut}
            placeholder={
              "Escribe aquí…\n\nLa primera línea se usa como título de la nota."
            }
            aria-label="Contenido de la nota"
            spellCheck
            autoCapitalize="sentences"
            className="note-editor min-h-0 w-full flex-1 resize-none overflow-y-auto bg-transparent pb-16 text-[16.5px] leading-[1.85] text-ink outline-none placeholder:text-muted/60 sm:text-[17px]"
          />
        </div>

        <footer className="shrink-0 px-5 py-3 text-[11px] text-muted sm:px-10">
          <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 pr-20 sm:pr-24">
            <span className="tabular-nums">
              {words} {words === 1 ? "palabra" : "palabras"}
            </span>
            <span className="hidden sm:inline">
              Pegado siempre en texto plano
            </span>
          </div>
        </footer>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="¿Eliminar esta nota?"
        description={
          isGuest
            ? "El contenido se borrará de este navegador. Esta acción no se puede deshacer."
            : "El contenido se borrará de tu cuenta. Esta acción no se puede deshacer."
        }
        confirmLabel="Eliminar nota"
        tone="danger"
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          if (noteId) void deleteNote(noteId);
        }}
      />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*                              Folder overview                               */
/* -------------------------------------------------------------------------- */

function FolderOverview({ folder }: { folder: Folder }) {
  const notes = useNotesStore((state) => state.notes);
  const startNewNote = useNotesStore((state) => state.startNewNote);

  const count = useMemo(
    () => notes.filter((note) => note.folderId === folder.id).length,
    [notes, folder.id],
  );
  const isFull = count >= NOTE_LIMITS.MAX_NOTES_PER_FOLDER;

  return (
    <>
      <EditorTopBar>
        <FolderBreadcrumb folderId={folder.id} />
      </EditorTopBar>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-10 text-center">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <FolderOpen className="size-7" strokeWidth={1.7} aria-hidden="true" />
        </div>
        <h2 className="mt-4 max-w-[420px] break-words text-lg font-semibold tracking-tight text-ink">
          {folder.name}
        </h2>
        <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted">
          {count} de {NOTE_LIMITS.MAX_NOTES_PER_FOLDER}{" "}
          {count === 1 ? "nota" : "notas"} en esta carpeta. Arrastra una nota
          hasta aquí para moverla.
        </p>

        <button
          type="button"
          onClick={startNewNote}
          disabled={isFull}
          className={modalButtonClasses("primary", "mt-5")}
        >
          <Plus className="size-4" strokeWidth={2.2} aria-hidden="true" />
          Nueva nota en esta carpeta
        </button>
        {isFull && (
          <p className="mt-2 text-xs text-muted">
            Esta carpeta alcanzó el límite de {NOTE_LIMITS.MAX_NOTES_PER_FOLDER}{" "}
            notas.
          </p>
        )}
      </div>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*                                Empty state                                 */
/* -------------------------------------------------------------------------- */

function EmptyState() {
  const startNewNote = useNotesStore((state) => state.startNewNote);
  const hasNotes = useNotesStore((state) => state.notes.length > 0);
  const isGuest = useNotesStore((state) => state.authStatus !== "authenticated");

  return (
    <>
      <EditorTopBar>
        <div className="flex min-w-0 flex-1 items-center gap-2 text-[12.5px] text-muted">
          <Feather className="size-3.5 text-accent" strokeWidth={1.9} aria-hidden="true" />
          <span>Inicio</span>
        </div>
      </EditorTopBar>

      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-12 text-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60 [background-image:radial-gradient(var(--line)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black_0%,transparent_68%)]"
        />
        <div className="relative flex size-16 items-center justify-center rounded-2xl border border-line bg-surface text-accent shadow-sm">
          <Feather className="size-8" strokeWidth={1.6} aria-hidden="true" />
        </div>
        <h1 className="relative mt-5 text-balance text-2xl font-semibold tracking-tight text-ink sm:text-[28px]">
          Tus ideas, sin ruido.
        </h1>
        <p className="relative mt-2 max-w-sm text-pretty text-sm leading-relaxed text-muted">
          Escribe sin distracciones. Cada nota se guarda automáticamente{" "}
          {isGuest ? "en este navegador" : "en tu cuenta"} mientras escribes.
        </p>

        <button
          type="button"
          onClick={startNewNote}
          className={modalButtonClasses("primary", "relative mt-6 h-11 px-5")}
        >
          <Plus className="size-4.5" strokeWidth={2.2} aria-hidden="true" />
          {hasNotes ? "Nueva nota" : "Crear primera nota"}
        </button>

        <p className="relative mt-4 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11.5px] text-muted">
          <span>También puedes usar el botón</span>
          <span className="inline-flex size-5 items-center justify-center rounded-full bg-accent-soft text-accent">
            <Plus className="size-3" strokeWidth={2.4} aria-hidden="true" />
          </span>
          <span>o pulsar</span>
          <kbd className="rounded border border-line bg-surface px-1.5 py-0.5 font-sans text-[10.5px] font-medium text-ink-soft">
            Ctrl
          </kbd>
          <span>+</span>
          <kbd className="rounded border border-line bg-surface px-1.5 py-0.5 font-sans text-[10.5px] font-medium text-ink-soft">
            N
          </kbd>
        </p>
      </div>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   Editor                                   */
/* -------------------------------------------------------------------------- */

export function Editor() {
  const draft = useNotesStore((state) => state.draft);
  const selectedNote = useNotesStore((state) => {
    if (!state.selectedNoteId) return null;
    return state.notes.find((note) => note.id === state.selectedNoteId) ?? null;
  });
  const selectedFolder = useNotesStore((state) => {
    if (!state.selectedFolderId) return null;
    return (
      state.folders.find((folder) => folder.id === state.selectedFolderId) ??
      null
    );
  });

  if (draft) {
    return (
      <NoteEditor
        key="draft"
        mode="draft"
        content={draft.content}
        folderId={draft.folderId}
      />
    );
  }

  if (selectedNote) {
    return (
      <NoteEditor
        key={selectedNote.id}
        mode="note"
        noteId={selectedNote.id}
        content={selectedNote.content}
        folderId={selectedNote.folderId}
      />
    );
  }

  if (selectedFolder) {
    return <FolderOverview key={selectedFolder.id} folder={selectedFolder} />;
  }

  return <EmptyState />;
}
