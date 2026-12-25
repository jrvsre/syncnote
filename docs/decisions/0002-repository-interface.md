# 0002 — Interfaz `NotesRepository` como contrato de persistencia

- **Estado:** aceptada
- **Fecha:** 2026-12-24

## Contexto

En la Fase 2 se añadirá `FirebaseRepository` (Cloud Firestore + Firebase Auth,
ver ADR 0004). La UI y las reglas de dominio no deberían cambiar cuando se
sustituya el origen de datos.

## Decisión

Definir `NotesRepository` en `src/data/notes-repository.ts` como único contrato
de persistencia (`getFolders`, `createFolder`, `renameFolder`, `deleteFolder`,
`getNotes`, `saveNote`, `deleteNote`). `LocalGuestRepository` es la
implementación de la Fase 1 y `FirebaseRepository` será la de la Fase 2. Las
violaciones de reglas se comunican lanzando `DomainRuleError` con un
`RuleErrorCode`.

## Consecuencias

- El store y la UI trabajan contra el contrato, no contra `localStorage`.
- Todas las implementaciones son asíncronas desde el inicio, aunque la local
  sea síncrona por dentro.
- `saveNote` inserta o actualiza según `id`; las consultas devuelven copias para
  evitar mutaciones accidentales.
- **Deuda aceptada en Fase 1:** `notes-store.ts` instancia
  `getLocalGuestRepository()` directamente en lugar de recibir el repositorio
  por inyección. Al añadir la segunda implementación, inyectar el repositorio
  sin cambiar la UI.
- Cada implementación nueva debe pasar una suite de contrato común (mismos
  casos: límites, errores, persistencia y migración).
- En Fase 2 las reglas del repositorio deben reflejarse en las Security Rules
  de Firestore para que la validación no dependa solo del cliente.
