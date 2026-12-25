# 0004 — Firebase (Auth + Cloud Firestore) como backend de Fase 2

- **Estado:** aceptada (implementada en Fase 2)
- **Fecha:** 2026-12-24 (implementación: 2026-12-25)

## Contexto

La Fase 2 necesita cuentas reales, sincronización de notas y carpetas entre
dispositivos y migración de los datos locales del invitado. Se había
considerado Supabase como opción inicial; el proyecto usará **Firebase**.

## Decisión

Usar **Firebase** como backend de la Fase 2:

- **Firebase Auth** para cuentas y sesión: **Google** (popup en escritorio,
  redirect en navegadores móviles) y **correo/contraseña** (login y registro).
  No se usa magic link por los límites del plan Spark.
- **Cloud Firestore** como base de datos, con datos por usuario:
  - `users/{uid}/folders/{folderId}`: `name`, `parentId`, `depth`, `createdAt`.
  - `users/{uid}/notes/{noteId}`: `folderId`, `content`, `position`,
    `createdAt`, `updatedAt`.
  El id del documento es el id de la entidad y no se duplica en los campos.
- **Hosting:** Vercel Hobby (`https://syncnote-live.vercel.app`); el dominio
  debe estar en Firebase Auth → Authorized domains. No se usa Firebase Hosting.

Ambos quedan encapsulados detrás de `FirebaseRepository`, que implementa
`NotesRepository` (`src/data/notes-repository.ts`). La UI, el store y el dominio
siguen dependiendo solo del contrato: el SDK de Firebase se importa únicamente
dentro de `src/data/` (`firebase-client.ts`, `firebase-auth.ts`,
`firestore-web-driver.ts`), nunca en componentes, store ni dominio.
`FirebaseRepository` depende de `FirestoreDriver` (en tests,
`MemoryFirestoreDriver`; en producción, `WebFirestoreDriver`).

El store recibe el backend inyectado (`configureNotesBackend()` /
`createFirebaseBackend()` en `src/data/backend.ts`): sin sesión usa
`LocalGuestRepository`; con sesión, `FirebaseRepository(uid)`.

## Consecuencias

- `LocalGuestRepository` sigue siendo el modo invitado (1 carpeta / 2 notas) y
  `FirebaseRepository` el de cuentas autenticadas (sin cupo de invitado; se
  mantienen profundidad 5 y 5 notas por carpeta). Ambos comparten la suite de
  contrato `notes-repository.contract.ts`.
- Las reglas de negocio siguen en `src/domain/notes.ts`; `FirebaseRepository`
  las revalida y las Security Rules (`firestore.rules`, configuración en
  `firebase.json`) son la segunda capa en Firestore: propiedad por
  `request.auth.uid == userId`, campos permitidos (`keys().hasOnly`), tipos,
  longitudes, `depth` 1–5, timestamps y `createdAt` inmutable en updates. No
  usan `exists()` ni conteos; profundidad/propiedad de padres y capacidad por
  carpeta se validan en la aplicación.
- El flujo de registro/login reemplaza el antiguo modal informativo:
  `AuthDialog` en `src/components/auth/`, abierto desde `GuestUpgradeModal`, el
  sidebar y la tarjeta de cuenta (que muestra el usuario y permite cerrar
  sesión).
- La configuración pública del cliente llega por `NEXT_PUBLIC_FIREBASE_*`
  (`.env.local`, plantilla en `.env.example`); ninguna clave privada va al
  repo.
- Migración invitado → nube: al iniciar sesión, si la nube está vacía y hay
  datos locales, `dump()` → `importGuestSnapshot()` (batch atómico que conserva
  ids) → `clear()` local solo tras éxito. Si el batch falla, no se borran los
  datos locales. Si la cuenta ya tiene datos, no se sobrescribe ni duplica; se
  avisa al usuario.
- `deleteFolder` en Firestore borra el subárbol de carpetas y reubica sus
  notas en la raíz dentro de un único `writeBatch`. Las mutaciones del
  repositorio se serializan para que ediciones rápidas lleguen en orden.
- Tests: los unitarios no tocan Firebase real; usan `MemoryFirestoreDriver` y
  un backend fake inyectado en el store, manteniendo la suite de contrato de
  `NotesRepository`.
- Esta ADR reemplaza las menciones previas a Supabase como backend previsto en
  las ADR 0001 y 0002. Si en el futuro se cambia a Realtime Database u otro
  proveedor, se crea una ADR nueva que reemplace a esta.
