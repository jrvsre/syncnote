# 0014 — Cool palette aligned with the logo

- **Status:** accepted
- **Date:** 2026-12-26

## Context

The SyncNote icon changed from an orange pen to a blue mark (`#2660EA`)
with green sync arrows (`#13B784`). The interface still used
warm paper and a terracotta accent, so the logo and the buttons no longer
matched. SyncNote is a notebook for writing without distractions, with
light/dark mode and cloud sync: it needs calm neutrals, a single
accent for actions, and a green reserved for saved states.

## Decision

Adopt a cool paper/slate palette, with the logo blue as the
primary accent and the sync green only for confirmations:

- Light: canvas `#F6F8FB`, panel `#EEF2F7`, ink `#1B2433`, solid accent
  `#2660EA`.
- Dark: canvas `#12151C` (no pure black), panel `#0E1117`, ink `#E8EDF5`,
  the same solid blue `#2660EA` with white text.
- `text-success` (`#0A7556` / `#3DDBA8`) marks “Saved” and success
  toasts.

Tokens stay in `src/app/globals.css`. Inline highlight stays
functional (yellow in light mode, mint in dark mode) and does not use the brand accent.

## Consequences

- Buttons, FAB, focus, selection, and active states use the logo blue.
- Green does not compete with primary actions.
- The layout `themeColor` uses the new light and dark canvases.
