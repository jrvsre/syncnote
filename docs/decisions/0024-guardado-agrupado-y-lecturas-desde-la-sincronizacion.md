# 0024 — Guardado agrupado y lecturas desde la sincronización

- **Estado:** aceptada
- **Fecha:** 2026-12-27

## Contexto

Cada cambio en el editor guardaba la nota en Firestore y volvía a leer todas
las notas y carpetas de la cuenta. La carga inicial también leía las mismas
colecciones varias veces. Ampliar el cupo de notas habría multiplicado ese
consumo.

## Decisión

Con sesión, el store agrupa las ediciones de una nota y las guarda tras
1 segundo sin escribir, o como máximo cada 3 segundos
(`src/store/note-save-scheduler.ts`). Se guardan de inmediato al cambiar de
nota o carpeta, antes de otra mutación, al cerrar sesión y al ocultar o
cerrar la página. Mientras una edición no llega a Firestore, se guarda una
copia en `mynotes:pending-edits:v1` (`src/data/pending-edit-journal.ts`) y se
recupera al volver a cargar la cuenta. El invitado sigue guardando al
instante en `localStorage`.

`FirebaseRepository` envuelve su driver con `LiveCollectionDriver`: mientras
la sincronización en tiempo real está activa, las lecturas de validación
salen del último snapshot. `loadLibrary` carga todo con una lectura por
colección y `saveNotePlacements` guarda los movimientos de notas en un lote.

## Consecuencias

- Otro dispositivo ve los cambios con un retraso de hasta unos segundos.
- Mientras una edición espera, la nota cuenta como guardado pendiente y un
  cambio remoto no pisa el texto local.
- Si un guardado agrupado falla, se vuelve al último contenido guardado.
- Sin suscripción activa, o si el listener falla, se lee Firestore
  directamente.
