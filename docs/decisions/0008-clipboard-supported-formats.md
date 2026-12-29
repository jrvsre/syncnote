# 0008 — Clipboard with the supported formats

- **Status:** accepted
- **Date:** 2026-12-26
- **Replaces:** the `text/plain`-only clipboard rule from ADR 0005

## Context

ADR 0005 left copy, cut, and paste as plain text so styles would not
leave the editor. In practice, what the note showed did not match what
appeared in Slack, and the formatting Slack did show did not come back into the note.

## Decision

Copy and cut write `text/plain` and semantic `text/html` with the formats
the note already supports: bold, italic, underline, highlight, and code. Paste
reads that HTML, or equivalent styles such as `<code>` and a monospace font,
and converts it into plain text plus `marks`. If there is no usable HTML,
plain text is pasted without formatting.

Clipboard HTML is not stored and is not inserted into the note DOM.
Theme colors do not travel in the copy.

## Consequences

- What looks formatted in the note can look the same in Slack, and code or
  other supported formats that come from Slack can look the same in the note.
- The conversion lives in `src/lib/clipboard-formatting.ts` and is tested in
  `clipboard-formatting.test.ts`.
- A format the note does not support, such as a link or an arbitrary color, is not
  converted into a new mark.
