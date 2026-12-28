# 0016 — Sincronización en tiempo real y caché offline de la cuenta

- **Estado:** aceptada
- **Fecha:** 2026-12-26

## Contexto

Con sesión, cada dispositivo cargaba carpetas y notas una sola vez. Si la
misma cuenta escribía en el computador, el celular no veía el cambio hasta
recargar. Si se caía la red a mitad de una nota, el guardado podía fallar y
la UI revertía el texto.

## Decisión

Las cuentas usan listeners de Firestore (`onSnapshot`) para carpetas y notas.
Un cambio hecho en un dispositivo aparece en los demás sin recargar; la
latencia habitual es de menos de uno o dos segundos, no un refresco manual.

Si dos dispositivos editan la misma nota a la vez, gana la escritura con
`updatedAt` más reciente. Mientras este dispositivo tiene un guardado
pendiente de esa nota, se conserva el texto local para no pisar lo que se
está escribiendo.

Firestore se inicia con caché persistente (`persistentLocalCache` y
`persistentMultipleTabManager`). Sin red, la cuenta sigue leyendo y
escribiendo en el dispositivo; al volver la conexión, el SDK sube la cola.
El modo invitado no cambia: ya vive solo en este navegador.

La tarjeta de cuenta muestra «Sincronizado en la nube» o «Sin conexión —
guardado en este dispositivo».

## Consecuencias

- El SDK de listeners y de caché sigue encapsulado en `src/data/`.
- `FirestoreDriver.subscribe` es opcional; `MemoryFirestoreDriver` lo
  implementa para tests. Los tests no llaman a Firebase real.
- No hay fusión carácter a carácter tipo documento colaborativo.
- Esta decisión cubre la caché de notas de cuenta y la cola de sincronización
  de Firestore. La PWA instalable con service worker quedó en el ADR 0027.
