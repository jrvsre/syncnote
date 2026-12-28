# 0028 — Idioma inicial según el navegador

- **Estado:** aceptada
- **Fecha:** 2026-12-28

## Contexto

El ADR 0012 dejó el inglés como idioma por defecto. Una primera visita
siempre arrancaba en inglés, aunque el navegador pidiera español.

## Decisión

Si `mynotes:language` ya es `en` o `es`, esa preferencia se mantiene. Si no
hay preferencia, se recorre `navigator.languages` y se usa el primer idioma
soportado: `es` o `es-*` abre en español; `en` o `en-*` abre en inglés. Si
ninguno coincide, se usa inglés. La detección no se guarda hasta que la
persona elige un idioma.

## Consecuencias

- El script del layout aplica `document.documentElement.lang` antes del
  primer pintado con la misma regla.
- `readLanguagePreference()` es la fuente para el store, los toasts y
  Firebase Auth.
- `LanguageBootstrap` aplica el idioma en páginas que no hidratan el store,
  como Preguntas.
- Los metadatos públicos del sitio siguen en inglés.
