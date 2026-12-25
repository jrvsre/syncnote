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
