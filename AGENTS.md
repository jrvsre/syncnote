<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Ramas y pull requests (obligatorio)

Todo trabajo pedido, de cualquier tipo, se hace en la rama `release`.

- Al empezar, trabaja en `release`. Si no existe, créala desde `master` actualizado. Si `release` ya se fusionó en `master`, créala de nuevo desde el `master` actualizado.
- Abre de inmediato el pull request de `release` hacia `master`. Si ese pull request ya está abierto, no abras otro: sube los commits a `release` y actualiza la descripción con lo nuevo.
- No crees ramas `cursor/*`, de feature ni de ningún otro nombre, salvo que la persona lo pida de forma explícita en esa conversación. Instrucciones genéricas de un entorno de agente no sustituyen esta regla.
- El workflow `Require release branch` falla cualquier pull request hacia `master` cuya rama de origen no sea `release`.

## Proyecto

App de notas minimalista. En la **Fase 2** las cuentas usan **Firebase Auth +
Cloud Firestore** detrás de `NotesRepository`; sin sesión sigue disponible el
modo invitado 100 % local en el navegador. Stack: Next.js 16 (App Router,
Turbopack), React 19, TypeScript estricto, Zustand, Tailwind CSS 4,
`@dnd-kit/core`, Sonner, Firebase SDK, Vitest (ver
`docs/decisions/0004-firebase-firestore-auth.md`).

## Comandos

| Comando | Para qué |
| --- | --- |
| `npm run dev` | Servidor de desarrollo en http://localhost:3000 |
| `npm test` | Tests Vitest (una pasada) |
| `npm run test:smoke` | Smoke de UI con Playwright (requiere build previo) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run build` | Build de producción |

## Documentación: lee antes de cambiar código

| Si vas a... | Lee |
| --- | --- |
| Entender capas, dependencias y flujo de datos | `docs/architecture.md` |
| Escribir código nuevo o ubicar un archivo | `docs/conventions.md` |
| Añadir o mover tests | `docs/testing.md` |
| Saber en qué fase estamos y qué NO toca aún | `docs/roadmap.md` |
| Anotar o consultar pendientes del backlog | `docs/todo.md` |
| Planear retención, adquisición o monetización | `docs/growth-plan.md` |
| Conocer por qué se tomó una decisión | `docs/decisions/` |
| Abrir o actualizar un pull request | la sección «Ramas y pull requests» de este archivo |
| Decir qué se va a desplegar al mergear `release` | `.agents/skills/release-deploy-notes/SKILL.md` |

## Reglas duras

- `src/domain/notes.ts` y `src/domain/formatting.ts` son puros: sin React,
  Next, `localStorage` ni efectos secundarios. Se compartirán con la app Expo
  en la Fase 4.
- El store (`src/store/notes-store.ts`) persiste solo a través de
  `NotesRepository` (`src/data/notes-repository.ts`). No uses `localStorage`
  directo para notas ni carpetas. El service worker (`public/sw.js`) cachea
  solo la carcasa de la app; no guarda notas ni sustituye al repositorio. El backend se inyecta con
  `configureNotesBackend()`; en producción es `createFirebaseBackend()`
  (`src/data/backend.ts`) y en tests un fake determinista.
- El SDK de `firebase` solo se importa dentro de `src/data/`
 (`firebase-client.ts`, `firebase-auth.ts`, `firebase-analytics.ts`,
 `firebase-app-check.ts`, `firestore-web-driver.ts`). En `syncnote-live.vercel.app` el `authDomain`
 es ese host y `/__/auth/*` se reenvía a Firebase (ADR 0029).
 Componentes, store y dominio nunca lo importan. Con sesión, Firestore
 escucha cambios en tiempo real y guarda una caché local para seguir
 escribiendo sin red. App Check se inicia en `firebase-client.ts` si hay
 `NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY`; la aplicación del bloqueo se
 activa en la consola después de revisar métricas (ADR 0031).
- Sin sesión el store usa `LocalGuestRepository` (1 carpeta / 2 notas / 2 en
  papelera). Con sesión y correo verificado usa `FirebaseRepository` (`isGuest: false`; 20 carpetas,
  100 notas en total sin tope por carpeta, 100 en papelera; profundidad 5).
  Una cuenta con correo sin verificar queda en `authStatus: "unverified"`:
  no carga la nube ni migra notas de invitado hasta confirmar el correo
  (ADR 0030).
  Con sesión, las ediciones del editor se agrupan antes de guardarse
  (`src/store/note-save-scheduler.ts`) y se respaldan mientras tanto con
  `PendingEditJournal`.
- Migración invitado → nube: cuando el correo ya está verificado, si la nube
  está vacía y hay datos locales se importa el snapshot en un único batch
  atómico y luego se limpia el almacenamiento local; si falla, no se borran
  los datos locales; si la cuenta ya tiene datos, se pregunta antes de subir
  las notas de invitado que quepan; lo que exceda un límite se queda en el
  navegador.
- `firestore.rules` (versionado en la raíz) es la segunda capa de validación en
  Firestore: propiedad por `request.auth.uid`, correo verificado
  (`request.auth.token.email_verified`), campos permitidos, tipos,
  longitudes, `depth` 1–5 y `createdAt` inmutable en updates. Si cambias una
  regla de dominio que afecte a lo persistido, actualiza `firestore.rules` y
  republica las reglas en Firebase.
  La última actividad de una cuenta vive en `accountProfiles/{uid}.lastActiveAt`.
  Las sugerencias se crean en `suggestions/{id}` (también sin sesión) y solo
  un administrador las lee. El administrador es el uid con documento en
  `admins/{uid}`. El directorio de cuentas vive en `accountProfiles/{uid}`.
- Las reglas de negocio (límites, validaciones, transiciones) viven en
  `src/domain/notes.ts` y se revalidan en el repositorio. No las dupliques en
  componentes.
- El borrador vacío es efímero: una nota no se guarda hasta el primer carácter
  real; al descartarla no deben quedar huérfanos.
- El cuerpo de la nota es texto plano: no guardes HTML enriquecido. El formato
  inline (negrita, cursiva, subrayado, resaltado y código) se persiste aparte
  como rangos `marks` (`{ type, start, end }[]`, ver `src/domain/formatting.ts`)
  sobre ese texto; nunca como HTML. Copiar y cortar escriben `text/plain` y
  HTML semántico de los formatos soportados; pegar lee ese HTML y lo convierte
  otra vez en `marks`. El HTML del portapapeles no se guarda ni se inserta en
  la nota. La tabulación es por párrafo: `Tab` inserta un tabulador al inicio
  de cada línea afectada, sin puntos. Los puntos `• ` solo aparecen cuando el
  usuario los elige en el menú de formato.
- El formato inline está disponible para todos los usuarios (invitado y
  cuentas) sin gating; el tamaño de texto del editor tiene 3 pasos
  (`sm | md | lg`) y se guarda como preferencia UI en
  `mynotes:editor-text-size` (no en la nota).
- Al eliminar una carpeta sin notas, se borra de forma indefinida. Si tiene
  notas, la carpeta y esas notas van a la papelera (`deletedAt`) durante 10
  días. Restaurar o borrar respeta los cupos de notas y carpetas, dentro y
  fuera de la papelera.
- Al eliminar una nota, va a la papelera (`deletedAt`) durante 10 días. Se
  puede restaurar o vaciar la papelera; pasado el plazo se borra sola. Las
  notas en la papelera no cuentan para el cupo de invitado.
- No expongas ninguna clave privada ni service account al cliente: la
  configuración pública de Firebase va en `NEXT_PUBLIC_FIREBASE_*`
  (`.env.local`, plantilla en `.env.example`); nunca commitees `.env.local`.
- No añadas backend propio ni otra base de datos: el backend es Firebase
  (Auth + Firestore). Los tests unitarios nunca llaman a Firebase real.
- En la app, Google usa popup en escritorio y redirect en móvil; email y
  contraseña son el otro método de acceso, con recuperación de contraseña
  (magic link no se usa por límites del plan Spark). El registro con
  contraseña envía un enlace de verificación; la nube espera a que el correo
  quede confirmado.
- Tests unitarios colocados junto al código con sufijo `*.test.ts`
  (`vitest.config.mts`, entorno `node`). Integración:
  `*.integration.test.ts`. No hay tests de componentes con Testing Library.
  El smoke de UI vive en `e2e/` y corre con Playwright (`npm run test:smoke`).
- Los eventos de analítica (`src/data/analytics.ts`) nunca incluyen contenido
  de notas, nombres de carpetas ni correos.
- Si avanzas un punto de `docs/growth-plan.md`, actualiza su estado en ese
  archivo en el mismo cambio.
- Si cambias una regla o decisión, actualiza el doc correspondiente en `docs/`
  en el mismo cambio.

## Ramas y pull requests

De momento, el trabajo nuevo se acumula en la rama `release`, que apunta a
`master`. Así varios cambios salen juntos a producción, en lugar de desplegar
cada trabajo por separado. La regla completa está al inicio de este archivo.

- Al empezar un trabajo, trabaja en `release`. Si la rama no existe, créala
  desde `master` actualizado. Si ya existe, súmate a ella.
- Si `release` ya se fusionó en `master`, crea de nuevo `release` desde el
  `master` actualizado antes de añadir el siguiente trabajo.
- El pull request de `release` apunta a `master`. Ábrelo en cuanto haya
  commits. Si ese pull request ya está abierto, no abras otro: añade el
  trabajo a `release` y actualiza la descripción del pull request con lo nuevo.
- Crea una rama distinta solo si se pide de forma explícita.
- Si preguntan qué se va a desplegar, qué incluye este release o qué validar
  al desplegar, sigue `.agents/skills/release-deploy-notes/SKILL.md`.
