# 0001 — Almacenamiento local-first en modo invitado

- **Estado:** aceptada
- **Fecha:** 2026-12-24

## Contexto

La Fase 1 del producto debe funcionar sin registro, sin servidor de datos y sin
dependencias externas. Aun así, se quieren sentar las bases para migrar a una
cuenta real en la Fase 2 sin perder datos ni rehacer la UI.

## Decisión

Persistir todo en `localStorage` bajo la clave `mynotes:guest:v1` con un
snapshot versionado `{ version: 1, folders, notes }`, en modo invitado con
límites reducidos (1 carpeta, 2 notas). No existe cuenta falsa ni envío de
datos a servidores. El repositorio local expone `dump()`, `bulkInsert()` y
`clear()` para la futura migración.

## Consecuencias

- La app funciona offline y sin backend en Fase 1.
- Las reglas de negocio (límites de invitado, profundidad, capacidad, nombres)
  se validan en el dominio y se revalidan en el repositorio, espejo de las
  futuras Security Rules de Firestore (ver ADR 0004).
- Las preferencias de UI usan claves separadas (`mynotes:theme`,
  `mynotes:sidebar`) para no mezclarlas con el snapshot de datos.
- Los botones de "Crear cuenta" solo abren el modal de invitación; no hay
  autenticación real hasta Fase 2.
- Cambiar la forma del snapshot exige versionar la clave o añadir una
  migración; no se rompe `mynotes:guest:v1` sin plan.
