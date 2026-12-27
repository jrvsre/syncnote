# 0019 — Sugerencias, administración e inactividad visible

- **Estado:** aceptada
- **Fecha:** 2026-12-26

## Contexto

Hacía falta un buzón de sugerencias para invitados y cuentas, y una forma
de que el administrador revise esas sugerencias y las cuentas que llevan
12 meses inactivas, sin listar a todos los usuarios.

## Decisión

Un botón flotante abre un popup con tema (máximo 80) y descripción
(máximo 800). Invitados y cuentas pueden enviar. La sugerencia se guarda en
`suggestions/{id}` con correo y uid solo cuando hay sesión.

El administrador entra desde Configuración a `/admin/suggestions` y
`/admin/users`. La identidad de administrador es un documento
`admins/{uid}` creado a mano en Firestore. La página de usuarios muestra
únicamente cuentas cuyo `lastActiveAt` tiene 12 meses o más, leídas de
`accountProfiles/{uid}`.

Cerrar sesión pasa al menú de configuración. Una contraseña nueva pide al
menos 8 caracteres, una letra y un número.

## Consecuencias

- Hay que republicar `firestore.rules`.
- El borrado de una cuenta inactiva desde administración elimina los datos
  de Firestore. Borrar el usuario de Authentication sigue siendo una acción
  de la consola, porque el SDK del cliente no puede borrar otra cuenta.
- Las sugerencias en la papelera se borran a los 30 días cuando el
  administrador abre la página, igual que la papelera de notas: el plan
  Spark no tiene una tarea programada.
- Una cuenta que nunca vuelve a abrir la app no aparece en el directorio
  hasta su siguiente visita, y tampoco se borra sola.
