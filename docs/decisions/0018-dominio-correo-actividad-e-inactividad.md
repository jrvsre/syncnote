# 0018 — Dominio de correo, cupos de cuenta e inactividad

- **Estado:** aceptada
- **Fecha:** 2026-12-26

## Contexto

Con sesión, el panel ya no mostraba cuántas carpetas y notas llevaba la
cuenta. El registro por correo aceptaba cualquier dominio. No había una
medida de uso ni un borrado de cuentas abandonadas.

## Decisión

La tarjeta de cuenta muestra barras de carpetas (máximo 3), notas de la
carpeta abierta o de «Sin carpeta» (máximo 3) y papelera (máximo 5).

Crear una cuenta con correo solo acepta proveedores conocidos: Gmail,
Hotmail, Outlook, Yahoo, iCloud y otros de la lista en
`src/domain/email-domain.ts`, incluidas variantes regionales. Un dominio
cualquiera se rechaza aunque termine en `.com`, `.es` o `.co`. El inicio de
sesión de cuentas ya existentes no cambia. Google sigue el correo que
entrega Google.

Actividad significa abrir la app con sesión o editar notas ese día. No basta
con tener la cuenta creada. Se guarda `lastActiveAt` y un documento por día
activo, no una lista creciente de fechas.

Si pasan 12 meses sin esa actividad, la próxima visita borra las notas,
carpetas y el usuario de Auth de esa cuenta. Una cuenta sin `lastActiveAt`
se trata como activa y empieza a medirse desde esa visita.

## Consecuencias

- Hay que republicar `firestore.rules` para `meta` y `activity`.
- Una cuenta que nunca vuelve a abrirse no se borra sola: el plan Spark no
  tiene una tarea programada en servidor. El borrado ocurre al siguiente
  intento de uso.
- El conteo de días activos sirve después para ver engagement. No se guarda
  cada clic.
