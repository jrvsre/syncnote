# 0012 — Límites de cuenta, papelera, idioma y ajustes

- **Estado:** aceptada
- **Fecha:** 2026-12-26

## Contexto

Hacía falta acotar el cupo de invitados y cuentas, y mover tema e idioma a un
menú de configuración. El idioma por defecto pasa a ser inglés.

## Decisión

- Invitado: 1 carpeta, 2 notas activas, 2 notas en la papelera.
- Cuenta: 3 carpetas, 3 notas por carpeta, 5 notas en la papelera.
- Si la papelera está llena, no se mueve otra nota y se muestra el diálogo de
  límite. El mismo cupo aplica al borrar una carpeta con notas: cuentan todas
  las notas que entrarían. Restaurar también respeta los cupos activos.
- El tema y el idioma viven en Configuración. El idioma por defecto es inglés;
  también se soporta español. La preferencia se guarda en `mynotes:language`.
- En teléfonos, la barra del editor muestra botones de deshacer y rehacer.

## Consecuencias

- `NOTE_LIMITS` y los validadores de `src/domain/notes.ts` son la fuente de
  verdad; los repositorios revalidan el cupo de papelera al borrar.
- Los textos de UI salen de `src/lib/i18n.ts`.
