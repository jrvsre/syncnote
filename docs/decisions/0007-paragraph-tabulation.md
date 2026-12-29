# 0007 — Paragraph indentation with one bullet per line

- **Status:** replaced by 0015
- **Date:** 2026-12-25

## Context

The editor needs to indent the caret paragraph or the paragraphs in a
selection. That indentation had to look like one bullet per paragraph: if there are
two paragraphs, two bullets should appear, not a single marker wrapping both.

## Decision

Each indented paragraph stores the `• ` prefix at the start of its line inside the
plain-text `content`. The bullet button, `Tab`, and `Shift+Tab` apply or
remove that prefix on each affected paragraph. An empty paragraph can also
be indented (`• `). Enter on an indented paragraph continues the bullet on the
next line; Enter or Backspace on an empty bullet removes it.

The prefix is part of the text, so copying as `text/plain` keeps the
bullets and no new field or `firestore.rules` change is needed. The title
and word count ignore those prefixes. A draft that only contains
bullets and spaces stays ephemeral.

## Consequences

- The rules live in `src/domain/formatting.ts` (`toggleParagraphTabs`,
  `setParagraphTabs`, `continueParagraphTabOnEnter`,
  `removeParagraphTabOnBackspace`) and are tested in `formatting.test.ts`.
- The clipboard stays `text/plain` only: copying or cutting a note
  with formatting or bullets does not expose HTML.
- A future change of marker or indent levels must update the
  prefix, the title, the word count, and the empty-draft cycle.
