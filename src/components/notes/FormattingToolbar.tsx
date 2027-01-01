"use client";

import {
  Bold,
  Code,
  Highlighter,
  IndentIncrease,
  Italic,
  List,
  ListChecks,
  Minus,
  Plus,
  RemoveFormatting,
  Underline,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { EDITOR_TEXT_SIZES } from "@/domain/formatting";
import type { EditorTextSize, TextMarkType } from "@/domain/formatting";
import { cn } from "@/lib/cn";
import type { MessageKey } from "@/lib/i18n";
import { useI18n } from "@/lib/use-i18n";
import { useNotesStore } from "@/store/notes-store";

interface FormatButton {
  type: TextMarkType;
  labelKey: MessageKey;
  shortcut?: string;
  icon: LucideIcon;
}

const FORMAT_BUTTONS: FormatButton[] = [
  { type: "bold", labelKey: "bold", shortcut: "Ctrl+B", icon: Bold },
  { type: "italic", labelKey: "italic", shortcut: "Ctrl+I", icon: Italic },
  { type: "underline", labelKey: "underline", shortcut: "Ctrl+U", icon: Underline },
  { type: "highlight", labelKey: "highlight", icon: Highlighter },
  { type: "code", labelKey: "inlineCode", icon: Code },
];

const TEXT_SIZE_LABELS: Record<EditorTextSize, MessageKey> = {
  sm: "sizeSmall",
  md: "sizeNormal",
  lg: "sizeLarge",
};

interface FormattingToolbarProps {
  hasSelection: boolean;
  activeMarks: readonly TextMarkType[];
  onToggleMark: (type: TextMarkType) => void;
  onClearFormatting: () => void;
  paragraphBulletsActive: boolean;
  onToggleParagraphBullets: () => void;
  paragraphChecklistsActive: boolean;
  onToggleParagraphChecklists: () => void;
  onIndentParagraphs: () => void;
}

export function FormattingToolbar({
  hasSelection,
  activeMarks,
  onToggleMark,
  onClearFormatting,
  paragraphBulletsActive,
  onToggleParagraphBullets,
  paragraphChecklistsActive,
  onToggleParagraphChecklists,
  onIndentParagraphs,
}: FormattingToolbarProps) {
  const { t } = useI18n();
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
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-1">
        <div className="flex items-center gap-1.5">
        <div
          role="toolbar"
          aria-label={t("formatToolbar")}
          className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {FORMAT_BUTTONS.map((button) => {
            const Icon = button.icon;
            const active = activeMarks.includes(button.type);
            const label = t(button.labelKey);
            const title = `${label}${button.shortcut ? ` (${button.shortcut})` : ""}`;
            return (
              <button
                key={button.type}
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onToggleMark(button.type)}
                aria-label={label}
                aria-pressed={active}
                title={title}
                className={cn(
                  "focus-ring flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors sm:size-8",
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
            onClick={onToggleParagraphBullets}
            aria-label={t("bulletParagraphs")}
            aria-pressed={paragraphBulletsActive}
            title={t("bulletParagraphs")}
            className={cn(
              "focus-ring flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors sm:size-8",
              paragraphBulletsActive
                ? "bg-accent-soft text-accent"
                : "text-ink-soft hover:bg-hover hover:text-ink",
            )}
          >
            <List className="size-4" strokeWidth={2} aria-hidden="true" />
          </button>

          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={onToggleParagraphChecklists}
            aria-label={t("checklistParagraphs")}
            aria-pressed={paragraphChecklistsActive}
            title={t("checklistParagraphs")}
            className={cn(
              "focus-ring flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors sm:size-8",
              paragraphChecklistsActive
                ? "bg-accent-soft text-accent"
                : "text-ink-soft hover:bg-hover hover:text-ink",
            )}
          >
            <ListChecks className="size-4" strokeWidth={2} aria-hidden="true" />
          </button>

          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={onIndentParagraphs}
            aria-label={t("indentParagraphs")}
            title={t("indentParagraphsShortcut")}
            className="focus-ring flex size-9 shrink-0 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-hover hover:text-ink sm:size-8"
          >
            <IndentIncrease
              className="size-4"
              strokeWidth={2}
              aria-hidden="true"
            />
          </button>

          <span
            aria-hidden="true"
            className="mx-1 h-5 w-px shrink-0 bg-line"
          />

          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={onClearFormatting}
            aria-label={t("clearFormatting")}
            title={
              hasSelection
                ? t("clearSelectionFormatting")
                : t("clearNoteFormatting")
            }
            className="focus-ring flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg px-2 text-[12px] font-medium text-ink-soft transition-colors hover:bg-hover hover:text-ink sm:h-8"
          >
            <RemoveFormatting
              className="size-4"
              strokeWidth={1.9}
              aria-hidden="true"
            />
            <span className="hidden lg:inline">{t("clearFormatting")}</span>
          </button>
        </div>

        <div
          role="group"
          aria-label={t("textSize")}
          className="flex shrink-0 items-center gap-0.5 rounded-xl border border-line bg-surface/70 p-0.5"
        >
          <button
            type="button"
            onClick={() => changeTextSize(-1)}
            disabled={!canDecrease}
            aria-label={t("decreaseTextSize")}
            title={t("decreaseTextSize")}
            className="focus-ring flex h-8 items-center justify-center gap-0.5 rounded-lg px-1.5 text-muted transition-colors hover:bg-hover hover:text-ink disabled:cursor-not-allowed disabled:opacity-35 sm:h-7"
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
            {t(TEXT_SIZE_LABELS[textSize])}
          </span>
          <button
            type="button"
            onClick={() => changeTextSize(1)}
            disabled={!canIncrease}
            aria-label={t("increaseTextSize")}
            title={t("increaseTextSize")}
            className="focus-ring flex h-8 items-center justify-center gap-0.5 rounded-lg px-1.5 text-muted transition-colors hover:bg-hover hover:text-ink disabled:cursor-not-allowed disabled:opacity-35 sm:h-7"
          >
            <span className="text-[14px] font-semibold leading-none" aria-hidden="true">
              A
            </span>
            <Plus className="size-2.5" strokeWidth={2.4} aria-hidden="true" />
          </button>
        </div>
        </div>
        <p className="px-0.5 text-[10.5px] text-muted sm:hidden">
          {t("toolbarScrollHint")}
        </p>
      </div>
    </div>
  );
}
