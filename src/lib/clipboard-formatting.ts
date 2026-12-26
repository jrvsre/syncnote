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

function marksFromAttributes(
  tag: string,
  attrs: Record<string, string>,
): TextMarkType[] {
  const marks = new Set<TextMarkType>();
  const tagMark = MARK_TAGS[tag];
  if (tagMark) marks.add(tagMark);
  if (tag === "pre") marks.add("code");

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

interface OpenTag {
  tag: string;
  marks: TextMarkType[];
  skip: boolean;
  block: boolean;
}

function parseAttributes(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const pattern = /([^\s=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source))) {
    attrs[match[1].toLowerCase()] = decodeEntities(
      match[2] ?? match[3] ?? match[4] ?? "",
    );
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

    const tagEnd = html.indexOf(">", nextTag + 1);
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
    const block = BLOCK_TAGS.has(tag);

    if (tag === "br") {
      if (skipDepth === 0) {
        content += "\n";
        trailingBlockBreak = false;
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
      marks: skip ? [] : marksFromAttributes(tag, attrs),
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

/** Prefer formatted HTML when it produced text; otherwise keep plain text. */
export function readClipboardPayload(
  html: string,
  plain: string,
): ClipboardPayload {
  const parsed = parseClipboardHtml(html);
  if (parsed && parsed.content) return parsed;
  return {
    content: plain.replace(/\r\n?/g, "\n").replace(/\u0000/g, ""),
    marks: [],
  };
}
