# 0021 — Silenciar el aviso BloomFilter de Firestore

- **Estado:** aceptada
- **Fecha:** 2026-12-27

## Contexto

Con sesión, al visitar la app Firestore reanuda las consultas de carpetas y
notas desde la caché persistente. Si el recuento local no coincide con el
filtro de existencia del servidor, el SDK intenta aplicar un bloom filter.
Cuando ese filtro llega vacío o con `hashCount` 0 y un bitmap no vacío, el
SDK registra en consola `BloomFilter error` (aviso amarillo) y reconsulta
por completo. Las notas se cargan bien; el mensaje no indica un fallo de
la app ni de las reglas.

El SDK no permite corregir ese payload desde la aplicación. El nivel de log
público de Firestore solo admite `debug`, `error` o `silent`.

## Decisión

Inicializar Firestore con `setLogLevel("error")` en `getFirebaseDb()`. Los
errores reales de Firestore siguen en consola. El aviso recuperable de
BloomFilter deja de mostrarse al visitar la página.

## Consecuencias

- La caché persistente y los listeners de la ADR 0016 no cambian.
- Otros avisos internos de Firestore, si aparecen, también quedan ocultos.
  Para diagnosticar el SDK se puede volver temporalmente a un nivel más
  verboso.
- No hace falta republicar `firestore.rules`.
