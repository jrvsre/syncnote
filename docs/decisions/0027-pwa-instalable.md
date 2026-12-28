# 0027 — PWA instalable con manifiesto y service worker

- **Estado:** aceptada
- **Fecha:** 2026-12-28

## Contexto

La Fase 3 incluía una PWA para que SyncNote tuviera un icono en el teléfono o
el computador. Las notas de cuenta ya pueden seguir escribiéndose sin red
gracias a la caché persistente de Firestore (ADR 0016). Las de invitado viven
en `localStorage`. Faltaba la carcasa instalable: manifiesto, iconos y un
service worker.

## Decisión

SyncNote publica `src/app/manifest.ts` (`/manifest.webmanifest`) con nombre,
`display: standalone` e iconos PNG de 192 y 512 px, más una variante
maskable. El layout declara `appleWebApp` y `src/app/apple-icon.png`.
`public/sw.js` se registra solo en producción desde
`ServiceWorkerRegister`. El worker cachea navegaciones, estáticos de Next e
iconos del mismo origen, y no intercepta peticiones a otros orígenes.

## Consecuencias

- La instalación la ofrece el navegador; no hay banner propio ni
  `beforeinstallprompt`.
- En `next dev` el worker no se registra, para no interferir con el HMR.
- El service worker no guarda notas ni habla con Firebase. La persistencia
  sigue detrás de `NotesRepository`.
- Los iconos de instalación se generan desde `src/app/icon.svg` y se
  versionan en `public/icons/`.
- La app nativa con Expo sigue en la Fase 4.
