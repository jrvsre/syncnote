/**
 * Inline formatting model for notes.
 *
 * Notes keep their body as plain text. Formatting is stored separately as
 * lightweight ranges over that text (`TextMark[]`), never as HTML. This module
 * is pure and side-effect free so the web editor, repositories and the future
 * Expo client can share the exact same transformations.
 */

export const TEXT_MARK_TYPES = [
  "bold",
  "italic",
  "underline",
  "highlight",
  "code",
] as const;

export type TextMarkType = (typeof TEXT_MARK_TYPES)[number];

export interface TextMark {
  type: TextMarkType;
  /** Inclusive UTF-16 offset into the plain-text note body. */
  start: number;
  /** Exclusive UTF-16 offset into the plain-text note body. */
  end: number;
}

export interface TextSegment {
  text: string;
  marks: TextMarkType[];
}

export const EDITOR_TEXT_SIZES = ["sm", "md", "lg"] as const;

export type EditorTextSize = (typeof EDITOR_TEXT_SIZES)[number];

/** Hard cap mirrored by the Firestore Security Rules (`marks` list size). */
export const MAX_MARKS_PER_NOTE = 2000;

export function isTextMarkType(value: unknown): value is TextMarkType {
  return (
    typeof value === "string" &&
    (TEXT_MARK_TYPES as readonly string[]).includes(value)
  );
}

function clampLimit(textLength: number): number {
  return Number.isFinite(textLength) ? Math.max(0, Math.floor(textLength)) : 0;
}

/**
 * Returns canonical marks: valid types only, bounded to `textLength`, sorted,
 * with overlapping or adjacent ranges of the same type merged.
 */
export function normalizeMarks(
  marks: readonly TextMark[],
  textLength: number,
): TextMark[] {
  const limit = clampLimit(textLength);
  const byType = new Map<TextMarkType, Array<{ start: number; end: number }>>();

  for (const mark of marks) {
    if (!mark || !isTextMarkType(mark.type)) continue;
    if (!Number.isFinite(mark.start) || !Number.isFinite(mark.end)) continue;

    const start = Math.max(0, Math.min(limit, Math.floor(mark.start)));
    const end = Math.max(0, Math.min(limit, Math.floor(mark.end)));
    if (end <= start) continue;

    const list = byType.get(mark.type) ?? [];
    list.push({ start, end });
    byType.set(mark.type, list);
  }

  const result: TextMark[] = [];
  for (const type of TEXT_MARK_TYPES) {
    const list = byType.get(type);
    if (!list || list.length === 0) continue;

    list.sort((a, b) => a.start - b.start || a.end - b.end);
    let current = { ...list[0] };
    for (let index = 1; index < list.length; index += 1) {
      const next = list[index];
      if (next.start <= current.end) {
        current.end = Math.max(current.end, next.end);
      } else {
        result.push({ type, ...current });
        current = { ...next };
      }
    }
    result.push({ type, ...current });
  }

  const order = new Map(TEXT_MARK_TYPES.map((type, index) => [type, index]));
  result.sort(
    (a, b) =>
      a.start - b.start ||
      a.end - b.end ||
      (order.get(a.type) ?? 0) - (order.get(b.type) ?? 0),
  );
  return result;
}

/**
 * Validates untrusted stored marks (e.g. Firestore documents). Returns `null`
 * when the value is not a valid mark list so callers can reject corrupt data.
 */
export function parseStoredMarks(
  value: unknown,
  textLength: number,
): TextMark[] | null {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > MAX_MARKS_PER_NOTE) return null;

  const limit = clampLimit(textLength);
  const marks: TextMark[] = [];
  for (const item of value) {
    if (typeof item !== "object" || item === null) return null;
    const record = item as Record<string, unknown>;
    if (!isTextMarkType(record.type)) return null;
    if (
      typeof record.start !== "number" ||
      typeof record.end !== "number" ||
      !Number.isInteger(record.start) ||
      !Number.isInteger(record.end)
    ) {
      return null;
    }
    if (record.start < 0 || record.end <= record.start || record.end > limit) {
      return null;
    }
    marks.push({
      type: record.type,
      start: record.start,
      end: record.end,
    });
  }
  return normalizeMarks(marks, limit);
}

/**
 * Mark types that fully cover the `[start, end)` range. Used for toolbar
 * active states and for toggling.
 */
export function getActiveMarkTypes(
  marks: readonly TextMark[],
  start: number,
  end: number,
): TextMarkType[] {
  if (end <= start) return [];
  const active: TextMarkType[] = [];

  for (const type of TEXT_MARK_TYPES) {
    let coveredUntil = start;
    const ranges = marks
      .filter((mark) => mark.type === type)
      .sort((a, b) => a.start - b.start || a.end - b.end);

    for (const mark of ranges) {
      if (mark.end <= coveredUntil) continue;
      if (mark.start > coveredUntil) break;
      coveredUntil = Math.max(coveredUntil, mark.end);
      if (coveredUntil >= end) {
        active.push(type);
        break;
      }
    }
  }

  return active;
}

/**
 * Mark types that typing would inherit at a collapsed caret. Matches the
 * insertion rule in `applyMarksForEdit`: a mark applies when
 * `start <= offset && offset <= end`.
 */
export function getMarkTypesAtOffset(
  marks: readonly TextMark[],
  offset: number,
): TextMarkType[] {
  const position = Math.max(0, Math.floor(offset));
  const active: TextMarkType[] = [];

  for (const type of TEXT_MARK_TYPES) {
    if (
      marks.some(
        (mark) =>
          mark.type === type &&
          mark.start <= position &&
          position <= mark.end,
      )
    ) {
      active.push(type);
    }
  }

  return active;
}

function maxMarkEnd(marks: readonly TextMark[], fallback: number): number {
  let max = Math.max(0, Math.floor(fallback));
  for (const mark of marks) max = Math.max(max, mark.end);
  return max;
}

function subtractRangeFromType(
  marks: readonly TextMark[],
  type: TextMarkType,
  start: number,
  end: number,
): TextMark[] {
  const result: TextMark[] = [];
  for (const mark of marks) {
    if (
      mark.type !== type ||
      mark.end <= start ||
      mark.start >= end
    ) {
      result.push({ ...mark });
      continue;
    }
    if (mark.start < start) {
      result.push({ type: mark.type, start: mark.start, end: start });
    }
    if (mark.end > end) {
      result.push({ type: mark.type, start: end, end: mark.end });
    }
  }
  return result;
}

/**
 * Toggles a mark over the selection: removes it when the whole range already
 * has the mark, otherwise adds it across the entire range.
 */
export function toggleMark(
  marks: readonly TextMark[],
  type: TextMarkType,
  start: number,
  end: number,
): TextMark[] {
  const rangeStart = Math.max(0, Math.floor(start));
  const rangeEnd = Math.floor(end);
  const limit = maxMarkEnd(marks, rangeStart);
  if (rangeEnd <= rangeStart) return normalizeMarks(marks, limit);

  const alreadyActive = getActiveMarkTypes(marks, rangeStart, rangeEnd).includes(
    type,
  );

  if (alreadyActive) {
    return normalizeMarks(
      subtractRangeFromType(marks, type, rangeStart, rangeEnd),
      Math.max(limit, rangeEnd),
    );
  }

  return normalizeMarks(
    [...marks, { type, start: rangeStart, end: rangeEnd }],
    Math.max(limit, rangeEnd),
  );
}

/** Removes every mark (all types) inside the selected range. */
export function clearMarksInRange(
  marks: readonly TextMark[],
  start: number,
  end: number,
): TextMark[] {
  const rangeStart = Math.max(0, Math.floor(start));
  const rangeEnd = Math.floor(end);
  const limit = maxMarkEnd(marks, rangeStart);
  if (rangeEnd <= rangeStart) return normalizeMarks(marks, limit);

  let result: TextMark[] = marks.map((mark) => ({ ...mark }));
  for (const type of TEXT_MARK_TYPES) {
    result = subtractRangeFromType(result, type, rangeStart, rangeEnd);
  }
  return normalizeMarks(result, Math.max(limit, rangeEnd));
}

export interface MarkEdit {
  /** Start of the replaced range in the previous plain text. */
  start: number;
  /** End (exclusive) of the replaced range in the previous plain text. */
  end: number;
  /** Length of the text inserted in place of `[start, end)`. */
  insertedLength: number;
  /**
   * When true, the inserted text inherits the marks active at the edit point
   * (normal typing). When false, inserted text is unformatted (plain paste).
   */
  inheritFormatting?: boolean;
  /**
   * Explicit mark types for the inserted text. When set, they replace
   * inheritance from surrounding marks (caret / stored formatting). Ignored
   * when `inheritFormatting` is false.
   */
  insertedMarkTypes?: readonly TextMarkType[];
}

function activeTypesAtEdit(
  marks: readonly TextMark[],
  start: number,
  end: number,
): Set<TextMarkType> {
  const active = new Set<TextMarkType>();
  const isInsertion = start === end;
  for (const mark of marks) {
    const hits = isInsertion
      ? mark.start <= start && start <= mark.end
      : mark.start <= start && start < mark.end;
    if (hits) active.add(mark.type);
  }
  return active;
}

/**
 * Recomputes marks after replacing `[start, end)` with `insertedLength`
 * characters. Existing marks before/after the edit are preserved; marks over
 * removed text are trimmed or split, and inserted text inherits surrounding
 * marks only when `inheritFormatting` is enabled (typing, not plain paste).
 */
export function applyMarksForEdit(
  marks: readonly TextMark[],
  edit: MarkEdit,
): TextMark[] {
  const start = Math.max(0, Math.floor(edit.start));
  const end = Math.max(start, Math.floor(edit.end));
  const insertedLength = Math.max(0, Math.floor(edit.insertedLength));
  const inherit = edit.inheritFormatting ?? true;
  const delta = insertedLength - (end - start);

  const inherited =
    inherit && insertedLength > 0
      ? edit.insertedMarkTypes
        ? new Set(edit.insertedMarkTypes.filter(isTextMarkType))
        : activeTypesAtEdit(marks, start, end)
      : new Set<TextMarkType>();

  const result: TextMark[] = [];

  for (const mark of marks) {
    if (!isTextMarkType(mark.type)) continue;

    if (mark.end <= start) {
      result.push({ type: mark.type, start: mark.start, end: mark.end });
      continue;
    }
    if (mark.start >= end) {
      const nextStart = mark.start + delta;
      const nextEnd = mark.end + delta;
      if (nextEnd > nextStart) {
        result.push({ type: mark.type, start: nextStart, end: nextEnd });
      }
      continue;
    }

    // The mark overlaps the replaced range.
    if (mark.start < start) {
      result.push({ type: mark.type, start: mark.start, end: start });
    }
    if (mark.end > end) {
      result.push({
        type: mark.type,
        start: end + delta,
        end: mark.end + delta,
      });
    }
    if (inherited.has(mark.type)) {
      result.push({
        type: mark.type,
        start,
        end: start + insertedLength,
      });
    }
  }

  for (const type of inherited) {
    // Marks that ended exactly at the insertion point (or started there and
    // were shifted) also continue over the inserted text.
    result.push({ type, start, end: start + insertedLength });
  }

  const limit = Math.max(0, maxMarkEnd(marks, end) + delta);
  return normalizeMarks(result, limit);
}

/** Computes the minimal edit between two texts using common prefix/suffix. */
export function diffTextEdit(
  previousText: string,
  nextText: string,
): { start: number; end: number; insertedLength: number } {
  const previousLength = previousText.length;
  const nextLength = nextText.length;
  const maxPrefix = Math.min(previousLength, nextLength);

  let prefix = 0;
  while (
    prefix < maxPrefix &&
    previousText.charCodeAt(prefix) === nextText.charCodeAt(prefix)
  ) {
    prefix += 1;
  }

  const maxSuffix = Math.min(previousLength - prefix, nextLength - prefix);
  let suffix = 0;
  while (
    suffix < maxSuffix &&
    previousText.charCodeAt(previousLength - 1 - suffix) ===
      nextText.charCodeAt(nextLength - 1 - suffix)
  ) {
    suffix += 1;
  }

  return {
    start: prefix,
    end: previousLength - suffix,
    insertedLength: nextLength - prefix - suffix,
  };
}

/**
 * Adjusts marks after a text change (typing, deleting, autocorrect, IME)
 * without needing the DOM event details. Estimates the edit with a common
 * prefix/suffix diff; the editor uses exact offsets when available.
 */
export function reconcileMarksAfterTextChange(
  marks: readonly TextMark[],
  previousText: string,
  nextText: string,
  options: {
    inheritFormatting?: boolean;
    insertedMarkTypes?: readonly TextMarkType[];
  } = {},
): TextMark[] {
  const edit = diffTextEdit(previousText, nextText);
  return applyMarksForEdit(marks, {
    ...edit,
    inheritFormatting: options.inheritFormatting ?? true,
    insertedMarkTypes: options.insertedMarkTypes,
  });
}

/**
 * Splits the note into contiguous segments with the exact set of active marks
 * so the UI can render styled spans without ever generating HTML strings.
 */
export function buildTextSegments(
  content: string,
  marks: readonly TextMark[],
): TextSegment[] {
  if (content.length === 0) return [];
  const normalized = normalizeMarks(marks, content.length);
  const boundaries = new Set<number>([0, content.length]);
  for (const mark of normalized) {
    boundaries.add(mark.start);
    boundaries.add(mark.end);
  }
  const points = [...boundaries].sort((a, b) => a - b);
  const segments: TextSegment[] = [];

  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index];
    const end = points[index + 1];
    if (end <= start) continue;
    const active = TEXT_MARK_TYPES.filter((type) =>
      normalized.some(
        (mark) => mark.type === type && mark.start <= start && mark.end >= end,
      ),
    );
    const previous = segments[segments.length - 1];
    const text = content.slice(start, end);
    if (
      previous &&
      previous.marks.length === active.length &&
      previous.marks.every((type, position) => type === active[position])
    ) {
      previous.text += text;
    } else {
      segments.push({ text, marks: active });
    }
  }

  return segments;
}

/** Marks that overlap `[start, end)`, shifted so the slice starts at 0. */
export function sliceMarks(
  marks: readonly TextMark[],
  start: number,
  end: number,
): TextMark[] {
  const rangeStart = Math.max(0, Math.floor(start));
  const rangeEnd = Math.max(rangeStart, Math.floor(end));
  const sliced: TextMark[] = [];
  for (const mark of marks) {
    if (!isTextMarkType(mark.type)) continue;
    const nextStart = Math.max(mark.start, rangeStart);
    const nextEnd = Math.min(mark.end, rangeEnd);
    if (nextEnd <= nextStart) continue;
    sliced.push({
      type: mark.type,
      start: nextStart - rangeStart,
      end: nextEnd - rangeStart,
    });
  }
  return normalizeMarks(sliced, rangeEnd - rangeStart);
}

/* -------------------------------------------------------------------------- */
/*              Paragraph indent, optional bullets, and checklists            */
/* -------------------------------------------------------------------------- */

/** Visible bullet stored in the plain-text body when the format menu asks for it. */
export const PARAGRAPH_BULLET_PREFIX = "• ";
/** Unchecked checklist prefix stored in the plain-text body. */
export const PARAGRAPH_CHECKLIST_UNCHECKED_PREFIX = "☐ ";
/** Checked checklist prefix stored in the plain-text body. */
export const PARAGRAPH_CHECKLIST_CHECKED_PREFIX = "☑ ";
/** One indent level stored as a leading tab on the paragraph. */
export const PARAGRAPH_INDENT = "\t";
export const MAX_PARAGRAPH_INDENT = 8;

export interface ParagraphSpan {
  index: number;
  /** Inclusive offset of the paragraph start. */
  start: number;
  /** Exclusive offset of the paragraph end, not including the newline. */
  end: number;
}

export interface ParagraphTabEdit {
  content: string;
  marks: TextMark[];
  start: number;
  end: number;
  /** True when every affected paragraph is tabulated after the edit. */
  active: boolean;
}

/** Splits the note into paragraphs. A trailing newline yields a final empty paragraph. */
export function splitParagraphs(content: string): ParagraphSpan[] {
  const paragraphs: ParagraphSpan[] = [];
  let start = 0;
  let index = 0;
  for (let offset = 0; offset <= content.length; offset += 1) {
    if (offset === content.length || content.charCodeAt(offset) === 10) {
      paragraphs.push({ index, start, end: offset });
      index += 1;
      start = offset + 1;
    }
  }
  return paragraphs;
}

export function paragraphIndentLength(paragraph: string): number {
  let length = 0;
  while (paragraph.charAt(length) === PARAGRAPH_INDENT) length += 1;
  return length;
}

export function paragraphBulletPrefixLength(paragraph: string): number {
  const rest = paragraph.slice(paragraphIndentLength(paragraph));
  if (rest.startsWith(PARAGRAPH_BULLET_PREFIX)) {
    return PARAGRAPH_BULLET_PREFIX.length;
  }
  if (rest === "•") return 1;
  return 0;
}

export function paragraphHasBullet(paragraph: string): boolean {
  return paragraphBulletPrefixLength(paragraph) > 0;
}

export function paragraphChecklistPrefixLength(paragraph: string): number {
  const rest = paragraph.slice(paragraphIndentLength(paragraph));
  if (
    rest.startsWith(PARAGRAPH_CHECKLIST_UNCHECKED_PREFIX) ||
    rest.startsWith(PARAGRAPH_CHECKLIST_CHECKED_PREFIX)
  ) {
    return PARAGRAPH_CHECKLIST_UNCHECKED_PREFIX.length;
  }
  if (rest === "☐" || rest === "☑") return 1;
  return 0;
}

export function paragraphHasChecklist(paragraph: string): boolean {
  return paragraphChecklistPrefixLength(paragraph) > 0;
}

export function paragraphChecklistChecked(paragraph: string): boolean {
  const rest = paragraph.slice(paragraphIndentLength(paragraph));
  return rest.startsWith("☑");
}

export function paragraphChecklistPrefix(paragraph: string): string {
  const indent = paragraphIndentLength(paragraph);
  const length = paragraphChecklistPrefixLength(paragraph);
  return length === 0 ? "" : paragraph.slice(indent, indent + length);
}

export function paragraphListPrefixLength(paragraph: string): number {
  return (
    paragraphBulletPrefixLength(paragraph) ||
    paragraphChecklistPrefixLength(paragraph)
  );
}

export function paragraphTabPrefixLength(paragraph: string): number {
  return paragraphIndentLength(paragraph) + paragraphListPrefixLength(paragraph);
}

/** True when any paragraph uses a checklist prefix the editor renders as a box. */
export function contentHasChecklist(content: string): boolean {
  return content
    .split("\n")
    .some((line) => paragraphChecklistPrefixLength(line) > 0);
}

export function stripParagraphTab(paragraph: string): string {
  return paragraph.slice(paragraphTabPrefixLength(paragraph));
}

/**
 * True when the body contains text beyond whitespace, indent tabs, bullets
 * and checklist prefixes. A draft made only of those prefixes stays ephemeral.
 */
export function hasSubstantiveNoteText(content: string): boolean {
  return content
    .split("\n")
    .some((line) => stripParagraphTab(line).trim().length > 0);
}

function paragraphIndexAtOffset(
  paragraphs: readonly ParagraphSpan[],
  offset: number,
): number {
  const position = Math.max(0, Math.floor(offset));
  for (const paragraph of paragraphs) {
    if (position >= paragraph.start && position <= paragraph.end) {
      return paragraph.index;
    }
  }
  return Math.max(0, paragraphs.length - 1);
}

/**
 * Paragraphs touched by a selection. A collapsed caret affects only its own
 * paragraph. A range affects every paragraph it overlaps, never a neighbour
 * that only shares the boundary newline.
 */
export function paragraphIndexesInRange(
  content: string,
  start: number,
  end: number,
): number[] {
  const paragraphs = splitParagraphs(content);
  const rangeStart = Math.max(0, Math.min(Math.floor(start), content.length));
  const rangeEnd = Math.max(
    rangeStart,
    Math.min(Math.floor(end), content.length),
  );

  if (rangeStart === rangeEnd) {
    return [paragraphIndexAtOffset(paragraphs, rangeStart)];
  }

  return paragraphs
    .filter((paragraph) => {
      if (paragraph.start === paragraph.end) {
        return rangeStart <= paragraph.start && rangeEnd > paragraph.start;
      }
      return paragraph.end > rangeStart && paragraph.start < rangeEnd;
    })
    .map((paragraph) => paragraph.index);
}

export function paragraphBulletsActive(
  content: string,
  start: number,
  end: number,
): boolean {
  const indexes = paragraphIndexesInRange(content, start, end);
  if (indexes.length === 0) return false;
  const lines = content.split("\n");
  return indexes.every((index) => paragraphHasBullet(lines[index] ?? ""));
}

export function paragraphChecklistsActive(
  content: string,
  start: number,
  end: number,
): boolean {
  const indexes = paragraphIndexesInRange(content, start, end);
  if (indexes.length === 0) return false;
  const lines = content.split("\n");
  return indexes.every((index) => paragraphHasChecklist(lines[index] ?? ""));
}

function shiftOffsetForEdit(
  offset: number,
  editStart: number,
  removed: number,
  inserted: number,
): number {
  if (offset < editStart) return offset;
  if (removed === 0) return offset + inserted;
  if (offset <= editStart + removed) return editStart + inserted;
  return offset - removed + inserted;
}

function applyParagraphPrefixEdit(
  content: string,
  marks: readonly TextMark[],
  editStart: number,
  removed: number,
  insertedText: string,
  selectionStart: number,
  selectionEnd: number,
): {
  content: string;
  marks: TextMark[];
  start: number;
  end: number;
} {
  const nextContent =
    content.slice(0, editStart) +
    insertedText +
    content.slice(editStart + removed);
  const nextMarks = applyMarksForEdit(marks, {
    start: editStart,
    end: editStart + removed,
    insertedLength: insertedText.length,
    inheritFormatting: false,
  });
  return {
    content: nextContent,
    marks: nextMarks,
    start: shiftOffsetForEdit(
      selectionStart,
      editStart,
      removed,
      insertedText.length,
    ),
    end: shiftOffsetForEdit(
      selectionEnd,
      editStart,
      removed,
      insertedText.length,
    ),
  };
}

function applyParagraphEdits(
  content: string,
  marks: readonly TextMark[],
  start: number,
  end: number,
  editLine: (line: string) => { removed: number; inserted: string } | null,
): ParagraphTabEdit {
  const indexes = paragraphIndexesInRange(content, start, end);
  let nextContent = content;
  let nextMarks = normalizeMarks(marks, content.length);
  let nextStart = start;
  let nextEnd = end;

  for (const index of [...indexes].reverse()) {
    const paragraph = splitParagraphs(nextContent)[index];
    if (!paragraph) continue;
    const line = nextContent.slice(paragraph.start, paragraph.end);
    const edit = editLine(line);
    if (!edit) continue;
    const edited = applyParagraphPrefixEdit(
      nextContent,
      nextMarks,
      paragraph.start,
      edit.removed,
      edit.inserted,
      nextStart,
      nextEnd,
    );
    nextContent = edited.content;
    nextMarks = edited.marks;
    nextStart = edited.start;
    nextEnd = edited.end;
  }

  return {
    content: nextContent,
    marks: nextMarks,
    start: nextStart,
    end: nextEnd,
    active: false,
  };
}

/**
 * Adds or removes a bullet on each affected paragraph. Indent tabs stay in
 * place. Two selected paragraphs become two independent bullets. A checklist
 * on the same line is replaced by the bullet.
 */
export function setParagraphBullets(
  content: string,
  marks: readonly TextMark[],
  start: number,
  end: number,
  enabled: boolean,
): ParagraphTabEdit {
  const rewritten = applyParagraphEdits(content, marks, start, end, (line) => {
    const indent = paragraphIndentLength(line);
    const bulletLength = paragraphBulletPrefixLength(line);
    const listLength = paragraphListPrefixLength(line);
    if (enabled && bulletLength === 0) {
      return {
        removed: indent + listLength,
        inserted: `${PARAGRAPH_INDENT.repeat(indent)}${PARAGRAPH_BULLET_PREFIX}`,
      };
    }
    if (!enabled && bulletLength > 0) {
      return {
        removed: indent + bulletLength,
        inserted: PARAGRAPH_INDENT.repeat(indent),
      };
    }
    return null;
  });

  return { ...rewritten, active: enabled };
}

/**
 * Toggles a bullet on each affected paragraph. A mixed selection bullets
 * every paragraph; a fully bulleted selection clears those dots.
 */
export function toggleParagraphBullets(
  content: string,
  marks: readonly TextMark[],
  start: number,
  end: number,
): ParagraphTabEdit {
  return setParagraphBullets(
    content,
    marks,
    start,
    end,
    !paragraphBulletsActive(content, start, end),
  );
}

/**
 * Adds or removes a checklist on each affected paragraph. Indent tabs stay in
 * place. New items start unchecked. A bullet on the same line is replaced by
 * the checklist.
 */
export function setParagraphChecklists(
  content: string,
  marks: readonly TextMark[],
  start: number,
  end: number,
  enabled: boolean,
): ParagraphTabEdit {
  const rewritten = applyParagraphEdits(content, marks, start, end, (line) => {
    const indent = paragraphIndentLength(line);
    const checklistLength = paragraphChecklistPrefixLength(line);
    const listLength = paragraphListPrefixLength(line);
    if (enabled && checklistLength === 0) {
      return {
        removed: indent + listLength,
        inserted: `${PARAGRAPH_INDENT.repeat(indent)}${PARAGRAPH_CHECKLIST_UNCHECKED_PREFIX}`,
      };
    }
    if (!enabled && checklistLength > 0) {
      return {
        removed: indent + checklistLength,
        inserted: PARAGRAPH_INDENT.repeat(indent),
      };
    }
    return null;
  });

  return { ...rewritten, active: enabled };
}

/**
 * Toggles a checklist on each affected paragraph. A mixed selection checks
 * every paragraph; a fully checklisted selection clears those boxes.
 */
export function toggleParagraphChecklists(
  content: string,
  marks: readonly TextMark[],
  start: number,
  end: number,
): ParagraphTabEdit {
  return setParagraphChecklists(
    content,
    marks,
    start,
    end,
    !paragraphChecklistsActive(content, start, end),
  );
}

/**
 * Flips the checklist on the paragraph at `offset` between unchecked and
 * checked. Returns null when that paragraph is not a checklist.
 */
export function toggleParagraphChecklistChecked(
  content: string,
  marks: readonly TextMark[],
  offset: number,
  selectionStart = offset,
  selectionEnd = offset,
): ParagraphTabEdit | null {
  const paragraphs = splitParagraphs(content);
  const index = paragraphIndexAtOffset(paragraphs, offset);
  const paragraph = paragraphs[index];
  if (!paragraph) return null;
  const line = content.slice(paragraph.start, paragraph.end);
  const indent = paragraphIndentLength(line);
  const checklistLength = paragraphChecklistPrefixLength(line);
  if (checklistLength === 0) return null;

  const checked = paragraphChecklistChecked(line);
  const nextPrefix =
    checklistLength === 1
      ? checked
        ? "☐"
        : "☑"
      : checked
        ? PARAGRAPH_CHECKLIST_UNCHECKED_PREFIX
        : PARAGRAPH_CHECKLIST_CHECKED_PREFIX;
  const edited = applyParagraphPrefixEdit(
    content,
    marks,
    paragraph.start + indent,
    checklistLength,
    nextPrefix,
    selectionStart,
    selectionEnd,
  );
  return { ...edited, active: !checked };
}

/** Indents each affected paragraph by one leading tab, without adding bullets. */
export function indentParagraphs(
  content: string,
  marks: readonly TextMark[],
  start: number,
  end: number,
): ParagraphTabEdit {
  const result = applyParagraphEdits(content, marks, start, end, (line) => {
    if (paragraphIndentLength(line) >= MAX_PARAGRAPH_INDENT) return null;
    return { removed: 0, inserted: PARAGRAPH_INDENT };
  });
  return {
    ...result,
    active: paragraphIndexesInRange(
      result.content,
      result.start,
      result.end,
    ).every(
      (index) =>
        paragraphIndentLength(result.content.split("\n")[index] ?? "") > 0,
    ),
  };
}

/** Removes one leading indent tab from each affected paragraph. */
export function outdentParagraphs(
  content: string,
  marks: readonly TextMark[],
  start: number,
  end: number,
): ParagraphTabEdit {
  const result = applyParagraphEdits(content, marks, start, end, (line) => {
    if (paragraphIndentLength(line) === 0) return null;
    return { removed: 1, inserted: "" };
  });
  return {
    ...result,
    active: paragraphIndexesInRange(
      result.content,
      result.start,
      result.end,
    ).some(
      (index) =>
        paragraphIndentLength(result.content.split("\n")[index] ?? "") > 0,
    ),
  };
}

function paragraphPrefixForContinuation(line: string): string {
  const indent = PARAGRAPH_INDENT.repeat(paragraphIndentLength(line));
  if (paragraphHasBullet(line)) return `${indent}${PARAGRAPH_BULLET_PREFIX}`;
  if (paragraphHasChecklist(line)) {
    return `${indent}${PARAGRAPH_CHECKLIST_UNCHECKED_PREFIX}`;
  }
  return indent;
}

/**
 * Enter on an indented, bulleted, or checklist paragraph continues that
 * prefix. A checked item continues as unchecked. Enter on an empty prefixed
 * paragraph clears the prefix and leaves a blank line.
 */
export function continueParagraphPrefixOnEnter(
  content: string,
  marks: readonly TextMark[],
  caret: number,
): ParagraphTabEdit | null {
  const paragraphs = splitParagraphs(content);
  const index = paragraphIndexAtOffset(paragraphs, caret);
  const paragraph = paragraphs[index];
  if (!paragraph) return null;
  const line = content.slice(paragraph.start, paragraph.end);
  const prefix = paragraphPrefixForContinuation(line);
  if (!prefix) return null;

  if (stripParagraphTab(line).trim().length === 0) {
    const edited = applyParagraphPrefixEdit(
      content,
      marks,
      paragraph.start,
      paragraphTabPrefixLength(line),
      "",
      caret,
      caret,
    );
    return { ...edited, active: false };
  }

  const edited = applyParagraphPrefixEdit(
    content,
    marks,
    caret,
    0,
    `\n${prefix}`,
    caret,
    caret,
  );
  return {
    ...edited,
    start: edited.start,
    end: edited.start,
    active: true,
  };
}

/**
 * Backspace immediately after a bullet or checklist removes that prefix.
 * Backspace at the start of the remaining text on an indented paragraph
 * removes one tab.
 */
export function removeParagraphPrefixOnBackspace(
  content: string,
  marks: readonly TextMark[],
  caret: number,
): ParagraphTabEdit | null {
  const paragraphs = splitParagraphs(content);
  const index = paragraphIndexAtOffset(paragraphs, caret);
  const paragraph = paragraphs[index];
  if (!paragraph) return null;
  const line = content.slice(paragraph.start, paragraph.end);
  const indent = paragraphIndentLength(line);
  const listLength = paragraphListPrefixLength(line);

  if (listLength > 0 && caret === paragraph.start + indent + listLength) {
    const edited = applyParagraphPrefixEdit(
      content,
      marks,
      paragraph.start + indent,
      listLength,
      "",
      caret,
      caret,
    );
    return { ...edited, active: false };
  }

  if (
    listLength === 0 &&
    indent > 0 &&
    caret === paragraph.start + indent
  ) {
    const edited = applyParagraphPrefixEdit(
      content,
      marks,
      paragraph.start,
      1,
      "",
      caret,
      caret,
    );
    return { ...edited, active: indent > 1 };
  }

  return null;
}
