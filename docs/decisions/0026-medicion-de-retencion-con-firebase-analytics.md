# 0026 — Medición de retención con Firebase Analytics

- **Estado:** aceptada
- **Fecha:** 2026-12-27

## Contexto

`accountProfiles/{uid}.lastActiveAt` solo guarda la última visita, y la app
no inicializaba ninguna herramienta de analítica. Hacía falta saber si la
gente vuelve a escribir.

## Decisión

Firebase Analytics se activa en producción cuando existe
`NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID`. `RetentionTracker` envía
`first_note_written`, `sign_up`, `return_note_edit`, `second_device` y
`limit_reached` a través de `AnalyticsService`, inyectado en el backend.

## Consecuencias

- Los eventos solo llevan categorías y números. Nunca se envía contenido de
  notas, nombres de carpetas ni correos. El uid identifica la cuenta entre
  dispositivos.
- La deduplicación vive en `mynotes:retention:v1` del navegador.
- `second_device` es una aproximación: un inicio de sesión en un navegador
  nuevo con una cuenta que ya tenía datos.
- Los bloqueadores de anuncios pueden impedir el registro de algunos eventos.
- `accountProfiles` y `firestore.rules` no cambian.
