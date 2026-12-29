# 0012 — Account limits, trash, language, and settings

- **Status:** accepted
- **Date:** 2026-12-26

## Context

Guest and account quotas needed a bound, and theme and language needed to
move into a settings menu. The default language becomes English.

## Decision

- Guest: 1 folder, 2 active notes, 2 notes in the trash.
- Account: 3 folders, 3 notes per folder, 5 notes in the trash.
- If the trash is full, another note is not moved and the limit dialog is
  shown. The same quota applies when deleting a folder with notes: every
  note that would enter counts. Restore also respects the active quotas.
- Theme and language live in Settings. The default language is English;
  Spanish is also supported. The preference is saved in `mynotes:language`.
- On phones, the editor bar shows undo and redo buttons.

## Consequences

- `NOTE_LIMITS` and the validators in `src/domain/notes.ts` are the source of
  truth; repositories revalidate the trash quota on delete.
- UI text comes from `src/lib/i18n.ts`.
