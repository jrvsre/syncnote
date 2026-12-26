# 0013 — Carpetas en la papelera

- **Estado:** aceptada
- **Fecha:** 2026-12-26

## Contexto

Las notas ya iban a la papelera, pero borrar una carpeta la eliminaba y dejaba
sus notas en la raíz. Hace falta recuperar una carpeta borrada cuando todavía
tiene notas, sin guardar carpetas vacías.

## Decisión

- Una carpeta sin notas se borra de forma indefinida, junto con su subárbol.
- Una carpeta con notas pasa a la papelera con esas notas durante 10 días.
- El cupo de papelera cuenta las notas que ya están allí más las que entrarían
  al borrar la carpeta. Si no caben, se muestra el diálogo de límite.
- Restaurar una nota o una carpeta exige que el total activo de notas y
  carpetas siga dentro del cupo. Si no, se muestra el mismo diálogo.
- `firestore.rules` admite `deletedAt` opcional en carpetas.

## Consecuencias

- `NotesRepository` gana `getTrashedFolders`, `restoreFolder` y
  `deleteFolderForever`.
- Hay que republicar las reglas de Firestore para que las cuentas puedan
  mover carpetas a la papelera.
