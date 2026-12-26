"use client";

import {
  Bold,
  Code,
  Highlighter,
  Italic,
  List,
  Minus,
  Plus,
  RemoveFormatting,
  Underline,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { EDITOR_TEXT_SIZES } from "@/domain/formatting";
import type { EditorTextSize, TextMarkType } from "@/domain/formatting";
import { cn } from "@/lib/cn";
import { useNotesStore } from "@/store/notes-store";

interface FormatButton {
  type: TextMarkType;
  label: string;
  shortcut?: string;
  icon: LucideIcon;
}

const FORMAT_BUTTONS: FormatButton[] = [
  { type: "bold", label: "Negrita", shortcut: "Ctrl+B", icon: Bold },
  { type: "italic", label: "Cursiva", shortcut: "Ctrl+I", icon: Italic },
  { type: "underline", label: "Subrayado", shortcut: "Ctrl+U", icon: Underline },
  { type: "highlight", label: "Resaltar", icon: Highlighter },
  { type: "code", label: "Código en línea", icon: Code },
];

const TEXT_SIZE_LABELS: Record<EditorTextSize, string> = {
  sm: "Pequeño",
  md: "Normal",
  lg: "Grande",
};

interface FormattingToolbarProps {
  hasSelection: boolean;
  activeMarks: readonly TextMarkType[];
  onToggleMark: (type: TextMarkType) => void;
  onClearFormatting: () => void;
  paragraphTabsActive: boolean;
  onToggleParagraphTabs: () => void;
}

export function FormattingToolbar({
  hasSelection,
  activeMarks,
  onToggleMark,
  onClearFormatting,
  paragraphTabsActive,
  onToggleParagraphTabs,
}: FormattingToolbarProps) {
  const textSize = useNotesStore((state) => state.editorTextSize);
  const setEditorTextSize = useNotesStore((state) => state.setEditorTextSize);
  const sizeIndex = EDITOR_TEXT_SIZES.indexOf(textSize);
  const canDecrease = sizeIndex > 0;
  const canIncrease = sizeIndex < EDITOR_TEXT_SIZES.length - 1;

  function changeTextSize(direction: -1 | 1) {
    const nextIndex = sizeIndex + direction;
    const next = EDITOR_TEXT_SIZES[nextIndex];
    if (next) setEditorTextSize(next);
  }

  return (
    <div
      data-format-toolbar
      className="shrink-0 border-b border-line/80 bg-canvas px-3 py-1.5 sm:px-5"
    >
      <div className="mx-auto flex w-full max-w-3xl items-center gap-1.5">
        <div
          role="toolbar"
          aria-label="Formato del texto"
          className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {FORMAT_BUTTONS.map((button) => {
            const Icon = button.icon;
            const active = activeMarks.includes(button.type);
            const title = `${button.label}${button.shortcut ? ` (${button.shortcut})` : ""}`;
            return (
              <button
                key={button.type}
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onToggleMark(button.type)}
                aria-label={button.label}
                aria-pressed={active}
                title={title}
                className={cn(
                  "focus-ring flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                  active
                    ? "bg-accent-soft text-accent"
                    : "text-ink-soft hover:bg-hover hover:text-ink",
                )}
              >
                <Icon className="size-4" strokeWidth={2} aria-hidden="true" />
              </button>
            );
          })}

          <span
            aria-hidden="true"
            className="mx-1 h-5 w-px shrink-0 bg-line"
          />

          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={onToggleParagraphTabs}
            aria-label="Tabular párrafos"
            aria-pressed={paragraphTabsActive}
            title="Tabular párrafos (Tab)"
            className={cn(
              "focus-ring flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors",
              paragraphTabsActive
                ? "bg-accent-soft text-accent"
                : "text-ink-soft hover:bg-hover hover:text-ink",
            )}
          >
            <List className="size-4" strokeWidth={2} aria-hidden="true" />
          </button>

          <span
            aria-hidden="true"
            className="mx-1 h-5 w-px shrink-0 bg-line"
          />

          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={onClearFormatting}
            aria-label="Limpiar formato"
            title={
              hasSelection
                ? "Limpiar formato de la selección"
                : "Limpiar formato de toda la nota"
            }
            className="focus-ring flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg px-2 text-[12px] font-medium text-ink-soft transition-colors hover:bg-hover hover:text-ink"
          >
            <RemoveFormatting
              className="size-4"
              strokeWidth={1.9}
              aria-hidden="true"
            />
            <span className="hidden lg:inline">Limpiar formato</span>
          </button>
        </div>

        <div
          role="group"
          aria-label="Tamaño del texto"
          className="flex shrink-0 items-center gap-0.5 rounded-xl border border-line bg-surface/70 p-0.5"
        >
          <button
            type="button"
            onClick={() => changeTextSize(-1)}
            disabled={!canDecrease}
            aria-label="Reducir tamaño del texto"
            title="Reducir tamaño del texto"
            className="focus-ring flex h-7 items-center justify-center gap-0.5 rounded-lg px-1.5 text-muted transition-colors hover:bg-hover hover:text-ink disabled:cursor-not-allowed disabled:opacity-35"
          >
            <span className="text-[10.5px] font-semibold leading-none" aria-hidden="true">
              A
            </span>
            <Minus className="size-2.5" strokeWidth={2.4} aria-hidden="true" />
          </button>
          <span
            className="hidden w-[54px] text-center text-[10.5px] font-medium text-muted sm:block"
            aria-live="polite"
          >
            {TEXT_SIZE_LABELS[textSize]}
          </span>
          <button
            type="button"
            onClick={() => changeTextSize(1)}
            disabled={!canIncrease}
            aria-label="Aumentar tamaño del texto"
            title="Aumentar tamaño del texto"
            className="focus-ring flex h-7 items-center justify-center gap-0.5 rounded-lg px-1.5 text-muted transition-colors hover:bg-hover hover:text-ink disabled:cursor-not-allowed disabled:opacity-35"
          >
            <span className="text-[14px] font-semibold leading-none" aria-hidden="true">
              A
            </span>
            <Plus className="size-2.5" strokeWidth={2.4} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
