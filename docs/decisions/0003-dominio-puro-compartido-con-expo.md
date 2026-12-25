# 0003 — Dominio puro compartido con la futura app Expo

- **Estado:** aceptada
- **Fecha:** 2026-12-24

## Contexto

La Fase 4 prevé un monorepo con una app móvil Expo/React Native que debe
compartir las mismas reglas de negocio que la web. Si el dominio dependiera de
React, Next o del navegador, no podría reutilizarse.

## Decisión

Mantener `src/domain/notes.ts` como capa pura y sin efectos secundarios: tipos,
límites (`NOTE_LIMITS`), validadores que devuelven `RuleResult`, queries y
transiciones de estado (`moveNoteInList`, `applyFolderDeletion`). No importa
React, Next, store, data ni APIs del navegador.

## Consecuencias

- Las funciones puras reciben los datos necesarios como parámetros; cuando
  necesitan fecha, la reciben por argumento (`now`) en lugar de llamar a
  `Date.now()` por dentro de la transición.
- Los ids se generan fuera del dominio o con `createClientId()`, que tiene
  fallback si `crypto` no está disponible.
- Los validadores no lanzan excepciones: devuelven `RuleResult`; es el
  repositorio quien convierte un fallo en `DomainRuleError`.
- Toda regla nueva de negocio va aquí con tests unitarios en
  `src/domain/notes.test.ts`, para que web y móvil la compartan.
- No importar nada de `domain` hacia arriba (de `domain` solo se importa, nunca
  al revés).
