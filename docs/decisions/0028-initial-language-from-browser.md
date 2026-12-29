# 0028 — Initial language from the browser

- **Status:** accepted
- **Date:** 2026-12-28

## Context

ADR 0012 left English as the default language. A first visit
always started in English, even if the browser asked for Spanish.

## Decision

If `mynotes:language` is already `en` or `es`, that preference is kept. If there
is no preference, `navigator.languages` is walked and the first
supported language is used: `es` or `es-*` opens in Spanish; `en` or `en-*` opens in English. If
none match, English is used. Detection is not saved until the
person chooses a language.

## Consequences

- The layout script applies `document.documentElement.lang` before the
  first paint with the same rule.
- `readLanguagePreference()` is the source for the store, toasts, and
  Firebase Auth.
- `LanguageBootstrap` applies the language on pages that do not hydrate the store,
  such as FAQ.
- Public site metadata stays in English.
