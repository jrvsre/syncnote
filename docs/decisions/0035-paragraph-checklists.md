# 0035 — Paragraph checklists with a clickable box

- **Status:** accepted
- **Date:** 2026-12-30

## Context

The format menu already turns each affected paragraph into a `• ` bullet.
Notes also need the same paragraph logic for a checklist: one box per
line, a click to mark the item done, and the item text struck through.

## Decision

The format menu toggles a checklist prefix on each affected paragraph,
after any indent tabs. Unchecked items store `☐ `; checked items store
`☑ `. The editor renders that prefix as a clickable box. Clicking the box
flips the prefix. While an item is checked, the rest of that paragraph is
shown with a line through the text. The strike is a view of the checked
prefix; it is not stored as a `marks` range. The editor draws the box and
keeps the space after it as text, so the caret on a new empty item sits
after that gap, the same way a bullet already leaves space after `• `.
Enter continues an unchecked
box. Enter or Backspace on an empty checklist removes the prefix. A draft
that only contains tabs, bullets, checklist prefixes, and spaces stays
ephemeral. Title and word count ignore the checklist prefix.

The body stays plain text. `firestore.rules` does not need to change.

## Consequences

- The rules live in `src/domain/formatting.ts` (`toggleParagraphChecklists`,
  `toggleParagraphChecklistChecked`, `continueParagraphPrefixOnEnter`,
  `removeParagraphPrefixOnBackspace`) and are tested in
  `formatting.test.ts`.
- A paragraph cannot be a bullet and a checklist at the same time.
  Choosing one list type replaces the other.
