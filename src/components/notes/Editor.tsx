"use client";

import {
  Check,
  Copy,
  Download,
  FolderOpen,
  Share2,
  Mic,
  PanelLeftOpen,
  Plus,
  Redo2,
  Trash2,
  Undo2,
} from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  ClipboardEvent,
  FormEvent,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
  RefObject,
} from "react";
import { toast } from "sonner";

import { AppLogo } from "@/components/ui/AppLogo";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { modalButtonClasses } from "@/components/ui/Modal";
import {
  applyMarksForEdit,
  buildTextSegments,
  clearMarksInRange,
  contentHasChecklist,
  normalizeMarks,
  continueParagraphPrefixOnEnter,
  getActiveMarkTypes,
  getMarkTypesAtOffset,
  indentParagraphs,
  outdentParagraphs,
  paragraphBulletsActive,
  paragraphChecklistChecked,
  paragraphChecklistPrefixLength,
  paragraphChecklistsActive,
  paragraphIndentLength,
  PARAGRAPH_INDENT,
  reconcileMarksAfterTextChange,
  removeParagraphPrefixOnBackspace,
  sliceMarks,
  splitParagraphs,
  TEXT_MARK_TYPES,
  toggleMark,
  toggleParagraphBullets,
  toggleParagraphChecklists,
  toggleParagraphChecklistChecked,
} from "@/domain/formatting";
import type {
  EditorTextSize,
  TextMark,
  TextMarkType,
} from "@/domain/formatting";
import {
  countWords,
  getFolderPath,
  limitNoteContent,
  NOTE_LIMITS,
} from "@/domain/notes";
import type { Folder, Note } from "@/domain/notes";
import {
  clipboardPayloadForRange,
  isClipboardParagraphBreak,
  marksFromClipboardAttributes,
  readClipboardData,
  serializeClipboardHtml,
} from "@/lib/clipboard-formatting";
import { cn } from "@/lib/cn";
import { downloadTextFile } from "@/lib/download-file";
import { exportFileName, exportNote } from "@/domain/export-notes";
import { isMobilePhone } from "@/lib/device";
import {
  playDictationCancelCue,
  playDictationStartCue,
} from "@/lib/dictation-cues";
import {
  bindSpeechDictationHandlers,
  DICTATION_SHORTCUT_EVENT,
  isDictationShortcut,
  isModifierOnlyKey,
  isSpeechDictationRunning,
  isSpeechDictationSupported,
  prepareDictatedInsert,
  resolveDictationRecognitionLanguage,
  startSpeechDictation,
  stopSpeechDictation,
} from "@/lib/speech-dictation";
import type {
  DictationErrorCode,
  SpeechDictationHandlers,
} from "@/lib/speech-dictation";
import { useI18n } from "@/lib/use-i18n";
import { useNotesStore } from "@/store/notes-store";

import { FormattingToolbar } from "./FormattingToolbar";

/* -------------------------------------------------------------------------- */
/*                            Editor DOM utilities                            */
/* -------------------------------------------------------------------------- */

interface SelectionRange {
  start: number;
  end: number;
}

interface DictationRange {
  start: number;
  previewLength: number;
  replaceEnd: number;
}

interface EditorSnapshot {
  content: string;
  marks: TextMark[];
  selectionStart: number;
  selectionEnd: number;
  typingMarks: TextMarkType[];
}

const EDITOR_TEXT_SIZE_CLASS: Record<EditorTextSize, string> = {
  sm: "text-[14.5px] leading-[1.8] sm:text-[15.5px]",
  md: "text-[16.5px] leading-[1.85] sm:text-[17px]",
  lg: "text-[19px] leading-[1.85] sm:text-[20.5px]",
};

const MARK_CLASS: Record<TextMarkType, string> = {
  bold: "note-bold",
  italic: "note-italic",
  underline: "note-underline",
  highlight: "note-highlight",
  code: "note-code",
};

const HISTORY_LIMIT = 200;
const TYPING_COALESCE_MS = 1200;

interface PendingMaterializedSelection {
  noteId: string;
  start: number;
  end: number;
  typingMarks: TextMarkType[];
  typingMarksLocked: boolean;
}

/**
 * First real text in a draft materializes it into a note. The editor remounts
 * for the new note id, so this carries the caret across that remount (also on
 * mobile, where existing notes are not focused automatically).
 */
let pendingMaterializedSelection: PendingMaterializedSelection | null = null;
let dictationEditorGeneration = 0;
let dictationPreviewLength = 0;

function clampRange(range: SelectionRange, length: number): SelectionRange {
  const max = Math.max(0, length);
  const start = Math.max(0, Math.min(Math.floor(range.start), max));
  const end = Math.max(start, Math.min(Math.floor(range.end), max));
  return { start, end };
}

function applySelectionState(
  next: SelectionRange | null,
  ref: RefObject<SelectionRange | null>,
  setSelection: (value: SelectionRange | null) => void,
): void {
  const previous = ref.current;
  if (
    previous === next ||
    (previous &&
      next &&
      previous.start === next.start &&
      previous.end === next.end)
  ) {
    return;
  }
  ref.current = next;
  setSelection(next);
}

function isBrElement(node: Node): node is HTMLBRElement {
  return node.nodeType === Node.ELEMENT_NODE && (node as Element).tagName === "BR";
}

/**
 * Renders text into DOM text nodes and real `<br>` elements (never HTML
 * strings). Newlines are real `<br>` nodes so the caret can sit at the start
 * of an empty line after a trailing line break.
 */
function appendTextWithBreaks(parent: Node, text: string): void {
  const lines = text.split("\n");
  lines.forEach((line, index) => {
    if (line.length > 0) parent.appendChild(document.createTextNode(line));
    if (index < lines.length - 1) parent.appendChild(document.createElement("br"));
  });
}

interface ChecklistRenderLabels {
  unchecked: string;
  checked: string;
}

const DEFAULT_CHECKLIST_LABELS: ChecklistRenderLabels = {
  unchecked: "Mark as done",
  checked: "Mark as not done",
};

function isChecklistWidget(node: Node): boolean {
  return (
    node.nodeType === Node.ELEMENT_NODE &&
    (node as HTMLElement).classList.contains("note-check")
  );
}

function checklistWidgetPrefix(node: HTMLElement): string {
  return node.getAttribute("data-checklist-prefix") ?? "";
}

function createChecklistWidget(
  prefix: string,
  paragraphStart: number,
  labels: ChecklistRenderLabels,
): HTMLElement {
  const checked = prefix.startsWith("☑");
  const widget = document.createElement("span");
  widget.className = "note-check";
  widget.contentEditable = "false";
  widget.setAttribute("role", "checkbox");
  widget.setAttribute("aria-checked", checked ? "true" : "false");
  widget.setAttribute(
    "aria-label",
    checked ? labels.checked : labels.unchecked,
  );
  widget.setAttribute("data-checklist-prefix", prefix);
  widget.setAttribute("data-checklist-start", String(paragraphStart));
  return widget;
}

function appendMarkedText(
  parent: Node,
  content: string,
  marks: readonly TextMark[],
): void {
  for (const segment of buildTextSegments(content, marks)) {
    if (segment.marks.length === 0) {
      appendTextWithBreaks(parent, segment.text);
      continue;
    }
    const span = document.createElement("span");
    for (const mark of segment.marks) span.classList.add(MARK_CLASS[mark]);
    appendTextWithBreaks(span, segment.text);
    parent.appendChild(span);
  }
}

function renderEditorDom(
  root: HTMLElement,
  content: string,
  marks: readonly TextMark[],
  labels: ChecklistRenderLabels = DEFAULT_CHECKLIST_LABELS,
): void {
  const fragment = document.createDocumentFragment();
  const paragraphs = splitParagraphs(content);
  for (const paragraph of paragraphs) {
    const paragraphRoot =
      paragraph.index === 0 ? document.createElement("span") : fragment;
    if (paragraph.index === 0) {
      (paragraphRoot as HTMLElement).className = "note-title";
    }
    const line = content.slice(paragraph.start, paragraph.end);
    const indent = paragraphIndentLength(line);
    if (indent > 0) {
      paragraphRoot.appendChild(
        document.createTextNode(PARAGRAPH_INDENT.repeat(indent)),
      );
    }

    const checklistLength = paragraphChecklistPrefixLength(line);
    if (checklistLength > 0) {
      const prefix = line.slice(indent, indent + checklistLength);
      const box = prefix.slice(0, 1);
      const spacer = prefix.slice(1);
      paragraphRoot.appendChild(
        createChecklistWidget(box, paragraph.start, labels),
      );
      // Keep the prefix space as text so an empty item places the caret after
      // the same gap that bullets already show after "• ".
      if (spacer) {
        paragraphRoot.appendChild(document.createTextNode(spacer));
      }
      const bodyStart = paragraph.start + indent + checklistLength;
      const body = content.slice(bodyStart, paragraph.end);
      const bodyMarks = sliceMarks(marks, bodyStart, paragraph.end);
      if (paragraphChecklistChecked(line) && body.length > 0) {
        const strike = document.createElement("span");
        strike.className = "note-checked";
        appendMarkedText(strike, body, bodyMarks);
        paragraphRoot.appendChild(strike);
      } else {
        appendMarkedText(paragraphRoot, body, bodyMarks);
      }
    } else {
      const restStart = paragraph.start + indent;
      appendMarkedText(
        paragraphRoot,
        content.slice(restStart, paragraph.end),
        sliceMarks(marks, restStart, paragraph.end),
      );
    }

    if (paragraph.index === 0) {
      fragment.appendChild(paragraphRoot);
    }
    if (paragraph.index < paragraphs.length - 1) {
      fragment.appendChild(document.createElement("br"));
    }
  }
  // A trailing `<br>` is only a caret placeholder: without it browsers cannot
  // place the caret on the empty line created by a trailing newline.
  if (content.length === 0 || content.endsWith("\n")) {
    fragment.appendChild(document.createElement("br"));
  }
  root.replaceChildren(fragment);
}

function readNodeText(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node as Text).data.replace(/\u00a0/g, " ");
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return "";
  const element = node as HTMLElement;
  if (element.tagName === "BR") return "\n";
  if (isChecklistWidget(element)) return checklistWidgetPrefix(element);
  let text = "";
  for (const child of Array.from(element.childNodes)) {
    text += readNodeText(child);
  }
  return text;
}

/**
 * Reads plain text from the contentEditable DOM. Our own rendering only uses
 * text nodes, `<br>` for newlines and inline spans, but this also tolerates
 * block wrappers a mobile browser might inject for line breaks.
 */
function readEditorText(root: HTMLElement): string {
  let result = "";
  const children = Array.from(root.childNodes);
  children.forEach((child, index) => {
    const isLast = index === children.length - 1;
    // The trailing root-level `<br>` is a caret placeholder, not note text.
    if (isBrElement(child)) {
      if (!isLast) result += "\n";
      return;
    }
    const isBlock =
      child.nodeType === Node.ELEMENT_NODE &&
      /^(DIV|P)$/.test((child as HTMLElement).tagName);
    if (isBlock) {
      const blockText = readNodeText(child).replace(/^\n$/, "");
      if (result.length > 0 && !result.endsWith("\n")) result += "\n";
      result += blockText;
    } else {
      result += readNodeText(child);
    }
  });
  return result;
}

function elementClipboardAttrs(element: HTMLElement): Record<string, string> {
  return {
    class: element.getAttribute("class") ?? "",
    style: element.getAttribute("style") ?? "",
    "data-stringify-type": element.getAttribute("data-stringify-type") ?? "",
  };
}

/**
 * Reads plain text plus supported marks from the live editor DOM. Used after a
 * native paste, when the browser inserted Slack or Safari HTML that the
 * clipboard event did not expose as marks.
 */
function readEditorFormatting(root: HTMLElement): {
  content: string;
  marks: TextMark[];
} {
  const marks: TextMark[] = [];
  let content = "";

  const append = (text: string, active: readonly TextMarkType[]) => {
    if (!text) return;
    const start = content.length;
    content += text.replace(/\u00a0/g, " ");
    for (const type of active) {
      marks.push({ type, start, end: content.length });
    }
  };

  const walk = (node: Node, active: readonly TextMarkType[]) => {
    if (node.nodeType === Node.TEXT_NODE) {
      append((node as Text).data, active);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const element = node as HTMLElement;
    if (element.tagName === "BR") {
      if (!isPlaceholderBr(root, element)) append("\n", active);
      return;
    }
    if (isChecklistWidget(element)) {
      append(checklistWidgetPrefix(element), active);
      return;
    }

    const attrs = elementClipboardAttrs(element);
    if (isClipboardParagraphBreak(attrs)) {
      if (content.length > 0 && !content.endsWith("\n")) append("\n", active);
      return;
    }

    const nextActive = [
      ...new Set([
        ...active,
        ...marksFromClipboardAttributes(element.tagName.toLowerCase(), attrs),
      ]),
    ];
    for (const child of Array.from(element.childNodes)) {
      walk(child, nextActive);
    }
  };

  const children = Array.from(root.childNodes);
  children.forEach((child, index) => {
    const isLast = index === children.length - 1;
    if (isBrElement(child)) {
      if (!isLast) append("\n", []);
      return;
    }
    const isBlock =
      child.nodeType === Node.ELEMENT_NODE &&
      /^(DIV|P)$/.test((child as HTMLElement).tagName);
    if (isBlock) {
      if (content.length > 0 && !content.endsWith("\n")) append("\n", []);
      walk(child, []);
      return;
    }
    walk(child, []);
  });

  return {
    content,
    marks: normalizeMarks(marks, content.length),
  };
}

/** The trailing root-level `<br>` is a caret placeholder with zero length. */
function isPlaceholderBr(root: HTMLElement, node: Node): boolean {
  return isBrElement(node) && node.parentNode === root && node === root.lastChild;
}

/**
 * Length of the plain text a DOM subtree represents: text nodes count their
 * characters, real `<br>` nodes count as one newline and the trailing
 * placeholder `<br>` counts as zero.
 */
function nodeTextLength(root: HTMLElement, node: Node): number {
  if (node.nodeType === Node.TEXT_NODE) return (node as Text).data.length;
  if (node.nodeType !== Node.ELEMENT_NODE) return 0;
  if (isBrElement(node)) return isPlaceholderBr(root, node) ? 0 : 1;
  if (isChecklistWidget(node)) {
    return checklistWidgetPrefix(node as HTMLElement).length;
  }
  let total = 0;
  for (const child of Array.from(node.childNodes)) {
    total += nodeTextLength(root, child);
  }
  return total;
}

function getOffsetWithinRoot(
  root: HTMLElement,
  container: Node,
  offset: number,
): number {
  let total = 0;
  let found = false;

  function visit(node: Node): void {
    if (found) return;
    if (node === container) {
      found = true;
      if (node.nodeType === Node.TEXT_NODE) {
        const length = (node as Text).data.length;
        total += Math.max(0, Math.min(offset, length));
        return;
      }
      if (isBrElement(node)) {
        if (offset > 0) total += nodeTextLength(root, node);
        return;
      }
      if (isChecklistWidget(node)) {
        if (offset > 0) total += nodeTextLength(root, node);
        return;
      }
      const children = Array.from(node.childNodes);
      const limit = Math.max(0, Math.min(offset, children.length));
      for (let index = 0; index < limit; index += 1) {
        total += nodeTextLength(root, children[index]);
      }
      return;
    }
    if (node.nodeType === Node.TEXT_NODE) {
      total += (node as Text).data.length;
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (isBrElement(node)) {
      total += nodeTextLength(root, node);
      return;
    }
    if (isChecklistWidget(node)) {
      total += nodeTextLength(root, node);
      return;
    }
    for (const child of Array.from(node.childNodes)) {
      visit(child);
      if (found) return;
    }
  }

  visit(root);
  return total;
}

function getSelectionOffsets(root: HTMLElement): SelectionRange | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return null;
  const range = selection.getRangeAt(0);
  if (
    !root.contains(range.startContainer) ||
    !root.contains(range.endContainer)
  ) {
    return null;
  }

  const total = nodeTextLength(root, root);
  const rawStart = getOffsetWithinRoot(
    root,
    range.startContainer,
    range.startOffset,
  );
  const rawEnd = getOffsetWithinRoot(root, range.endContainer, range.endOffset);
  const start = Math.max(0, Math.min(rawStart, total));
  const end = Math.max(0, Math.min(rawEnd, total));
  return start <= end ? { start, end } : { start: end, end: start };
}

interface DomPoint {
  node: Node;
  offset: number;
}

function indexOfNode(node: Node): number {
  return node.parentNode
    ? Array.prototype.indexOf.call(node.parentNode.childNodes, node)
    : 0;
}

function locateTextPoint(root: HTMLElement, rawOffset: number): DomPoint {
  let remaining = Math.max(0, Math.floor(rawOffset));
  let candidate: DomPoint | null = null;
  let found: DomPoint | null = null;

  function visit(node: Node): void {
    if (found) return;
    if (node.nodeType === Node.TEXT_NODE) {
      const length = (node as Text).data.length;
      if (remaining <= length) {
        found = { node, offset: remaining };
        return;
      }
      remaining -= length;
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (isBrElement(node)) {
      const length = nodeTextLength(root, node);
      if (length === 0) return;
      const parent = node.parentNode ?? root;
      if (remaining === 0) {
        found = { node: parent, offset: indexOfNode(node) };
        return;
      }
      remaining -= 1;
      candidate = { node: parent, offset: indexOfNode(node) + 1 };
      return;
    }
    if (isChecklistWidget(node)) {
      const length = nodeTextLength(root, node);
      const parent = node.parentNode ?? root;
      if (remaining === 0) {
        found = { node: parent, offset: indexOfNode(node) };
        return;
      }
      if (remaining < length) {
        found = { node: parent, offset: indexOfNode(node) + 1 };
        return;
      }
      remaining -= length;
      candidate = { node: parent, offset: indexOfNode(node) + 1 };
      return;
    }
    for (const child of Array.from(node.childNodes)) {
      visit(child);
      if (found) return;
    }
  }

  visit(root);
  return found ?? candidate ?? { node: root, offset: 0 };
}

function setSelectionOffsets(
  root: HTMLElement,
  rawStart: number,
  rawEnd: number,
): SelectionRange {
  const selection = window.getSelection();
  const total = nodeTextLength(root, root);
  const start = Math.max(0, Math.min(Math.floor(rawStart), total));
  const end = Math.max(start, Math.min(Math.floor(rawEnd), total));

  if (!selection) return { start, end };

  const startPoint = locateTextPoint(root, start);
  const endPoint = locateTextPoint(root, end);
  const range = document.createRange();
  try {
    range.setStart(startPoint.node, startPoint.offset);
    range.setEnd(endPoint.node, endPoint.offset);
  } catch {
    range.selectNodeContents(root);
    range.collapse(false);
  }
  selection.removeAllRanges();
  selection.addRange(range);
  return { start, end };
}

/** Scrolls just enough so the caret after a remount is inside the viewport. */
function ensureCaretVisible(root: HTMLElement): void {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return;
  const rect = selection.getRangeAt(0).getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0 && rect.top === 0) return;
  const box = root.getBoundingClientRect();
  const padding = 12;
  if (rect.bottom > box.bottom - padding) {
    root.scrollTop += rect.bottom - box.bottom + padding;
  } else if (rect.top < box.top + padding) {
    root.scrollTop -= box.top - rect.top + padding;
  }
}

function sameMarks(a: readonly TextMark[], b: readonly TextMark[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  return a.every(
    (mark, index) =>
      mark.type === b[index].type &&
      mark.start === b[index].start &&
      mark.end === b[index].end,
  );
}

function cloneMarks(marks: readonly TextMark[]): TextMark[] {
  return marks.map((mark) => ({
    type: mark.type,
    start: mark.start,
    end: mark.end,
  }));
}

function cloneMarkTypes(types: readonly TextMarkType[]): TextMarkType[] {
  return TEXT_MARK_TYPES.filter((type) => types.includes(type));
}

function sameMarkTypes(
  a: readonly TextMarkType[],
  b: readonly TextMarkType[],
): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  return a.every((type, index) => type === b[index]);
}

function toggleMarkType(
  types: readonly TextMarkType[],
  type: TextMarkType,
): TextMarkType[] {
  if (types.includes(type)) return types.filter((item) => item !== type);
  return TEXT_MARK_TYPES.filter((item) => item === type || types.includes(item));
}

function typingMarksForRange(
  marks: readonly TextMark[],
  range: SelectionRange,
): TextMarkType[] {
  return getMarkTypesAtOffset(marks, range.start);
}

/* -------------------------------------------------------------------------- */
/*                                  Top bar                                   */
/* -------------------------------------------------------------------------- */

function DictationMicButton({
  dictating,
  startLabel,
  stopLabel,
  listeningLabel,
  onToggle,
}: {
  dictating: boolean;
  startLabel: string;
  stopLabel: string;
  listeningLabel: string;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center gap-1.5">
      {dictating ? (
        <span
          className="hidden items-center gap-1.5 text-[11.5px] font-medium text-danger sm:flex"
          aria-live="polite"
        >
          <span
            aria-hidden="true"
            className="dictation-listening-dot size-1.5 rounded-full bg-danger"
          />
          {listeningLabel}
        </span>
      ) : null}
      <button
        type="button"
        onMouseDown={(event) => event.preventDefault()}
        onClick={onToggle}
        aria-label={dictating ? stopLabel : startLabel}
        aria-pressed={dictating}
        title={dictating ? stopLabel : startLabel}
        className={cn(
          "focus-ring relative flex size-8 items-center justify-center transition-colors",
          dictating
            ? "dictation-listening rounded-full"
            : "rounded-lg text-muted hover:bg-hover hover:text-ink",
        )}
      >
        {dictating ? (
          <>
            <span aria-hidden="true" className="dictation-listening-ring" />
            <span
              aria-hidden="true"
              className="dictation-listening-ring dictation-listening-ring-delayed"
            />
          </>
        ) : null}
        <Mic className="relative size-4" strokeWidth={1.8} aria-hidden="true" />
      </button>
    </div>
  );
}

function SidebarOpenButton() {
  const toggleSidebar = useNotesStore((state) => state.toggleSidebar);
  const { t } = useI18n();

  return (
    <button
      type="button"
      onClick={toggleSidebar}
      aria-label={t("showSidebar")}
      title={t("showSidebar")}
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
  const { t } = useI18n();
  const label = path.length > 0 ? path.join(" / ") : t("unfiled");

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
  marks: TextMark[];
  folderId: string | null;
}

function NoteEditor({ mode, noteId, content, marks, folderId }: NoteEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef(content);
  const marksRef = useRef(marks);
  const selectionRef = useRef<SelectionRange | null>(null);
  const [selection, setSelection] = useState<SelectionRange | null>(null);
  const typingMarksRef = useRef<TextMarkType[]>([]);
  const typingMarksLockedRef = useRef(false);
  const typingMarksLockRangeRef = useRef<SelectionRange | null>(null);
  const [typingMarks, setTypingMarks] = useState<TextMarkType[]>([]);
  const firstRenderRef = useRef(true);
  const composingRef = useRef(false);
  const nativePasteRef = useRef(false);
  const beforeInputRef = useRef<{
    start: number;
    end: number;
    inputType: string;
  } | null>(null);
  const beforeInputHandlerRef = useRef<(event: InputEvent) => void>(() => {});
  const syncTypingMarksFromRangeRef = useRef<(range: SelectionRange) => void>(
    () => {},
  );
  const historyRef = useRef<EditorSnapshot[]>([]);
  const historyIndexRef = useRef(0);
  const lastHistoryKindRef = useRef<"typing" | "command" | null>(null);
  const lastHistoryTimeRef = useRef(0);
  const shareSelectedNote = useNotesStore((state) => state.shareSelectedNote);
  const user = useNotesStore((state) => state.user);
  const authStatus = useNotesStore((state) => state.authStatus);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [showHistoryButtons, setShowHistoryButtons] = useState(false);
  const [showDictationButton, setShowDictationButton] = useState(false);
  const [dictating, setDictating] = useState(false);
  const dictationRangeRef = useRef<DictationRange | null>(null);
  const dictationGenerationRef = useRef(0);
  const applyingDictationRef = useRef(false);
  const dictationHandlersRef = useRef<SpeechDictationHandlers>({
    onFinal: () => {},
    onInterim: () => {},
    onError: () => {},
    onEnd: () => {},
  });
  const showDictationButtonRef = useRef(false);
  const toggleDictationRef = useRef<() => void>(() => {});
  const { t } = useI18n();
  const checklistLabelsRef = useRef<ChecklistRenderLabels>({
    unchecked: t("markChecklistDone"),
    checked: t("markChecklistNotDone"),
  });
  checklistLabelsRef.current = {
    unchecked: t("markChecklistDone"),
    checked: t("markChecklistNotDone"),
  };

  function paintEditor(
    root: HTMLElement,
    nextContent: string,
    nextMarks: readonly TextMark[],
  ) {
    renderEditorDom(root, nextContent, nextMarks, checklistLabelsRef.current);
  }

  const updateDraftContent = useNotesStore((state) => state.updateDraftContent);
  const updateNoteContent = useNotesStore((state) => state.updateNoteContent);
  const deleteNote = useNotesStore((state) => state.deleteNote);
  const archiveEmptyDraft = useNotesStore((state) => state.archiveEmptyDraft);
  const textSize = useNotesStore((state) => state.editorTextSize);
  const textSizeClass = EDITOR_TEXT_SIZE_CLASS[textSize];

  const words = useMemo(() => countWords(content), [content]);
  const hasSelection =
    selection !== null && selection.end > selection.start;
  const activeMarks = useMemo(
    () =>
      selection && selection.end > selection.start
        ? getActiveMarkTypes(marks, selection.start, selection.end)
        : typingMarks,
    [marks, selection, typingMarks],
  );

  function applyTypingMarks(
    next: readonly TextMarkType[],
    locked: boolean,
    lockRange: SelectionRange | null = null,
  ) {
    const canonical = cloneMarkTypes(next);
    typingMarksLockedRef.current = locked;
    typingMarksLockRangeRef.current = locked ? lockRange : null;
    if (sameMarkTypes(typingMarksRef.current, canonical)) return;
    typingMarksRef.current = canonical;
    setTypingMarks(canonical);
  }

  function syncTypingMarksFromRange(range: SelectionRange) {
    const lock = typingMarksLockRangeRef.current;
    if (
      typingMarksLockedRef.current &&
      lock &&
      lock.start === range.start &&
      lock.end === range.end
    ) {
      return;
    }
    applyTypingMarks(typingMarksForRange(marksRef.current, range), false);
  }

  /* ------------------------------ DOM sync ------------------------------- */

  // Renders the initial content and syncs external changes (e.g. rollback).
  // Typing and formatting update the DOM themselves and keep refs in sync, so
  // this effect skips those internal updates to never disturb the caret.
  useLayoutEffect(() => {
    const element = editorRef.current;
    if (!element) return;

    if (firstRenderRef.current) {
      firstRenderRef.current = false;
      contentRef.current = content;
      marksRef.current = marks;
      renderEditorDom(element, content, marks, checklistLabelsRef.current);

      const pending =
        pendingMaterializedSelection?.noteId === noteId
          ? pendingMaterializedSelection
          : null;
      pendingMaterializedSelection = null;

      const isDesktop =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(min-width: 768px)").matches;

      if (pending || mode === "draft" || isDesktop) {
        element.focus({ preventScroll: true });
        const target = pending ?? {
          start: content.length,
          end: content.length,
        };
        const applied = setSelectionOffsets(element, target.start, target.end);
        if (pending) {
          ensureCaretVisible(element);
        } else {
          element.scrollTop = element.scrollHeight;
        }
        applySelectionState(applied, selectionRef, setSelection);
        if (pending?.typingMarksLocked) {
          applyTypingMarks(pending.typingMarks, true, applied);
        } else {
          applyTypingMarks(
            pending?.typingMarks ?? typingMarksForRange(marks, applied),
            false,
          );
        }
      } else {
        applyTypingMarks(
          typingMarksForRange(marks, {
            start: content.length,
            end: content.length,
          }),
          false,
        );
      }

      const initialSelection = selectionRef.current ?? {
        start: content.length,
        end: content.length,
      };
      historyRef.current = [
        {
          content,
          marks: cloneMarks(marks),
          selectionStart: initialSelection.start,
          selectionEnd: initialSelection.end,
          typingMarks: cloneMarkTypes(typingMarksRef.current),
        },
      ];
      historyIndexRef.current = 0;
      lastHistoryKindRef.current = null;
      syncHistoryButtons();
      dictationGenerationRef.current = ++dictationEditorGeneration;
      reconnectDictation(initialSelection);
      return;
    }

    if (
      content === contentRef.current &&
      sameMarks(marks, marksRef.current)
    ) {
      return;
    }

    // External change (optimistic rollback, account switch, etc.).
    contentRef.current = content;
    marksRef.current = marks;
    renderEditorDom(element, content, marks, checklistLabelsRef.current);

    const stored = selectionRef.current;
    const nextSelection = stored
      ? clampRange(stored, content.length)
      : null;
    if (document.activeElement === element && nextSelection) {
      applySelectionState(
        setSelectionOffsets(element, nextSelection.start, nextSelection.end),
        selectionRef,
        setSelection,
      );
    } else {
      applySelectionState(null, selectionRef, setSelection);
    }
    applyTypingMarks(
      typingMarksForRange(
        marks,
        nextSelection ?? { start: content.length, end: content.length },
      ),
      false,
    );
    historyRef.current = [
      {
        content,
        marks: cloneMarks(marks),
        selectionStart: nextSelection?.start ?? content.length,
        selectionEnd: nextSelection?.end ?? content.length,
        typingMarks: cloneMarkTypes(typingMarksRef.current),
      },
    ];
    historyIndexRef.current = 0;
    lastHistoryKindRef.current = null;
    syncHistoryButtons();
  }, [content, marks, mode, noteId]);

  // Native `beforeinput` catches line breaks from mobile keyboards and
  // records the exact pre-edit range for typing/deleting reconciliation.
  useLayoutEffect(() => {
    const element = editorRef.current;
    if (!element) return;
    const listener = (event: Event) => {
      beforeInputHandlerRef.current(event as InputEvent);
    };
    element.addEventListener("beforeinput", listener);
    return () => element.removeEventListener("beforeinput", listener);
  }, []);

  // Keeps toolbar active states in sync with the live DOM selection.
  useEffect(() => {
    function handleSelectionChange() {
      const element = editorRef.current;
      if (!element) return;
      const active = document.activeElement;
      if (active !== element && !(active instanceof Node && element.contains(active))) {
        return;
      }
      const offsets = getSelectionOffsets(element);
      if (!offsets) return;
      const next = clampRange(offsets, contentRef.current.length);
      applySelectionState(next, selectionRef, setSelection);
      syncTypingMarksFromRangeRef.current(next);
    }
    document.addEventListener("selectionchange", handleSelectionChange);
    return () =>
      document.removeEventListener("selectionchange", handleSelectionChange);
  }, []);

  useEffect(() => {
    function updateDeviceButtons() {
      const phone = isMobilePhone();
      setShowHistoryButtons(true);
      setShowDictationButton(!phone);
    }
    updateDeviceButtons();
    window.addEventListener("resize", updateDeviceButtons);
    return () => window.removeEventListener("resize", updateDeviceButtons);
  }, []);

  useEffect(() => {
    function handleDictationShortcut() {
      if (!showDictationButtonRef.current) return;
      toggleDictationRef.current();
    }

    window.addEventListener(DICTATION_SHORTCUT_EVENT, handleDictationShortcut);
    return () =>
      window.removeEventListener(
        DICTATION_SHORTCUT_EVENT,
        handleDictationShortcut,
      );
  }, []);

  useLayoutEffect(() => {
    return () => {
      dictationRangeRef.current = null;
      if (dictationEditorGeneration !== dictationGenerationRef.current) return;
      bindSpeechDictationHandlers(null);
    };
  }, []);

  /* ------------------------------ persistence ---------------------------- */

  function commit(nextContent: string, nextMarks: TextMark[]) {
    if (mode === "draft") {
      updateDraftContent(nextContent, nextMarks);
      // When the draft materializes into a note, remember the caret so the
      // remounted editor can restore focus and selection (even on mobile).
      const state = useNotesStore.getState();
      if (!state.draft && state.selectedNoteId) {
        const element = editorRef.current;
        const offsets = element ? getSelectionOffsets(element) : null;
        pendingMaterializedSelection = {
          noteId: state.selectedNoteId,
          start: offsets?.start ?? nextContent.length,
          end: offsets?.end ?? nextContent.length,
          typingMarks: cloneMarkTypes(typingMarksRef.current),
          typingMarksLocked: typingMarksLockedRef.current,
        };
      } else {
        pendingMaterializedSelection = null;
      }
    } else if (noteId) {
      updateNoteContent(noteId, nextContent, nextMarks);
    }
  }

  /* -------------------------------- history ------------------------------ */

  function captureSnapshot(): EditorSnapshot {
    const selected = selectionRef.current;
    const length = contentRef.current.length;
    return {
      content: contentRef.current,
      marks: cloneMarks(marksRef.current),
      selectionStart: Math.min(selected?.start ?? length, length),
      selectionEnd: Math.min(selected?.end ?? length, length),
      typingMarks: cloneMarkTypes(typingMarksRef.current),
    };
  }

  function recordHistory(kind: "typing" | "command") {
    const now = Date.now();
    const entries = historyRef.current;
    let index = historyIndexRef.current;

    if (index < entries.length - 1) entries.splice(index + 1);

    const canCoalesce =
      kind === "typing" &&
      lastHistoryKindRef.current === "typing" &&
      now - lastHistoryTimeRef.current < TYPING_COALESCE_MS &&
      index > 0;

    if (canCoalesce) {
      entries[index] = captureSnapshot();
    } else {
      entries.push(captureSnapshot());
      if (entries.length > HISTORY_LIMIT) entries.shift();
      index = entries.length - 1;
      historyIndexRef.current = index;
    }
    lastHistoryKindRef.current = kind;
    lastHistoryTimeRef.current = now;
    syncHistoryButtons();
  }

  function syncHistoryButtons() {
    setCanUndo(historyIndexRef.current > 0);
    setCanRedo(historyIndexRef.current < historyRef.current.length - 1);
  }

  function applySnapshot(snapshot: EditorSnapshot) {
    const element = editorRef.current;
    if (!element) return;
    contentRef.current = snapshot.content;
    marksRef.current = snapshot.marks;
    paintEditor(element, snapshot.content, snapshot.marks);
    element.focus({ preventScroll: true });
    const applied = setSelectionOffsets(
      element,
      snapshot.selectionStart,
      snapshot.selectionEnd,
    );
    applySelectionState(applied, selectionRef, setSelection);
    applyTypingMarks(snapshot.typingMarks, true, applied);
    commit(snapshot.content, snapshot.marks);
  }

  function undo() {
    if (historyIndexRef.current <= 0) return;
    historyIndexRef.current -= 1;
    lastHistoryKindRef.current = null;
    applySnapshot(historyRef.current[historyIndexRef.current]);
    syncHistoryButtons();
  }

  function redo() {
    if (historyIndexRef.current >= historyRef.current.length - 1) return;
    historyIndexRef.current += 1;
    lastHistoryKindRef.current = null;
    applySnapshot(historyRef.current[historyIndexRef.current]);
    syncHistoryButtons();
  }

  /* --------------------------- selection helpers ------------------------- */

  function getDomRange(): SelectionRange | null {
    const element = editorRef.current;
    if (!element) return null;
    const offsets = getSelectionOffsets(element);
    return offsets ? clampRange(offsets, contentRef.current.length) : null;
  }

  function getStoredRange(): SelectionRange | null {
    const stored = selectionRef.current;
    return stored ? clampRange(stored, contentRef.current.length) : null;
  }

  function rewriteState(
    nextContent: string,
    nextMarks: TextMark[],
    range: SelectionRange,
    options: { historyKind?: "typing" | "command"; focus?: boolean } = {},
  ) {
    const element = editorRef.current;
    if (!element) return;
    const previousContent = contentRef.current;
    const limited = limitNoteContent(nextContent, previousContent);
    if (limited !== nextContent) {
      toast.error(
        t("errorNoteContentTooLong", {
          max: NOTE_LIMITS.MAX_NOTE_CONTENT_LENGTH,
        }),
      );
      nextContent = limited;
      nextMarks = normalizeMarks(nextMarks, nextContent.length);
      range = {
        start: Math.min(range.start, nextContent.length),
        end: Math.min(range.end, nextContent.length),
      };
    }
    contentRef.current = nextContent;
    marksRef.current = nextMarks;
    paintEditor(element, nextContent, nextMarks);
    if (options.focus !== false) element.focus({ preventScroll: true });
    const applied = setSelectionOffsets(element, range.start, range.end);
    applySelectionState(applied, selectionRef, setSelection);
    syncTypingMarksFromRange(applied);
    if (options.historyKind) recordHistory(options.historyKind);
    commit(nextContent, nextMarks);
  }

  /* ------------------------------ formatting ----------------------------- */

  function editorCaretRange(): SelectionRange {
    return (
      getDomRange() ??
      getStoredRange() ?? {
        start: contentRef.current.length,
        end: contentRef.current.length,
      }
    );
  }

  function toggleFormat(type: TextMarkType) {
    const range = editorCaretRange();
    if (range.end > range.start) {
      const nextMarks = toggleMark(
        marksRef.current,
        type,
        range.start,
        range.end,
      );
      if (sameMarks(nextMarks, marksRef.current)) return;
      rewriteState(contentRef.current, nextMarks, range, {
        historyKind: "command",
      });
      return;
    }

    const nextTyping = toggleMarkType(typingMarksRef.current, type);
    if (sameMarkTypes(nextTyping, typingMarksRef.current)) return;
    applyTypingMarks(nextTyping, true, range);
    const element = editorRef.current;
    if (element) {
      element.focus({ preventScroll: true });
      const applied = setSelectionOffsets(element, range.start, range.end);
      applySelectionState(applied, selectionRef, setSelection);
    }
    recordHistory("command");
  }

  function applyParagraphTabAction(
    action: "toggle-bullets" | "toggle-checklists" | "indent" | "outdent",
  ) {
    const range = editorCaretRange();
    const content = contentRef.current;
    const result =
      action === "toggle-bullets"
        ? toggleParagraphBullets(
            content,
            marksRef.current,
            range.start,
            range.end,
          )
        : action === "toggle-checklists"
          ? toggleParagraphChecklists(
              content,
              marksRef.current,
              range.start,
              range.end,
            )
          : action === "indent"
            ? indentParagraphs(content, marksRef.current, range.start, range.end)
            : outdentParagraphs(content, marksRef.current, range.start, range.end);
    if (result.content === content) return;
    rewriteState(
      result.content,
      result.marks,
      { start: result.start, end: result.end },
      { historyKind: "command" },
    );
  }

  function toggleChecklistChecked(paragraphStart: number) {
    const range = getStoredRange() ?? editorCaretRange();
    const result = toggleParagraphChecklistChecked(
      contentRef.current,
      marksRef.current,
      paragraphStart,
      range.start,
      range.end,
    );
    if (!result || result.content === contentRef.current) return;
    rewriteState(
      result.content,
      result.marks,
      { start: result.start, end: result.end },
      { historyKind: "command" },
    );
  }

  function handleEditorPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const widget = target.closest(".note-check");
    if (!widget || !editorRef.current?.contains(widget)) return;
    event.preventDefault();
    const paragraphStart = Number(widget.getAttribute("data-checklist-start"));
    if (!Number.isFinite(paragraphStart)) return;
    toggleChecklistChecked(paragraphStart);
  }

  function clearFormatting() {
    const range = editorCaretRange();
    const length = contentRef.current.length;
    const hasRange = range.end > range.start;
    const start = hasRange ? range.start : 0;
    const end = hasRange ? range.end : length;
    const nextMarks =
      end > start
        ? clearMarksInRange(marksRef.current, start, end)
        : marksRef.current;
    const typingAlreadyClear = typingMarksRef.current.length === 0;
    if (sameMarks(nextMarks, marksRef.current) && typingAlreadyClear) {
      applyTypingMarks([], true, range);
      return;
    }
    applyTypingMarks([], true, range);
    if (sameMarks(nextMarks, marksRef.current)) {
      const element = editorRef.current;
      if (element) {
        element.focus({ preventScroll: true });
        const applied = setSelectionOffsets(element, range.start, range.end);
        applySelectionState(applied, selectionRef, setSelection);
      }
      recordHistory("command");
      return;
    }
    rewriteState(contentRef.current, nextMarks, range, {
      historyKind: "command",
    });
    applyTypingMarks([], true, range);
  }

  /* ------------------------------- editing ------------------------------- */

  function insertParagraphBreak() {
    const range = editorCaretRange();
    if (range.start === range.end) {
      const continued = continueParagraphPrefixOnEnter(
        contentRef.current,
        marksRef.current,
        range.start,
      );
      if (continued) {
        rewriteState(
          continued.content,
          continued.marks,
          { start: continued.start, end: continued.end },
          { historyKind: "command" },
        );
        return;
      }
    }
    insertPlainText("\n", true);
  }

  function removeTabBeforeCaret(): boolean {
    const range = editorCaretRange();
    if (range.start !== range.end) return false;
    const removed = removeParagraphPrefixOnBackspace(
      contentRef.current,
      marksRef.current,
      range.start,
    );
    if (!removed) return false;
    rewriteState(
      removed.content,
      removed.marks,
      { start: removed.start, end: removed.end },
      { historyKind: "command" },
    );
    return true;
  }

  function toastDictationError(code: DictationErrorCode) {
    if (code === "unsupported") {
      toast.error(t("dictationUnsupported"));
      return;
    }
    if (code === "not-allowed") {
      toast.error(t("dictationMicDenied"));
      return;
    }
    if (code === "audio-capture") {
      toast.error(t("dictationMicMissing"));
      return;
    }
    if (code === "network") {
      toast.error(t("dictationNetwork"));
      return;
    }
    if (code === "language-not-supported") {
      toast.error(t("dictationLanguage"));
      return;
    }
    toast.error(t("dictationFailed"));
  }

  function haltDictation() {
    if (
      !isSpeechDictationRunning() &&
      !dictationRangeRef.current &&
      !dictating
    ) {
      return;
    }
    stopSpeechDictation();
    playDictationCancelCue();
    dictationRangeRef.current = null;
    dictationPreviewLength = 0;
    setDictating(false);
  }

  function reconnectDictation(range: SelectionRange) {
    if (!isSpeechDictationRunning()) return;
    const previewLength = Math.min(dictationPreviewLength, range.end);
    dictationRangeRef.current = {
      start: Math.max(0, range.end - previewLength),
      previewLength,
      replaceEnd: range.end,
    };
    setDictating(true);
  }

  function applyDictationTranscript(transcript: string, isFinal: boolean) {
    const rangeState = dictationRangeRef.current;
    const element = editorRef.current;
    if (!rangeState || !element) return;

    const previous = contentRef.current;
    const replaceEnd =
      rangeState.previewLength > 0
        ? Math.min(previous.length, rangeState.start + rangeState.previewLength)
        : Math.min(previous.length, rangeState.replaceEnd);
    const start = Math.min(rangeState.start, previous.length);
    const before = previous.slice(0, start);
    const after = previous.slice(replaceEnd);
    const inserted = prepareDictatedInsert(before, transcript);

    if (
      !inserted &&
      rangeState.previewLength === 0 &&
      replaceEnd === start
    ) {
      return;
    }

    const nextContent = before + inserted + after;
    const nextMarks = applyMarksForEdit(marksRef.current, {
      start,
      end: replaceEnd,
      insertedLength: inserted.length,
      inheritFormatting: true,
      insertedMarkTypes: typingMarksRef.current,
    });
    const caret = start + inserted.length;

    applyingDictationRef.current = true;
    rewriteState(nextContent, nextMarks, { start: caret, end: caret }, {
      historyKind: "typing",
    });
    applyingDictationRef.current = false;

    const written = contentRef.current;
    if (written.length >= NOTE_LIMITS.MAX_NOTE_CONTENT_LENGTH) {
      haltDictation();
      return;
    }

    const appliedCaret = Math.min(caret, written.length);
    dictationRangeRef.current = isFinal
      ? { start: appliedCaret, previewLength: 0, replaceEnd: appliedCaret }
      : {
          start,
          previewLength: Math.max(0, appliedCaret - start),
          replaceEnd: appliedCaret,
        };
    dictationPreviewLength = dictationRangeRef.current.previewLength;
  }

  function toggleDictation() {
    if (isSpeechDictationRunning() || dictating) {
      haltDictation();
      return;
    }
    if (!isSpeechDictationSupported()) {
      toastDictationError("unsupported");
      return;
    }
    const range = editorCaretRange();
    dictationPreviewLength = 0;
    dictationRangeRef.current = {
      start: range.start,
      previewLength: 0,
      replaceEnd: range.end,
    };
    bindSpeechDictationHandlers(dictationHandlersRef.current);
    // Show the listening state on click. The browser microphone indicator
    // can lag by about a second, so the editor must not wait for it.
    setDictating(true);
    const started = startSpeechDictation({
      language: resolveDictationRecognitionLanguage(
        useNotesStore.getState().dictationLanguage,
      ),
    });
    if (!started) {
      dictationRangeRef.current = null;
      bindSpeechDictationHandlers(null);
      setDictating(false);
      toastDictationError("failed");
      return;
    }
    playDictationStartCue();
  }

  toggleDictationRef.current = toggleDictation;
  showDictationButtonRef.current = showDictationButton;

  function insertPlainText(
    text: string,
    inheritFormatting: boolean,
    insertedMarks: readonly TextMark[] = [],
  ) {
    const element = editorRef.current;
    if (!element) return;
    const range =
      getDomRange() ??
      getStoredRange() ?? {
        start: contentRef.current.length,
        end: contentRef.current.length,
      };
    const previous = contentRef.current;
    const nextContent =
      previous.slice(0, range.start) + text + previous.slice(range.end);
    const editedMarks = applyMarksForEdit(marksRef.current, {
      start: range.start,
      end: range.end,
      insertedLength: text.length,
      inheritFormatting,
      insertedMarkTypes: inheritFormatting
        ? typingMarksRef.current
        : undefined,
    });
    const nextMarks =
      insertedMarks.length === 0
        ? editedMarks
        : normalizeMarks(
            [
              ...editedMarks,
              ...insertedMarks.map((mark) => ({
                type: mark.type,
                start: mark.start + range.start,
                end: mark.end + range.start,
              })),
            ],
            nextContent.length,
          );
    const caret = range.start + text.length;
    rewriteState(nextContent, nextMarks, { start: caret, end: caret }, {
      historyKind: "command",
    });
  }

  function handleFocus() {
    const element = editorRef.current;
    if (!element) return;
    const live = getSelectionOffsets(element);
    if (!live) return;
    const next = clampRange(live, contentRef.current.length);
    applySelectionState(next, selectionRef, setSelection);
    syncTypingMarksFromRange(next);
  }

  function handleBlur() {
    window.setTimeout(() => {
      const element = editorRef.current;
      if (!element) return;
      const active = document.activeElement;
      if (
        active === element ||
        (active instanceof Element &&
          (element.contains(active) ||
            active.closest("[data-format-toolbar]")))
      ) {
        return;
      }
      applySelectionState(null, selectionRef, setSelection);
    }, 0);
  }

  function recoverPastedFormatting(element: HTMLDivElement) {
    const parsed = readEditorFormatting(element);
    const liveSelection = getSelectionOffsets(element) ?? {
      start: parsed.content.length,
      end: parsed.content.length,
    };
    rewriteState(
      parsed.content,
      parsed.marks,
      clampRange(liveSelection, parsed.content.length),
      { historyKind: "command" },
    );
  }

  function handleInput(event: FormEvent<HTMLDivElement>) {
    const element = editorRef.current;
    if (!element) return;
    if (applyingDictationRef.current) return;
    if (
      isSpeechDictationRunning() &&
      readEditorText(element) === contentRef.current
    ) {
      return;
    }
    haltDictation();

    const nativeEvent = event.nativeEvent as InputEvent;
    if (
      nativePasteRef.current ||
      nativeEvent.inputType === "insertFromPaste"
    ) {
      nativePasteRef.current = false;
      beforeInputRef.current = null;
      recoverPastedFormatting(element);
      return;
    }

    const composing = composingRef.current || nativeEvent.isComposing;
    let nextContent = readEditorText(element);
    const previousContent = contentRef.current;
    const previousMarks = marksRef.current;
    const before = beforeInputRef.current;
    beforeInputRef.current = null;

    let edit: { start: number; end: number; insertedLength: number } | null =
      null;
    if (!composing && before) {
      const delta = nextContent.length - previousContent.length;
      if (before.start !== before.end) {
        const inserted = delta + (before.end - before.start);
        if (inserted >= 0) {
          edit = {
            start: before.start,
            end: before.end,
            insertedLength: inserted,
          };
        }
      } else if (delta >= 0) {
        edit = {
          start: before.start,
          end: before.start,
          insertedLength: delta,
        };
      } else {
        const removed = -delta;
        const forward = before.inputType.includes("Forward");
        const start = forward
          ? before.start
          : Math.max(0, before.start - removed);
        const end = forward ? before.start + removed : before.start;
        edit = { start, end, insertedLength: 0 };
      }
    }

    let nextMarks = edit
      ? applyMarksForEdit(previousMarks, {
          ...edit,
          inheritFormatting: true,
          insertedMarkTypes: typingMarksRef.current,
        })
      : reconcileMarksAfterTextChange(
          previousMarks,
          previousContent,
          nextContent,
          { insertedMarkTypes: typingMarksRef.current },
        );

    const limited = limitNoteContent(nextContent, previousContent);
    if (limited !== nextContent) {
      toast.error(
        t("errorNoteContentTooLong", {
          max: NOTE_LIMITS.MAX_NOTE_CONTENT_LENGTH,
        }),
      );
      nextContent = limited;
      nextMarks = normalizeMarks(nextMarks, nextContent.length);
      paintEditor(element, nextContent, nextMarks);
    }

    const liveSelection = getSelectionOffsets(element) ?? {
      start: nextContent.length,
      end: nextContent.length,
    };
    contentRef.current = nextContent;
    marksRef.current = nextMarks;

    let finalSelection = clampRange(liveSelection, nextContent.length);
    // Keep the rendered spans canonical while any formatting exists (typing at
    // a boundary between two differently formatted spans must inherit both),
    // and clean up stale spans once the last mark disappears.
    const shouldRewrite =
      !composing &&
      (nextMarks.length > 0 ||
        previousMarks.length > 0 ||
        contentHasChecklist(nextContent) ||
        contentHasChecklist(previousContent));
    if (shouldRewrite) {
      paintEditor(element, nextContent, nextMarks);
      finalSelection = setSelectionOffsets(
        element,
        finalSelection.start,
        finalSelection.end,
      );
    }
    applySelectionState(finalSelection, selectionRef, setSelection);
    if (typingMarksLockedRef.current) {
      applyTypingMarks(typingMarksRef.current, true, finalSelection);
    } else {
      syncTypingMarksFromRange(finalSelection);
    }
    recordHistory("typing");
    commit(nextContent, nextMarks);
  }

  // Native beforeinput handler: line breaks become plain "\n" (never HTML
  // blocks) and undo/redo use the editor's own history.
  function handleBeforeInput(event: InputEvent) {
    if (applyingDictationRef.current) return;
    haltDictation();
    if (event.inputType === "historyUndo") {
      event.preventDefault();
      undo();
      return;
    }
    if (event.inputType === "historyRedo") {
      event.preventDefault();
      redo();
      return;
    }
    if (
      (event.inputType === "insertParagraph" ||
        event.inputType === "insertLineBreak") &&
      !event.isComposing &&
      !composingRef.current
    ) {
      event.preventDefault();
      insertParagraphBreak();
      return;
    }
    if (
      event.inputType === "deleteContentBackward" &&
      !event.isComposing &&
      !composingRef.current &&
      removeTabBeforeCaret()
    ) {
      event.preventDefault();
      return;
    }
    if (event.inputType === "insertFromPaste") {
      nativePasteRef.current = true;
    }

    const element = editorRef.current;
    if (!element) return;
    const offsets = getSelectionOffsets(element);
    if (!offsets) return;
    beforeInputRef.current = {
      start: offsets.start,
      end: offsets.end,
      inputType: event.inputType,
    };
  }

  // Keep the native listener pointing at the latest handler after each render.
  useLayoutEffect(() => {
    beforeInputHandlerRef.current = handleBeforeInput;
    syncTypingMarksFromRangeRef.current = syncTypingMarksFromRange;
    dictationHandlersRef.current = {
      onFinal: (text) => applyDictationTranscript(text, true),
      onInterim: (text) => applyDictationTranscript(text, false),
      onError: (code) => toastDictationError(code),
      onEnd: () => {
        playDictationCancelCue();
        dictationRangeRef.current = null;
        dictationPreviewLength = 0;
        setDictating(false);
      },
    };
    if (isSpeechDictationRunning()) {
      bindSpeechDictationHandlers(dictationHandlersRef.current);
    }
  });

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.nativeEvent.isComposing || composingRef.current) return;
    if (event.key === "Escape" && isSpeechDictationRunning()) {
      event.preventDefault();
      haltDictation();
      return;
    }
    if (isDictationShortcut(event.nativeEvent)) return;
    if (isModifierOnlyKey(event.key)) return;
    haltDictation();

    const modifier = event.ctrlKey || event.metaKey;
    if (modifier && !event.altKey) {
      const key = event.key.toLowerCase();
      if (key === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (key === "y") {
        event.preventDefault();
        redo();
        return;
      }
      if (key === "b" || key === "i" || key === "u") {
        event.preventDefault();
        toggleFormat(
          key === "b" ? "bold" : key === "i" ? "italic" : "underline",
        );
        return;
      }
    }

    if (event.key === "Enter") {
      event.preventDefault();
      insertParagraphBreak();
      return;
    }

    if (event.key === "Tab") {
      event.preventDefault();
      applyParagraphTabAction(event.shiftKey ? "outdent" : "indent");
      return;
    }

    if (event.key === "Backspace" && removeTabBeforeCaret()) {
      event.preventDefault();
    }
  }

  function handleCompositionStart() {
    composingRef.current = true;
  }

  function handleCompositionEnd() {
    composingRef.current = false;
  }

  /**
   * Paste keeps the formats the editor supports. When the clipboard exposes
   * those marks, they are inserted as plain text plus ranges. If it does not,
   * the browser is allowed to paste so a native rich flavor can still be
   * recovered from the editor DOM.
   */
  function handlePaste(event: ClipboardEvent<HTMLDivElement>) {
    haltDictation();
    const payload = readClipboardData(event.clipboardData);
    const plainText = payload.content.replace(/\u0000/g, "");
    if (payload.marks.length > 0 && plainText) {
      event.preventDefault();
      nativePasteRef.current = false;
      insertPlainText(plainText, false, payload.marks);
      return;
    }

    const element = editorRef.current;
    const before = element ? readEditorText(element) : "";
    nativePasteRef.current = true;
    window.setTimeout(() => {
      if (!nativePasteRef.current) return;
      const current = editorRef.current;
      nativePasteRef.current = false;
      if (!current) return;
      if (readEditorText(current) === before && plainText) {
        insertPlainText(plainText, false, []);
        return;
      }
      recoverPastedFormatting(current);
    }, 0);
  }

  function selectedRange(element: HTMLDivElement): SelectionRange | null {
    const live = getSelectionOffsets(element);
    if (live && live.end > live.start) {
      return clampRange(live, contentRef.current.length);
    }
    if (live) return null;
    const stored = getStoredRange();
    if (stored && stored.end > stored.start) return stored;
    return null;
  }

  function writeFormattedClipboard(
    event: ClipboardEvent<HTMLDivElement>,
    range: SelectionRange,
  ) {
    const payload = clipboardPayloadForRange(
      contentRef.current,
      marksRef.current,
      range.start,
      range.end,
    );
    event.preventDefault();
    event.clipboardData.clearData();
    event.clipboardData.setData("text/plain", payload.content);
    event.clipboardData.setData(
      "text/html",
      serializeClipboardHtml(payload.content, payload.marks),
    );
  }

  /**
   * Copy writes plain text plus semantic HTML for the supported marks, so
   * Slack and the editor can show the same bold, italic, underline, highlight
   * and code. Theme colours are not included.
   */
  function handleCopy(event: ClipboardEvent<HTMLDivElement>) {
    const range = selectedRange(event.currentTarget);
    if (!range) return;
    writeFormattedClipboard(event, range);
  }

  function handleCut(event: ClipboardEvent<HTMLDivElement>) {
    haltDictation();
    const range = selectedRange(event.currentTarget);
    if (!range) return;

    writeFormattedClipboard(event, range);
    const previous = contentRef.current;

    const nextContent =
      previous.slice(0, range.start) + previous.slice(range.end);
    const nextMarks = applyMarksForEdit(marksRef.current, {
      start: range.start,
      end: range.end,
      insertedLength: 0,
    });
    rewriteState(nextContent, nextMarks, {
      start: range.start,
      end: range.start,
    }, { historyKind: "command" });
  }

  async function handleCopyAll() {
    const text = contentRef.current;
    if (!text) {
      toast.info(t("toastCopyEmpty"));
      return;
    }
    try {
      const html = serializeClipboardHtml(text, marksRef.current);
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard.write) {
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/plain": new Blob([text], { type: "text/plain" }),
            "text/html": new Blob([html], { type: "text/html" }),
          }),
        ]);
      } else {
        await navigator.clipboard.writeText(text);
      }
      toast.success(t("toastCopied"));
    } catch {
      toast.error(t("toastCopyFail"));
    }
  }

  function handleDelete() {
    haltDictation();
    if (mode === "draft") {
      archiveEmptyDraft();
      return;
    }
    setConfirmDelete(true);
  }

  function handleExport(format: "text" | "markdown") {
    const note: Note = {
      id: noteId ?? "draft",
      folderId,
      content: contentRef.current,
      marks: marksRef.current,
      position: 0,
      createdAt: "",
      updatedAt: "",
    };
    downloadTextFile(
      exportFileName(format, "note"),
      exportNote(note, { format, untitled: t("untitledNote") }),
    );
    toast.success(t("toastExported"));
  }

  async function handleShare() {
    const url = await shareSelectedNote();
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t("toastShareCopied"));
    } catch {
      toast.error(t("toastCopyFail"));
    }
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
                {t("draftInMemory")}
              </>
            ) : (
              <>
                <Check className="size-3.5 text-success" strokeWidth={2.2} aria-hidden="true" />
                {t("saved")}
              </>
            )}
          </span>

          {showDictationButton && (
            <DictationMicButton
              dictating={dictating}
              startLabel={t("startDictationShortcut")}
              stopLabel={t("stopDictationShortcut")}
              listeningLabel={t("dictationListening")}
              onToggle={toggleDictation}
            />
          )}

          {showHistoryButtons && (
            <>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={undo}
                disabled={!canUndo}
                aria-label={t("undo")}
                title={t("undo")}
                className="focus-ring flex size-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-ink disabled:pointer-events-none disabled:opacity-35 sm:size-8"
              >
                <Undo2 className="size-4" strokeWidth={1.8} aria-hidden="true" />
              </button>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={redo}
                disabled={!canRedo}
                aria-label={t("redo")}
                title={t("redo")}
                className="focus-ring flex size-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-ink disabled:pointer-events-none disabled:opacity-35 sm:size-8"
              >
                <Redo2 className="size-4" strokeWidth={1.8} aria-hidden="true" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => void handleCopyAll()}
            aria-label={t("copyNote")}
            title={t("copyNote")}
            className="focus-ring flex h-9 items-center gap-1.5 rounded-lg px-2 text-[12px] font-medium text-muted transition-colors hover:bg-hover hover:text-ink sm:h-8"
          >
            <Copy className="size-4" strokeWidth={1.8} aria-hidden="true" />
            <span className="hidden md:inline">{t("copy")}</span>
          </button>

          <button
            type="button"
            onClick={() => handleExport("markdown")}
            aria-label={t("exportNoteMarkdown")}
            title={t("exportNoteMarkdown")}
            className="focus-ring flex size-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-ink sm:size-8"
          >
            <Download className="size-4" strokeWidth={1.8} aria-hidden="true" />
          </button>

          {mode === "note" && user && authStatus === "authenticated" ? (
            <button
              type="button"
              onClick={() => void handleShare()}
              aria-label={t("shareNote")}
              title={t("shareNote")}
              className="focus-ring flex size-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-ink sm:size-8"
            >
              <Share2 className="size-4" strokeWidth={1.8} aria-hidden="true" />
            </button>
          ) : null}

          <button
            type="button"
            onClick={handleDelete}
            aria-label={mode === "draft" ? t("discardDraft") : t("deleteNote")}
            title={mode === "draft" ? t("discardDraft") : t("deleteNote")}
            className="focus-ring flex size-9 items-center justify-center rounded-lg text-danger transition-colors hover:bg-danger-soft sm:size-8"
          >
            <Trash2 className="size-4" strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>
      </EditorTopBar>

      <FormattingToolbar
        hasSelection={hasSelection}
        activeMarks={activeMarks}
        onToggleMark={toggleFormat}
        onClearFormatting={clearFormatting}
        paragraphBulletsActive={paragraphBulletsActive(
          content,
          selection?.start ?? content.length,
          selection?.end ?? content.length,
        )}
        onToggleParagraphBullets={() =>
          applyParagraphTabAction("toggle-bullets")
        }
        paragraphChecklistsActive={paragraphChecklistsActive(
          content,
          selection?.start ?? content.length,
          selection?.end ?? content.length,
        )}
        onToggleParagraphChecklists={() =>
          applyParagraphTabAction("toggle-checklists")
        }
        onIndentParagraphs={() => applyParagraphTabAction("indent")}
      />

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col px-5 pt-6 sm:px-10 sm:pt-8">
          <div className="relative flex min-h-0 flex-1 flex-col">
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              role="textbox"
              aria-multiline="true"
              aria-label={t("noteContent")}
              spellCheck
              autoCapitalize="sentences"
              onInput={handleInput}
              onPointerDown={handleEditorPointerDown}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              onCopy={handleCopy}
              onCut={handleCut}
              onFocus={handleFocus}
              onBlur={handleBlur}
              onCompositionStart={handleCompositionStart}
              onCompositionEnd={handleCompositionEnd}
              className={cn(
                "note-editor min-h-0 w-full flex-1 overflow-y-auto bg-transparent pb-16 text-ink outline-none",
                textSizeClass,
              )}
            />
            {content.length === 0 && (
              <div
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute inset-x-0 top-0 select-none whitespace-pre-wrap text-muted/60",
                  textSizeClass,
                )}
              >
                {t("editorPlaceholder")}
              </div>
            )}
          </div>
        </div>

        <footer className="shrink-0 px-5 pb-[9.5rem] pt-3 text-[11px] text-muted sm:px-10 sm:pb-3">
          <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 pr-4 sm:pr-24">
            <span className="tabular-nums">
              {words} {words === 1 ? t("word") : t("words")}
              {content.length >= NOTE_LIMITS.MAX_NOTE_CONTENT_LENGTH - 500
                ? ` · ${t("charactersLeft", {
                    count: Math.max(
                      0,
                      NOTE_LIMITS.MAX_NOTE_CONTENT_LENGTH - content.length,
                    ),
                  })}`
                : ""}
            </span>
            <span className="hidden sm:inline">
              {t("clipboardHint")}
            </span>
          </div>
        </footer>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title={t("deleteNoteTitle")}
        description={t("deleteNoteBody")}
        confirmLabel={t("deleteNote")}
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
  const { t } = useI18n();

  const count = useMemo(
    () => notes.filter((note) => note.folderId === folder.id).length,
    [notes, folder.id],
  );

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
          {t("notesInFolderSummary", {
            count,
            unit: count === 1 ? t("note") : t("notesLower"),
          })}
        </p>

        <button
          type="button"
          onClick={startNewNote}
          className={modalButtonClasses("primary", "mt-5")}
        >
          <Plus className="size-4" strokeWidth={2.2} aria-hidden="true" />
          {t("newNoteInFolder")}
        </button>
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
  const { t } = useI18n();

  return (
    <>
      <EditorTopBar>
        <div className="flex min-w-0 flex-1 items-center gap-2 text-[12.5px] text-muted">
          <AppLogo className="size-4" />
          <span>{t("home")}</span>
        </div>
      </EditorTopBar>

      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-12 text-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60 [background-image:radial-gradient(var(--line)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black_0%,transparent_68%)]"
        />
        <AppLogo className="relative size-16 shadow-sm" />
        <h1 className="relative mt-5 text-balance text-2xl font-semibold tracking-tight text-ink sm:text-[28px]">
          {t("emptyHeroTitle")}
        </h1>
        <p className="relative mt-2 max-w-sm text-pretty text-sm leading-relaxed text-muted">
          {t("emptyHeroBody", {
            place: isGuest ? t("inThisBrowser") : t("inYourAccount"),
          })}
        </p>

        <button
          type="button"
          onClick={startNewNote}
          className={modalButtonClasses("primary", "relative mt-6 h-11 px-5")}
        >
          <Plus className="size-4.5" strokeWidth={2.2} aria-hidden="true" />
          {hasNotes ? t("newNote") : t("createFirstNote")}
        </button>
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
  const draftOpen = Boolean(draft);
  const selectedNoteId = selectedNote?.id ?? null;
  const previousEditorRef = useRef<{
    draft: boolean;
    noteId: string | null;
  }>({ draft: false, noteId: null });

  useEffect(() => {
    const previous = previousEditorRef.current;
    previousEditorRef.current = {
      draft: draftOpen,
      noteId: selectedNoteId,
    };
    const materialized =
      previous.draft && !draftOpen && selectedNoteId !== null;
    if (materialized) return;
    if (!draftOpen && !selectedNoteId) {
      stopSpeechDictation();
      playDictationCancelCue();
      return;
    }
    if (
      previous.noteId &&
      selectedNoteId &&
      previous.noteId !== selectedNoteId
    ) {
      stopSpeechDictation();
      playDictationCancelCue();
    }
  }, [draftOpen, selectedNoteId]);

  if (draft) {
    return (
      <NoteEditor
        key="draft"
        mode="draft"
        content={draft.content}
        marks={draft.marks}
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
        marks={selectedNote.marks}
        folderId={selectedNote.folderId}
      />
    );
  }

  if (selectedFolder) {
    return <FolderOverview key={selectedFolder.id} folder={selectedFolder} />;
  }

  return <EmptyState />;
}
