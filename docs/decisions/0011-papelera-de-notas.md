# 0011 — Papelera de notas con retención de 10 días

- **Estado:** aceptada
- **Fecha:** 2026-12-26

## Contexto

Eliminar una nota la borraba de inmediato. Hace falta recuperar un borrado
reciente y, a la vez, poder vaciar la papelera cuando el usuario lo pida.

## Decisión

Al eliminar una nota se guarda `deletedAt` y la nota sale de las listas
activas. Permanece 10 días en la papelera, se puede restaurar o eliminar de
forma indefinida, y la papelera se puede vaciar en cualquier momento. Al
cargar, las notas con más de 10 días en la papelera se borran solas. Las notas
en la papelera no ocupan el cupo de invitado ni el de 5 notas por carpeta.

## Consecuencias

- `NotesRepository` gana `getTrashedNotes`, `restoreNote`, `deleteNoteForever`,
  `emptyTrash` y `purgeExpiredTrash`.
- `firestore.rules` admite `deletedAt` opcional. Hay que republicar las reglas
  en Firebase para que las cuentas puedan mover notas a la papelera.
