# 0009 — Pasting formatting that arrives from Slack

- **Status:** accepted
- **Date:** 2026-12-26
- **Extends:** ADR 0008

## Context

ADR 0008 left copy and paste with semantic HTML. Copying from the note to Slack
kept the code, but bringing the same fragment back from Slack arrived in the note
as plain text. Slack does not always copy `<code>`: it also uses
`c-mrkdwn__code`, `data-stringify-type="code"`, and, in some clients, markdown
with backticks. On iPhone the paste event may expose only plain
text even if the clipboard still has the formatting.

## Decision

On paste, those Slack marks are read and, if the HTML has no formatting, the
clipboard markdown when it describes the same visible text. If the event
does not deliver marks, the browser may insert the native paste and the editor
recovers bold, italic, underline, highlight, and code from that DOM. The note
still stores only plain text and `marks`.

## Consequences

- What Slack shows as code, bold, or another supported format can
  look the same when pasted into the note.
- Pasted HTML is not stored. After recovering the marks, the editor returns to
  its own spans.
- A clipboard that only contains plain text, with no HTML, markdown, or rich
  paste, still arrives unformatted.
