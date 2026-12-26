"use client";

import { useDndMonitor, useDroppable } from "@dnd-kit/core";
import {
  Feather,
  FileText,
  FolderPlus,
  LoaderCircle,
  LogIn,
  LogOut,
  Moon,
  PanelLeftClose,
  RotateCcw,
  Sparkles,
  StickyNote,
  Sun,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  deriveNoteTitle,
  getChildFolders,
  getNotesInFolder,
  NOTE_LIMITS,
} from "@/domain/notes";
import { cn } from "@/lib/cn";
import { useNotesStore } from "@/store/notes-store";

import { FolderNode } from "./FolderNode";
import { NoteRow } from "./NoteRow";

function trashDaysLeft(deletedAt: string): number {
  const elapsed = Date.now() - Date.parse(deletedAt);
  if (!Number.isFinite(elapsed)) return NOTE_LIMITS.TRASH_RETENTION_DAYS;
  const remaining =
    NOTE_LIMITS.TRASH_RETENTION_DAYS - Math.floor(elapsed / 86_400_000);
  return Math.max(0, remaining);
}

function TrashSection() {
  const trash = useNotesStore((state) => state.trashedNotes);
  const restoreNote = useNotesStore((state) => state.restoreNote);
  const deleteNoteForever = useNotesStore((state) => state.deleteNoteForever);
  const emptyTrash = useNotesStore((state) => state.emptyTrash);
  const [open, setOpen] = useState(trash.length > 0);
  const [confirmEmpty, setConfirmEmpty] = useState(false);
  const [foreverId, setForeverId] = useState<string | null>(null);
  const previousCount = useRef(trash.length);

  useEffect(() => {
    if (trash.length > previousCount.current) setOpen(true);
    previousCount.current = trash.length;
  }, [trash.length]);

  return (
    <div className="mt-3 border-t border-line pt-2">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="focus-ring mx-1 flex w-[calc(100%-0.5rem)] items-center gap-1.5 rounded-lg px-2 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted transition-colors hover:bg-hover hover:text-ink"
      >
        <Trash2 className="size-3" strokeWidth={2} aria-hidden="true" />
        <span>Papelera</span>
        <span className="ml-auto text-[10px] font-medium tabular-nums tracking-normal">
          {trash.length}
        </span>
      </button>

      {open && (
        <div className="mt-1 space-y-0.5">
          {trash.length === 0 ? (
            <p className="px-3 py-1 text-[11px] italic text-muted/70">
              La papelera está vacía
            </p>
          ) : (
            <>
              {trash.map((note) => {
                const title = deriveNoteTitle(note.content);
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
                          ? "Se elimina hoy"
                          : `${days} ${days === 1 ? "día" : "días"}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void restoreNote(note.id)}
                      aria-label={`Restaurar nota: ${title}`}
                      title="Restaurar"
                      className="focus-ring flex size-6 items-center justify-center rounded-md text-muted hover:bg-hover hover:text-ink"
                    >
                      <RotateCcw className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setForeverId(note.id)}
                      aria-label={`Eliminar definitivamente: ${title}`}
                      title="Eliminar definitivamente"
                      className="focus-ring flex size-6 items-center justify-center rounded-md text-muted hover:bg-danger-soft hover:text-danger"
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
                Vaciar papelera
              </button>
            </>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmEmpty}
        title="¿Vaciar la papelera?"
        description="Las notas de la papelera se eliminarán de forma indefinida. Esta acción no se puede deshacer."
        confirmLabel="Vaciar papelera"
        tone="danger"
        onClose={() => setConfirmEmpty(false)}
        onConfirm={() => {
          setConfirmEmpty(false);
          void emptyTrash();
        }}
      />
      <ConfirmDialog
        open={foreverId !== null}
        title="¿Eliminar esta nota para siempre?"
        description="La nota se eliminará de forma indefinida. Esta acción no se puede deshacer."
        confirmLabel="Eliminar definitivamente"
        tone="danger"
        onClose={() => setForeverId(null)}
        onConfirm={() => {
          const id = foreverId;
          setForeverId(null);
          if (id) void deleteNoteForever(id);
        }}
      />
    </div>
  );
}

function getInitials(label: string): string {
  const clean = label.trim();
  if (!clean) return "TÚ";
  const namePart = clean.includes("@") ? clean.split("@")[0] : clean;
  const parts = namePart.split(/[\s._-]+/).filter(Boolean);
  if (parts.length === 0) return "TÚ";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function AccountPanel() {
  const user = useNotesStore((state) => state.user);
  const folders = useNotesStore((state) => state.folders);
  const notes = useNotesStore((state) => state.notes);
  const authBusy = useNotesStore((state) => state.authBusy);
  const openAuthModal = useNotesStore((state) => state.openAuthModal);
  const signOut = useNotesStore((state) => state.signOut);

  if (user) {
    const name = user.displayName?.trim() || "";
    const email = user.email?.trim() || "";
    const primary = name || email || "Tu cuenta";
    const secondary = name && email ? email : "Sincronizado en la nube";

    return (
      <div className="rounded-xl border border-line bg-surface/70 p-3">
        <div className="flex items-center gap-2.5">
          <div
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[11px] font-semibold text-accent"
            aria-hidden="true"
          >
            {getInitials(primary)}
          </div>
          <div className="min-w-0">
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
          </div>
        </div>

        <button
          type="button"
          onClick={() => void signOut()}
          disabled={authBusy}
          className="focus-ring mt-2.5 flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-line bg-transparent text-xs font-medium text-ink-soft transition-colors hover:bg-hover hover:text-ink disabled:pointer-events-none disabled:opacity-50"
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
          Cerrar sesión
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-line bg-surface/70 p-3">
      <div className="flex items-center gap-2.5">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[11px] font-semibold text-accent">
          TÚ
        </div>
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-ink">
            Modo invitado
          </p>
          <p className="truncate text-[11px] text-muted">
            Solo en este navegador
          </p>
        </div>
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[11px]">
        <div className="flex items-center justify-between gap-1 rounded-lg bg-raised px-2 py-1 text-muted">
          <span>Carpetas</span>
          <span className="font-medium tabular-nums text-ink-soft">
            {folders.length}/{NOTE_LIMITS.GUEST_MAX_FOLDERS}
          </span>
        </div>
        <div className="flex items-center justify-between gap-1 rounded-lg bg-raised px-2 py-1 text-muted">
          <span>Notas</span>
          <span className="font-medium tabular-nums text-ink-soft">
            {notes.length}/{NOTE_LIMITS.GUEST_MAX_NOTES}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => openAuthModal("signup")}
        className="focus-ring mt-2.5 flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-accent-solid text-xs font-medium text-on-accent transition-colors hover:bg-accent-solid-hover"
      >
        <Sparkles className="size-3.5" strokeWidth={2} aria-hidden="true" />
        Crear cuenta gratis
      </button>
      <button
        type="button"
        onClick={() => openAuthModal("signin")}
        className="focus-ring mt-1.5 flex h-7 w-full items-center justify-center gap-1.5 rounded-lg text-[11px] font-medium text-muted transition-colors hover:bg-hover hover:text-ink"
      >
        <LogIn className="size-3.5" strokeWidth={1.9} aria-hidden="true" />
        Ya tengo cuenta
      </button>
    </div>
  );
}

export function Sidebar() {
  const sidebarOpen = useNotesStore((state) => state.sidebarOpen);
  const toggleSidebar = useNotesStore((state) => state.toggleSidebar);
  const folders = useNotesStore((state) => state.folders);
  const notes = useNotesStore((state) => state.notes);
  const theme = useNotesStore((state) => state.theme);
  const toggleTheme = useNotesStore((state) => state.toggleTheme);
  const createFolder = useNotesStore((state) => state.createFolder);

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
  const rootNotes = useMemo(() => getNotesInFolder(notes, null), [notes]);

  const isEmpty = folders.length === 0 && notes.length === 0;

  return (
    <aside
      aria-label="Panel de carpetas y notas"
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
        {/* Brand + collapse */}
        <header className="flex h-14 shrink-0 items-center gap-2 px-3.5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <Feather className="size-4.5" strokeWidth={1.9} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold tracking-tight text-ink">
                Notas
              </p>
              <p className="truncate text-[11px] leading-tight text-muted">
                Sin ruido, solo ideas
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="Ocultar panel lateral"
            title="Ocultar panel lateral"
            className="focus-ring flex size-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-ink"
          >
            <PanelLeftClose
              className="size-4.5"
              strokeWidth={1.8}
              aria-hidden="true"
            />
          </button>
        </header>

        {/* New folder */}
        <div className="shrink-0 px-3 pb-2 pt-1">
          <button
            type="button"
            onClick={() => void createFolder(null)}
            className="focus-ring flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-line bg-surface/70 text-[13px] font-medium text-ink-soft shadow-[0_1px_0_rgba(0,0,0,0.02)] transition-colors hover:bg-surface hover:text-ink"
          >
            <FolderPlus className="size-4" strokeWidth={1.9} aria-hidden="true" />
            Nueva carpeta
          </button>
        </div>

        {/* Tree */}
        <nav
          aria-label="Carpetas y notas"
          className="thin-scrollbar min-h-0 flex-1 overflow-y-auto px-2 pb-4"
        >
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
            <span>Sin carpeta</span>
            {dragging ? (
              <span className="ml-auto text-[10px] font-medium normal-case tracking-normal text-accent">
                Soltar aquí
              </span>
            ) : (
              rootNotes.length > 0 && (
                <span className="ml-auto text-[10px] font-medium tabular-nums tracking-normal">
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
                Tu espacio está vacío
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Crea una carpeta o pulsa el botón + para escribir tu primera
                nota.
              </p>
            </div>
          )}
        </nav>

        {/* Footer: theme + guest account */}
        <footer className="shrink-0 space-y-3 border-t border-line p-3">
          <div className="flex items-center justify-between gap-3 px-0.5">
            <div className="flex items-center gap-2 text-xs text-ink-soft">
              {theme === "dark" ? (
                <Moon className="size-3.5 text-accent" strokeWidth={1.9} aria-hidden="true" />
              ) : (
                <Sun className="size-3.5 text-accent" strokeWidth={1.9} aria-hidden="true" />
              )}
              <span>{theme === "dark" ? "Tema oscuro" : "Tema claro"}</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={theme === "dark"}
              aria-label="Tema oscuro"
              title={theme === "dark" ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
              onClick={toggleTheme}
              className={cn(
                "focus-ring relative h-6 w-11 shrink-0 rounded-full transition-colors",
                theme === "dark" ? "bg-accent-solid" : "bg-active",
              )}
            >
              <span
                className={cn(
                  "absolute left-0 top-0.5 size-5 rounded-full bg-white shadow-sm transition-transform",
                  theme === "dark" ? "translate-x-[22px]" : "translate-x-0.5",
                )}
              />
            </button>
          </div>

          <AccountPanel />
        </footer>
      </div>
    </aside>
  );
}
