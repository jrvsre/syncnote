# Arquitectura

App de notas minimalista. En la **Fase 2** las cuentas usan **Firebase Auth +
Cloud Firestore**; sin sesión la app sigue funcionando en **modo invitado**
100 % local en el navegador (`localStorage`). El store habla siempre con el
contrato `NotesRepository`, nunca con el SDK de Firebase ni con
`localStorage` para notas.

## Capas y dependencias

```
src/app/                         Next.js App Router: layout, page, estilos, metadata
      │ renderiza
src/components/notes/            UI de notas (NotesApp, Sidebar, Editor…)
src/components/auth/             UI de autenticación (AuthDialog, EmailVerificationGate)
src/components/suggestions/      Buzón de sugerencias (FAB y popup)
src/components/admin/            Páginas de administración (sugerencias y usuarios inactivos)
src/components/ui/               Primitivos reutilizables (Modal, ConfirmDialog)
src/components/pwa/              Registro del service worker (solo producción)
      │ lee estado / llama acciones
src/store/notes-store.ts         Zustand: estado global, sesión, orquestación,
      │                          DnD optimista, tema, toasts, migración
      │ usa contrato + backend inyectado
src/data/notes-repository.ts     Contrato NotesRepository (+ GuestRepository, CloudNotesRepository)
src/data/LocalGuestRepository.ts Invitado: localStorage (mynotes:guest:v1)
src/data/FirebaseRepository.ts   Cuenta: Cloud Firestore vía FirestoreDriver
src/data/backend.ts              Bundle inyectable: auth + repo invitado + repo nube
src/data/firebase-*.ts           SDK de Firebase (app, auth, App Check) y errores traducidos
src/data/firestore-*.ts          Driver de Firestore (web + abstracción)
      │ usa
src/domain/notes.ts              Tipos, límites, validaciones y transiciones puras
src/domain/formatting.ts         Marcas inline (rangos), reconciliación y segmentos
```

**Regla de dependencias: las flechas solo van hacia abajo.**

| Capa | Puede importar | Nunca debe importar |
| --- | --- | --- |
| `src/domain/notes.ts`, `src/domain/formatting.ts` | Nada del proyecto | React, Next, store, data, `window`/`localStorage` |
| `src/data/notes-repository.ts` | Tipos de `domain` | Implementaciones concretas, React, store |
| `src/data/LocalGuestRepository.ts` | `domain`, contrato, Web Storage | React, store, componentes |
| `src/data/FirebaseRepository.ts` | `domain`, contrato, `FirestoreDriver` | SDK `firebase/*`, React, store |
| `src/data/firebase-*.ts`, `firestore-web-driver.ts` | SDK `firebase/*`, contrato/driver | React, store, componentes |
| `src/data/backend.ts` | implementaciones de `data`, contrato | React, store, componentes |
| `src/store/notes-store.ts` | `domain`, `data` (contrato y `backend`) | Componentes, JSX, Next, SDK `firebase/*` |
| `src/components/*` | `store`, `domain` (solo tipos/utilidades puras), `lib`, otros componentes | `data/*` directo para leer/escribir notas, SDK `firebase/*` |
| `src/app/*` | `components`, `domain`/`data` si se añaden server components o route handlers | Reglas de negocio propias |

## Dónde va la lógica web

- **Rutas, layout, metadata, estilos globales, script de tema sin parpadeo** →
  `src/app/`. Hoy existen `layout.tsx`, `page.tsx`, `globals.css`, `icon.svg`,
  `apple-icon.png`, `manifest.ts` y `opengraph-image.tsx`. Título, descripción
  y `applicationName` salen de `src/lib/site-metadata.ts`. Los iconos PNG de
  instalación viven en `public/icons/`; el service worker, en `public/sw.js`.
- **Server Components / Route Handlers / Server Actions** (si se añaden en
  fases futuras) → dentro de `src/app/`, p. ej. `src/app/api/.../route.ts` o
  `src/app/actions.ts`. Deben delegar reglas en `domain` y persistencia en
  `data`, nunca implementar reglas dentro del handler.
- **Estado de UI y orquestación** (sesión, selección, borrador efímero,
  hidratación, drag & drop optimista, tema, sidebar, migración) →
  `src/store/notes-store.ts`.
- **Interacción y presentación** → `src/components/notes/`,
  `src/components/auth/` y `src/components/pwa/`. Los componentes leen con
  selectores del store y llaman acciones; no escriben en `localStorage` para
  notas ni carpetas ni importan Firebase.
- **PWA instalable** → `src/app/manifest.ts` publica `/manifest.webmanifest`.
  `src/components/pwa/ServiceWorkerRegister.tsx` registra `/sw.js` solo en
  builds de producción. El worker cachea la carcasa (navegación, estáticos de
  Next e iconos) y deja pasar las peticiones a otros orígenes, incluido
  Firebase, y las rutas `/__/` del inicio de sesión. No sustituye la
  persistencia de notas.
- **Reglas de negocio puras** → `src/domain/notes.ts`; formato inline →
  `src/domain/formatting.ts`.

Hoy todos los componentes de `src/components/**` son Client Components
(`"use client"`). `src/app/layout.tsx` y `src/app/page.tsx` son Server
Components. El store se instancia en el cliente y tanto el repositorio de
invitado como Firebase se inicializan de forma perezosa para no tocar
`window` durante el SSR.

## Contrato de persistencia

`NotesRepository` es el único contrato que el store usa para persistir:

- `getFolders`, `getNotes` (solo notas activas; devuelven copias, no referencias mutables).
- `createFolder`, `renameFolder`, `deleteFolder`, `moveFolder`.
- `saveNote` (inserta o actualiza según `id`), `deleteNote` (mueve a la papelera).
- `getTrashedNotes`, `getTrashedFolders`, `restoreNote`, `restoreFolder`, `deleteNoteForever`, `deleteFolderForever`, `emptyTrash`, `purgeExpiredTrash`.
- `Note` incluye `content` (texto plano) y `marks` (rangos de formato inline,
  nunca HTML). Los documentos/notas antiguos sin `marks` se leen como `[]`; al
  guardar solo texto sin `marks`, los rangos existentes se reconcilian con el
  cambio. `importGuestSnapshot` transporta y valida los `marks`.
- Errores de reglas de negocio: se lanza `DomainRuleError` con un
  `RuleErrorCode`.

Implementaciones:

- **`LocalGuestRepository`** (invitado) sobre `localStorage`:
  - Clave `mynotes:guest:v1` con snapshot versionado `{ version: 1, folders, notes }`.
  - Valida de nuevo las reglas (cupo de invitado, profundidad, capacidad por
    carpeta, nombres) como segunda capa.
  - Implementa `GuestRepository`: añade `dump()`, `bulkInsert()` y `clear()`
    para la migración a la nube.
- **`FirebaseRepository`** (cuenta autenticada) sobre Cloud Firestore:
  - Datos por usuario en `users/{uid}/folders/{folderId}` y
    `users/{uid}/notes/{noteId}`; el id del documento es el id de la entidad y
    no se duplica en los campos.
  - `folders`: `name`, `parentId`, `depth`, `createdAt` y, si está en la papelera, `deletedAt`.
  - `notes`: `folderId`, `content`, `marks`, `position`, `createdAt`, `updatedAt` y, si está en la papelera, `deletedAt`.
    `content` es texto plano; `marks` es una lista acotada (≤ 2000) de rangos
    `{ type, start, end }` sobre `content`, nunca HTML. Las notas antiguas sin
    `marks` se leen con `marks: []`; `parseStoredMarks` rechaza rangos
    corruptos o fuera del texto.
  - Revalida las reglas de dominio con `isGuest: false`: 20 carpetas, 100
    notas en total, 100 notas en papelera, profundidad máxima 5 y nombre ≤ 80.
  - `deleteFolder` aplica `applyFolderDeletion`: una carpeta vacía se borra;
    una carpeta con notas pasa a la papelera con esas notas, en un batch.
  - Serializa mutaciones en orden (cola interna) para que ediciones rápidas del
    editor lleguen a Firestore en orden y gane la última.
  - Implementa `CloudNotesRepository.importGuestSnapshot()`: valida el
    snapshot completo y lo escribe en un único batch (si falla, no deja nada a
    medias).
  - No importa el SDK: depende de `FirestoreDriver`
    (`firestore-driver.ts`). Producción usa `WebFirestoreDriver`
    (`firestore-web-driver.ts`); tests usan `MemoryFirestoreDriver`.
  - `loadLibrary` lee cada colección una vez al iniciar la sesión. Mientras
    `subscribeLibrary` está activo, `LiveCollectionDriver` sirve las lecturas
    desde el último snapshot; sin suscripción se hace `getDocs`.
  - `saveNotePlacements` guarda los movimientos de varias notas en un lote.
  - Con sesión, `subscribeLibrary` escucha las colecciones del usuario. El
    store aplica los cambios remotos sin recargar. Si esta pestaña tiene un
    guardado pendiente de una nota, conserva el texto local.
  - Firestore usa caché persistente: sin red la cuenta sigue leyendo y
    escribiendo en el dispositivo y sincroniza al reconectar.
  - Al reanudar una consulta en caché, el SDK puede emitir el aviso interno
    `BloomFilter error` si el filtro de existencia del servidor no se puede
    aplicar; entonces reconsulta por completo y los datos siguen correctos.
    El cliente de Firestore se inicia con `setLogLevel("error")` para que ese
    aviso no aparezca en consola; los errores reales de Firestore sí se
    muestran.

**Security Rules:** versionadas en `firestore.rules` (config `firebase.json`).
Restringen lectura/escritura al propietario
(`request.auth.uid == userId`) con correo verificado
(`request.auth.token.email_verified`), exigen campos permitidos (`keys().hasOnly`),
tipos, longitudes, `depth` 1–5, timestamps y `createdAt` inmutable en updates.
Los límites de profundidad y capacidad se validan en `FirebaseRepository`
(y en el dominio) como capa de aplicación, sin conteos en las reglas.
La inactividad se mide con `accountProfiles/{uid}.lastActiveAt`. Las subcolecciones antiguas `meta` y `activity` solo se pueden leer y borrar, para limpiarlas.
Las sugerencias viven en `suggestions/{id}`: sin sesión se puede crear una
con remitente vacío; con sesión, el correo tiene que estar verificado.
Solo un administrador puede leerlas o moverlas. El administrador se reconoce
con un documento `admins/{uid}` creado en la consola y también necesita el
correo verificado; las reglas usan `exists()` solo para esa comprobación. El
directorio `accountProfiles/{uid}` guarda correo, `createdAt` y
`lastActiveAt` para listar cuentas inactivas.

## Autenticación y sesión

- Firebase Auth con **Google** (popup en escritorio, redirect en móvil con
  fallback si el popup se bloquea) y **correo/contraseña** (login, registro y
  recuperación de contraseña). No se usa magic link por límites del plan Spark.
- En `syncnote-live.vercel.app`, Firebase usa ese host como `authDomain` para
  que Google muestre ese dominio al elegir la cuenta. `/__/auth/*` se reenvía
  a `syncnote-c4ae5.firebaseapp.com` (ADR 0029). El service worker no
  intercepta `/__/`.
- `AuthService` (`src/data/auth-service.ts`) abstrae `subscribe`,
  `signInWithGoogle`, `signInWithEmail`, `signUpWithEmail`,
  `sendPasswordResetEmail`, `sendEmailVerification`, `reloadCurrentUser` y
  `signOut`.
  `FirebaseAuthService` traduce errores de Firebase (`auth-errors.ts`).
  El restablecimiento usa `sendPasswordResetEmail` y muestra el mismo aviso
  exista o no la cuenta, para no revelar correos registrados. El idioma del
  correo sigue la preferencia de la app. El registro con contraseña envía
  el enlace de verificación (ADR 0030).
- App Check se inicializa en `firebase-client.ts` antes de Auth y Firestore
  cuando existe la clave de sitio. Sin esa clave, el cliente no cambia
  (ADR 0031).
- Cerrar sesión se pide en el menú de configuración y se confirma en ese
  mismo menú: la lista de opciones se sustituye por el mensaje, con Volver,
  la X y el clic fuera para cancelar.
- El store mantiene `user`, `authStatus` (`initializing | guest |
  unverified | authenticated`) y el estado del diálogo de auth. El
  repositorio activo se elige según la sesión: `LocalGuestRepository` sin
  usuario o con el correo sin verificar, `FirebaseRepository(uid)` cuando el
  correo ya está verificado.
- Al cambiar de usuario (login, logout, cambio de cuenta) o al pasar de
  correo sin verificar a verificado, se incrementa una época de sesión, se
  descartan cargas antiguas, se corta el listener anterior y se recargan
  notas/carpetas del repositorio correspondiente. Un refresco de token del
  mismo usuario y el mismo estado de verificación se ignora.
  `configureNotesBackend()` permite inyectar un backend falso en tests.
- Con el correo sin verificar, `EmailVerificationGate` pide confirmar el
  enlace, permite reenviarlo o cerrar la sesión. Las notas de invitado
  siguen en el navegador.

## Migración invitado → nube

Cuando el correo de la cuenta ya está verificado:

1. Se cargan sus carpetas y notas de Firestore.
2. Si la nube está vacía y hay datos locales (`dump()`), se llama a
   `importGuestSnapshot()` (batch atómico) conservando ids originales.
3. Solo si el batch tuvo éxito se ejecuta `clear()` en el almacenamiento local.
4. Si el batch falla, se conservan las notas locales y se avisa con un toast.
5. Si la cuenta ya tiene datos, no se fusiona en silencio. Se pregunta si
   subir las notas de invitado que quepan. Lo que supere el límite de
   carpetas, notas o papelera se queda en el navegador. Mientras queden notas
   locales, la sesión indica que hay que cerrar sesión para verlas.

Claves de almacenamiento locales (no romper sin migración):

| Clave | Uso |
| --- | --- |
| `mynotes:guest:v1` | Snapshot de carpetas y notas del invitado |
| `mynotes:theme` | Preferencia de tema claro/oscuro |
| `mynotes:sidebar` | Preferencia de sidebar abierto/colapsado |
| `mynotes:editor-text-size` | Tamaño de texto del editor (`sm` \| `md` \| `lg`) |
| `mynotes:language` | Idioma de la interfaz (`en` \| `es`). Si no hay valor, se usa el idioma del navegador y, si no es español ni inglés, `en` |
| `mynotes:pending-edits:v1` | Ediciones de cuenta que aún no llegan a Firestore |
| `mynotes:retention:v1` | Deduplicación de eventos de retención |

## Flujos clave

1. **Crear nota (borrador efímero):** el FAB `+` (`startNewNote`) crea un
   `EphemeralDraft` en memoria. Mientras el contenido esté vacío no se escribe
   nada en el repositorio ni aparece en la lista. Con el primer carácter real se
   valida con `validateNewNote`, se inserta la nota de forma optimista y se
   llama a `repo.saveNote`. Si falla, se revierte la nota, se recupera el
   borrador y se muestra toast o `GuestUpgradeModal` según el código de error.
2. **Editar contenido y formato inline:** el editor es un `contentEditable`
   controlado que renderiza el texto plano y los rangos `marks` como spans
   temáticos (`negrita`, `cursiva`, `subrayado`, `resaltado`, `código`). La
   barra de formato aplica/desactiva marcas sobre la selección; sin selección,
   activa o desactiva el formato de lo que se escriba a continuación.
   «Limpiar formato» quita las marcas del rango seleccionado o, si no hay
   selección, de toda la nota. La tabulación actúa por párrafo: `Tab` añade un
   `\t` inicial y `Shift+Tab` lo quita, sin puntos. El menú de formato añade o
   quita `• ` en cada línea afectada. La
   edición, el borrado y el pegado reconcilian los rangos
   (`src/domain/formatting.ts`); el deshacer/rehacer es propio del editor. Actualización optimista + `repo.saveNote`; con sesión las
   ediciones se agrupan (1 s sin escribir, máximo 3 s) y se guardan antes de
   navegar, de otra mutación, de cerrar sesión o de ocultar la página. Si
   falla y no hay tecleo más reciente, se revierte contenido y formato. El resaltado usa
   tokens por tema (amarillo pastel en claro, menta pastel con tinta oscura en
   oscuro). El tamaño de texto (`sm | md | lg`) es una preferencia global de la
   UI persistida en `mynotes:editor-text-size`.
3. **Drag & drop:** las notas y carpetas se arrastran desde cualquier parte de
   la fila. `validateMoveNote` → `moveNoteInList` (transición pura que
   recalcula posiciones) → guardado solo de las notas cambiadas. Las carpetas
   usan `validateMoveFolder` → `applyFolderMove`. Si el repositorio rechaza,
   rollback al estado anterior y toast.
4. **Eliminar carpeta:** si el subárbol no tiene notas, `applyFolderDeletion`
   lo borra de forma indefinida. Si tiene notas, la carpeta y esas notas van a
   la papelera. Si las notas no caben en el cupo de papelera, no se borra y se
   muestra el diálogo de límite. En Firestore se aplica en un batch atómico.
5. **Papelera:** `deleteNote` guarda `deletedAt` y saca la nota de las listas
   activas. Las carpetas con notas también pueden estar en la papelera. Se
   puede restaurar o vaciar; a los 10 días `purgeExpiredTrash` borra lo
   vencido. Restaurar una nota o una carpeta falla si el total activo de notas
   o carpetas superaría el cupo. El invitado puede tener 2 notas en la
   papelera; una cuenta, 5.
6. **Límites:** invitado 1 carpeta / 2 notas / 2 en papelera. El dominio
   devuelve `GUEST_FOLDER_LIMIT`, `GUEST_NOTE_LIMIT` o `GUEST_TRASH_LIMIT`; el
   store lo traduce a `upgradeModal`. Las cuentas autenticadas tienen 20
   carpetas, 100 notas en total sin tope por carpeta, 100 en papelera y
   profundidad 5 (`ACCOUNT_FOLDER_LIMIT`, `ACCOUNT_NOTE_LIMIT`,
   `ACCOUNT_TRASH_LIMIT`, `FOLDER_DEPTH_LIMIT`).
   La tarjeta de cuenta muestra el total de notas activas sobre
   `NOTE_LIMITS.ACCOUNT_MAX_NOTES`.

7. **Analítica de retención:** el store avisa a `RetentionTracker`
   (`src/data/retention-tracker.ts`), que envía eventos a `AnalyticsService`.
   En producción es `FirebaseAnalyticsService`; los tests usan un fake.

## Principios

- El cuerpo de la nota es siempre texto plano: no se guarda ni se expone HTML
  enriquecido. El formato inline se modela como rangos `marks` separados del
  texto. El portapapeles lleva `text/plain` y HTML semántico de los formatos
  soportados; al pegar, ese HTML, las marcas de Slack o el markdown del
  portapapeles se convierten en `marks` y no se guardan. Si Slack copia el
  código como texto plano entre acentos graves, el pegado quita esos acentos y
  aplica la marca `code`.
- Las reglas de negocio puras viven en `src/domain/` (`notes.ts` y
  `formatting.ts`); las transiciones reciben `now` cuando necesitan fecha para
  poder testearlas y reutilizarlas en Expo. Las reglas inline están disponibles
  para todos los usuarios sin gating.
- Las transiciones de estado son funciones puras en `domain` (reciben `now`
  cuando necesitan fecha) para poder testearlas y reutilizarlas en Expo.
- No dupliques reglas de negocio en componentes; la fuente de verdad es
  `src/domain/notes.ts` y se revalida en cada repositorio.
- El SDK de Firebase solo se importa en `src/data/`. No hay claves privadas en
  el cliente: solo variables `NEXT_PUBLIC_FIREBASE_*` (ver `.env.example`).
- No hay backend propio ni otra base de datos: Firebase Auth + Cloud Firestore.

## Documentos relacionados

- `docs/conventions.md` — dónde va cada archivo y patrones de código.
- `docs/testing.md` — ubicación y estrategia de tests.
- `docs/decisions/` — ADRs con las decisiones de arquitectura.
- `docs/roadmap.md` — estado y dirección del proyecto.
- `docs/todo.md` — backlog de pendientes.
- `docs/growth-plan.md` — plan de retención, adquisición y monetización.
