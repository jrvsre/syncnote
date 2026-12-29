# 0010 — Pasting code that Slack copies with backticks

- **Status:** accepted
- **Date:** 2026-12-26
- **Extends:** ADR 0009

## Context

On iPhone, Slack can copy a message as plain text and leave the code
between backticks: `` `file.png` ``. The previous paste saw neither HTML nor
markdown, so the note showed the backticks and not the code format.

## Decision

If the clipboard HTML has no marks, and the plain text contains code
between backticks, the note strips those marks and stores the fragment as a
`code` mark. The rest of the text is kept as-is.

## Consequences

- What looks like code in Slack can look the same in the note even if iPhone
  only delivers plain text.
- Pasted text that uses backticks as Slack code is interpreted
  as code, not as literal characters.
