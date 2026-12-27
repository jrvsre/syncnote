# 0020 — Última actividad solo en el perfil de cuenta

- **Estado:** aceptada
- **Fecha:** 2026-12-26

## Contexto

La actividad por día en `users/{uid}/activity` y el perfil en
`users/{uid}/meta` duplicaban `lastActiveAt`. El uso general de la app ya
se ve en las métricas de Firebase y de Vercel.

## Decisión

La inactividad de 12 meses se mide solo con
`accountProfiles/{uid}.lastActiveAt`. Ya no se crea un documento por día
activo. Si una cuenta todavía tiene el perfil antiguo en `meta`, la
siguiente visita copia `createdAt` y `lastActiveAt` al directorio y borra
`meta` y `activity`.

## Consecuencias

- Hay que republicar `firestore.rules`.
- `users/{uid}` sigue guardando `folders` y `notes`. El documento padre
  puede no tener campos; las notas viven en las subcolecciones.
- `meta` y `activity` pueden borrarse cuando ya no queden documentos.
- El ADR 0018 sigue describiendo qué cuenta como inactividad; deja de
  aplicarse el documento diario.
