/**
 * Clipboard interchange for the formats the editor already supports.
 *
 * The note body stays plain text. Copy writes semantic HTML so Slack and the
 * editor can see the same bold, italic, underline, highlight and code. Paste
 * reads that HTML (or equivalent tags and styles) back into `marks`. The HTML
 * is never stored and never inserted into the note DOM.
 */

import {
  buildTextSegments,
  normalizeMarks,
  sliceMarks,
} from "@/domain/formatting";
import type { TextMark, TextMarkType } from "@/domain/formatting";

export interface ClipboardPayload {
  content: string;
  marks: TextMark[];
}

const VOID_TAGS = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);

const BLOCK_TAGS = new Set([
  "address",
  "article",
  "aside",
  "blockquote",
  "div",
  "dl",
  "fieldset",
  "figcaption",
  "figure",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "header",
  "hr",
  "li",
  "main",
  "nav",
  "ol",
  "p",
  "pre",
  "section",
  "table",
  "tr",
  "ul",
]);

const SKIP_TAGS = new Set(["script", "style", "noscript", "template", "svg"]);

const MARK_TAGS: Record<string, TextMarkType> = {
  b: "bold",
  strong: "bold",
  i: "italic",
  em: "italic",
  u: "underline",
  mark: "highlight",
  code: "code",
  kbd: "code",
  samp: "code",
};

const CLASS_MARKS: Record<string, TextMarkType> = {
  "note-bold": "bold",
  "note-italic": "italic",
  "note-underline": "underline",
  "note-highlight": "highlight",
  "note-code": "code",
  "c-mrkdwn__code": "code",
  "c-mrkdwn__pre": "code",
};

const STRINGIFY_MARKS: Record<string, TextMarkType> = {
  bold: "bold",
  italic: "italic",
  underline: "underline",
  code: "code",
  pre: "code",
  "code-block": "code",
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wrapMarks(text: string, marks: readonly TextMarkType[]): string {
  let html = escapeHtml(text).replace(/\n/g, "<br>");
  if (marks.includes("code")) html = `<code>${html}</code>`;
  if (marks.includes("highlight")) html = `<mark>${html}</mark>`;
  if (marks.includes("underline")) html = `<u>${html}</u>`;
  if (marks.includes("italic")) html = `<i>${html}</i>`;
  if (marks.includes("bold")) html = `<b>${html}</b>`;
  return html;
}

/** Semantic HTML for a note slice. Safe to place on the clipboard, never stored. */
export function serializeClipboardHtml(
  content: string,
  marks: readonly TextMark[],
): string {
  if (!content) return "";
  return buildTextSegments(content, marks)
    .map((segment) => wrapMarks(segment.text, segment.marks))
    .join("");
}

export function clipboardPayloadForRange(
  content: string,
  marks: readonly TextMark[],
  start: number,
  end: number,
): ClipboardPayload {
  const rangeStart = Math.max(0, Math.min(Math.floor(start), content.length));
  const rangeEnd = Math.max(rangeStart, Math.min(Math.floor(end), content.length));
  const sliced = content.slice(rangeStart, rangeEnd);
  return {
    content: sliced,
    marks: sliceMarks(marks, rangeStart, rangeEnd),
  };
}

function decodeEntities(text: string): string {
  return text.replace(
    /&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos|nbsp);/g,
    (entity, body: string) => {
      if (body === "amp") return "&";
      if (body === "lt") return "<";
      if (body === "gt") return ">";
      if (body === "quot") return '"';
      if (body === "apos") return "'";
      if (body === "nbsp") return " ";
      const code =
        body[1] === "x" || body[1] === "X"
          ? Number.parseInt(body.slice(2), 16)
          : Number.parseInt(body.slice(1), 10);
      if (!Number.isFinite(code) || code <= 0) return entity;
      try {
        return String.fromCodePoint(code);
      } catch {
        return entity;
      }
    },
  );
}

function parseStyle(style: string): Map<string, string> {
  const values = new Map<string, string>();
  for (const part of style.split(";")) {
    const split = part.indexOf(":");
    if (split <= 0) continue;
    const key = part.slice(0, split).trim().toLowerCase();
    const value = part.slice(split + 1).trim().toLowerCase();
    if (key) values.set(key, value);
  }
  return values;
}

function isTransparent(color: string): boolean {
  return (
    color === "transparent" ||
    color === "inherit" ||
    color === "initial" ||
    color === "unset" ||
    color === "rgba(0, 0, 0, 0)" ||
    color === "rgba(0,0,0,0)"
  );
}

export function marksFromClipboardAttributes(
  tag: string,
  attrs: Record<string, string>,
): TextMarkType[] {
  const marks = new Set<TextMarkType>();
  const tagMark = MARK_TAGS[tag];
  if (tagMark) marks.add(tagMark);
  if (tag === "pre") marks.add("code");

  const stringifyMark = STRINGIFY_MARKS[attrs["data-stringify-type"] ?? ""];
  if (stringifyMark) marks.add(stringifyMark);

  const className = attrs.class ?? "";
  for (const token of className.split(/\s+/)) {
    const classMark = CLASS_MARKS[token];
    if (classMark) marks.add(classMark);
  }

  const style = parseStyle(attrs.style ?? "");
  const weight = style.get("font-weight") ?? "";
  if (weight === "bold" || weight === "bolder" || Number(weight) >= 600) {
    marks.add("bold");
  }
  if ((style.get("font-style") ?? "").includes("italic")) marks.add("italic");
  const decoration = `${style.get("text-decoration") ?? ""} ${style.get("text-decoration-line") ?? ""}`;
  if (decoration.includes("underline")) marks.add("underline");
  const family = style.get("font-family") ?? "";
  if (
    family.includes("mono") ||
    family.includes("menlo") ||
    family.includes("consolas") ||
    family.includes("courier")
  ) {
    marks.add("code");
  }
  const background = style.get("background-color") ?? style.get("background") ?? "";
  const computedDump = style.has("caret-color") || style.has("orphans");
  if (
    background &&
    !isTransparent(background) &&
    !computedDump &&
    !marks.has("code") &&
    tag !== "body" &&
    tag !== "html"
  ) {
    marks.add("highlight");
  }

  return [...marks];
}

export function isClipboardParagraphBreak(
  attrs: Record<string, string>,
): boolean {
  if ((attrs["data-stringify-type"] ?? "") === "paragraph-break") return true;
  return (attrs.class ?? "").split(/\s+/).includes("c-mrkdwn__br");
}

interface OpenTag {
  tag: string;
  marks: TextMarkType[];
  skip: boolean;
  block: boolean;
}

function findTagEnd(html: string, start: number): number {
  let quote: '"' | "'" | null = null;
  for (let index = start; index < html.length; index += 1) {
    const char = html[index];
    if (quote) {
      if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }
    if (char === ">") return index;
  }
  return -1;
}

function parseAttributes(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  let index = 0;

  const skipSpace = () => {
    while (index < source.length && /\s/.test(source[index] ?? "")) index += 1;
  };

  while (index < source.length) {
    skipSpace();
    if (index >= source.length) break;
    const nameStart = index;
    while (index < source.length && !/[\s=]/.test(source[index] ?? "")) index += 1;
    const name = source.slice(nameStart, index).toLowerCase();
    if (!name) break;
    skipSpace();
    if (source[index] !== "=") {
      attrs[name] = "";
      continue;
    }
    index += 1;
    skipSpace();
    const quote = source[index];
    if (quote === '"' || quote === "'") {
      index += 1;
      const valueStart = index;
      while (index < source.length && source[index] !== quote) index += 1;
      attrs[name] = decodeEntities(source.slice(valueStart, index));
      if (source[index] === quote) index += 1;
      continue;
    }
    const valueStart = index;
    while (index < source.length && !/\s/.test(source[index] ?? "")) index += 1;
    attrs[name] = decodeEntities(source.slice(valueStart, index));
  }

  return attrs;
}

/**
 * Reads clipboard HTML into plain text plus supported marks. Unknown tags keep
 * their text and drop their styling. Returns null when the HTML has no text.
 */
export function parseClipboardHtml(html: string): ClipboardPayload | null {
  if (!html || !html.trim()) return null;

  const stack: OpenTag[] = [];
  const marks: TextMark[] = [];
  let content = "";
  let skipDepth = 0;
  let index = 0;
  let trailingBlockBreak = false;

  const activeMarks = (): TextMarkType[] => {
    const active = new Set<TextMarkType>();
    for (const frame of stack) {
      for (const mark of frame.marks) active.add(mark);
    }
    return [...active];
  };

  const appendText = (raw: string) => {
    if (skipDepth > 0 || raw.length === 0) return;
    const text = decodeEntities(raw).replace(/\u00a0/g, " ").replace(/\r\n?/g, "\n");
    if (!text) return;
    trailingBlockBreak = false;
    const start = content.length;
    content += text;
    for (const type of activeMarks()) {
      marks.push({ type, start, end: content.length });
    }
  };

  const ensureNewline = () => {
    if (skipDepth > 0) return;
    if (content.length === 0 || content.endsWith("\n")) return;
    content += "\n";
    trailingBlockBreak = true;
  };

  while (index < html.length) {
    const nextTag = html.indexOf("<", index);
    if (nextTag < 0) {
      appendText(html.slice(index));
      break;
    }
    if (nextTag > index) appendText(html.slice(index, nextTag));

    if (html.startsWith("<!--", nextTag)) {
      const end = html.indexOf("-->", nextTag + 4);
      index = end < 0 ? html.length : end + 3;
      continue;
    }

    const tagEnd = findTagEnd(html, nextTag + 1);
    if (tagEnd < 0) {
      appendText(html.slice(nextTag));
      break;
    }

    const rawTag = html.slice(nextTag + 1, tagEnd).trim();
    index = tagEnd + 1;
    if (!rawTag || rawTag.startsWith("!") || rawTag.startsWith("?")) continue;

    const closing = rawTag.startsWith("/");
    const body = closing ? rawTag.slice(1).trim() : rawTag;
    const selfClosing = !closing && body.endsWith("/");
    const nameSource = selfClosing ? body.slice(0, -1).trim() : body;
    const space = nameSource.search(/\s/);
    const tag = (space < 0 ? nameSource : nameSource.slice(0, space)).toLowerCase();
    if (!tag) continue;

    if (closing) {
      for (let cursor = stack.length - 1; cursor >= 0; cursor -= 1) {
        if (stack[cursor].tag !== tag) continue;
        const [frame] = stack.splice(cursor, 1);
        if (frame.skip) skipDepth = Math.max(0, skipDepth - 1);
        if (frame.block) ensureNewline();
        break;
      }
      continue;
    }

    const attrs = parseAttributes(space < 0 ? "" : nameSource.slice(space + 1));
    const skip = SKIP_TAGS.has(tag);
    const paragraphBreak = isClipboardParagraphBreak(attrs);
    const block = BLOCK_TAGS.has(tag);

    if (tag === "br" || paragraphBreak) {
      if (skipDepth === 0) {
        if (paragraphBreak) ensureNewline();
        else {
          content += "\n";
          trailingBlockBreak = false;
        }
      }
      if (paragraphBreak && !(VOID_TAGS.has(tag) || selfClosing)) {
        stack.push({ tag, marks: [], skip: false, block: true });
      }
      continue;
    }

    if (block) ensureNewline();
    if (skip) skipDepth += 1;

    if (VOID_TAGS.has(tag) || selfClosing) {
      if (skip) skipDepth = Math.max(0, skipDepth - 1);
      continue;
    }

    stack.push({
      tag,
      marks: skip ? [] : marksFromClipboardAttributes(tag, attrs),
      skip,
      block,
    });
  }

  const text =
    trailingBlockBreak && content.endsWith("\n") ? content.slice(0, -1) : content;

  if (!text) return null;
  return {
    content: text,
    marks: normalizeMarks(marks, text.length),
  };
}

function normalizePlain(plain: string): string {
  return plain.replace(/\r\n?/g, "\n").replace(/\u0000/g, "");
}

function visibleClipboardText(value: string): string {
  return value.replace(/\u00a0/g, " ").replace(/[ \t]+\n/g, "\n").trim();
}

/**
 * Reads Slack-style markdown into plain text plus supported marks. Markers are
 * removed so the note stores the same words Slack showed, not the markdown.
 */
export function parseClipboardMarkdown(markdown: string): ClipboardPayload | null {
  const source = normalizePlain(markdown);
  if (!source.trim()) return null;

  const marks: TextMark[] = [];
  let content = "";
  let index = 0;

  const push = (text: string, types: readonly TextMarkType[]) => {
    if (!text) return;
    const start = content.length;
    content += text;
    for (const type of types) marks.push({ type, start, end: content.length });
  };

  while (index < source.length) {
    if (source.startsWith("```", index)) {
      const close = source.indexOf("```", index + 3);
      if (close >= 0) {
        let body = source.slice(index + 3, close);
        if (body.startsWith("\n")) body = body.slice(1);
        const newline = body.indexOf("\n");
        if (newline > 0 && /^[a-z0-9_+-]+$/i.test(body.slice(0, newline))) {
          body = body.slice(newline + 1);
        }
        if (body.endsWith("\n")) body = body.slice(0, -1);
        push(body, ["code"]);
        index = close + 3;
        continue;
      }
    }

    if (source[index] === "`") {
      const close = source.indexOf("`", index + 1);
      if (close > index + 1 && !source.slice(index + 1, close).includes("\n")) {
        push(source.slice(index + 1, close), ["code"]);
        index = close + 1;
        continue;
      }
    }

    if (source.startsWith("**", index)) {
      const close = source.indexOf("**", index + 2);
      if (close > index + 2) {
        push(source.slice(index + 2, close), ["bold"]);
        index = close + 2;
        continue;
      }
    }

    if (source[index] === "*" || source[index] === "_") {
      const marker = source[index];
      const close = source.indexOf(marker, index + 1);
      if (
        close > index + 1 &&
        source[index + 1] !== marker &&
        !source.slice(index + 1, close).includes("\n")
      ) {
        push(source.slice(index + 1, close), ["italic"]);
        index = close + 1;
        continue;
      }
    }

    if (source[index] === "[") {
      const labelEnd = source.indexOf("]", index + 1);
      if (labelEnd > index + 1 && source[labelEnd + 1] === "(") {
        const urlEnd = source.indexOf(")", labelEnd + 2);
        if (urlEnd > labelEnd + 2) {
          push(source.slice(index + 1, labelEnd), []);
          index = urlEnd + 1;
          continue;
        }
      }
    }

    push(source[index] ?? "", []);
    index += 1;
  }

  if (!content) return null;
  return { content, marks: normalizeMarks(marks, content.length) };
}

function readClipboardFlavor(data: DataTransfer, type: string): string {
  try {
    return data.getData(type) ?? "";
  } catch {
    return "";
  }
}

/**
 * Slack on iPhone often copies inline code as plain text wrapped in backticks.
 * Only those code markers are interpreted here, so a pasted sentence keeps its
 * other characters.
 */
export function parsePlainTextCodeMarkers(
  plain: string,
): ClipboardPayload | null {
  const source = normalizePlain(plain);
  if (!source.includes("`")) return null;

  const marks: TextMark[] = [];
  let content = "";
  let index = 0;
  let converted = false;

  while (index < source.length) {
    if (source.startsWith("```", index)) {
      const close = source.indexOf("```", index + 3);
      if (close >= 0) {
        let body = source.slice(index + 3, close);
        if (body.startsWith("\n")) body = body.slice(1);
        if (body.endsWith("\n")) body = body.slice(0, -1);
        if (body) {
          const start = content.length;
          content += body;
          marks.push({ type: "code", start, end: content.length });
          converted = true;
        }
        index = close + 3;
        continue;
      }
    }

    if (source[index] === "`") {
      const close = source.indexOf("`", index + 1);
      if (close > index + 1 && !source.slice(index + 1, close).includes("\n")) {
        const start = content.length;
        content += source.slice(index + 1, close);
        marks.push({ type: "code", start, end: content.length });
        converted = true;
        index = close + 1;
        continue;
      }
    }

    content += source[index] ?? "";
    index += 1;
  }

  if (!converted || !content) return null;
  return { content, marks: normalizeMarks(marks, content.length) };
}

/**
 * Prefer HTML marks when the clipboard exposed them. If HTML has the words but
 * not the formats, use Slack markdown when it describes the same visible text.
 * Plain text copied from Slack on iPhone can still carry `code` backticks.
 */
export function readClipboardPayload(
  html: string,
  plain: string,
  markdown = "",
): ClipboardPayload {
  const parsedHtml = parseClipboardHtml(html);
  if (parsedHtml?.marks.length) return parsedHtml;

  const parsedMarkdown = parseClipboardMarkdown(markdown);
  const visiblePlain = normalizePlain(plain);
  if (parsedMarkdown?.marks.length) {
    const visibleHtml = parsedHtml?.content ?? "";
    const markdownMatchesPlain =
      !visiblePlain ||
      visibleClipboardText(parsedMarkdown.content) ===
        visibleClipboardText(visiblePlain);
    const markdownMatchesHtml =
      !visibleHtml ||
      visibleClipboardText(parsedMarkdown.content) ===
        visibleClipboardText(visibleHtml);
    if (markdownMatchesPlain && markdownMatchesHtml) return parsedMarkdown;
  }

  const plainCode = parsePlainTextCodeMarkers(visiblePlain);
  if (plainCode) {
    const visibleHtml = parsedHtml?.content ?? "";
    const htmlAlreadyPlain =
      !visibleHtml ||
      visibleClipboardText(visibleHtml) === visibleClipboardText(visiblePlain) ||
      visibleClipboardText(visibleHtml) ===
        visibleClipboardText(plainCode.content);
    if (htmlAlreadyPlain) return plainCode;
  }

  if (parsedHtml?.content) return parsedHtml;
  return {
    content: visiblePlain,
    marks: [],
  };
}

/** Reads every clipboard flavor a paste event is allowed to expose. */
export function readClipboardData(data: DataTransfer): ClipboardPayload {
  return readClipboardPayload(
    readClipboardFlavor(data, "text/html"),
    readClipboardFlavor(data, "text/plain"),
    readClipboardFlavor(data, "text/markdown") ||
      readClipboardFlavor(data, "text/x-markdown"),
  );
}
