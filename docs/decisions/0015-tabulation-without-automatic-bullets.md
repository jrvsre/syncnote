# 0015 — Indentation without automatic bullets

- **Status:** accepted
- **Date:** 2026-12-26
- **Replaces:** 0007

## Context

ADR 0007 joined two different actions: `Tab` / `Shift+Tab` and the
format button inserted or removed the `• ` prefix on every paragraph. That made
indenting text always produce a bulleted list.

## Decision

`Tab` and the indent button indent the paragraph with a tab (`\t`) at the
start of each affected line, without adding bullets. `Shift+Tab` removes one indent
level. The `• ` bullets appear only when the user chooses them in the
format menu. On mobile the new indent button has the same effect
as `Tab`. Indentation and bullets are stored in the note’s plain text;
they can be combined (`\t• text`). Enter continues the prefix of the current
line; Enter or Backspace on an empty prefix removes it. A draft that
only contains tabs, bullets, and spaces stays ephemeral.

Older notes that already have `• ` keep those bullets as a list.

## Consequences

- The rules live in `src/domain/formatting.ts` (`indentParagraphs`,
  `outdentParagraphs`, `toggleParagraphBullets`,
  `continueParagraphPrefixOnEnter`, `removeParagraphPrefixOnBackspace`) and
  are tested in `formatting.test.ts`.
- The title and word count ignore leading tabs and the
  `• ` prefix.
- The body stays plain text; `firestore.rules` does not need to change.
