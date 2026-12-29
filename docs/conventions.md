# Convenciones de código y ubicación de archivos

Guía para decidir rápidamente dónde va cada cosa y cómo se escribe el código.
Si algo no encaja en la tabla, probablemente estés mezclando capas: consulta
`docs/architecture.md`.

## ¿Dónde va este archivo?

| Tipo de código | Ubicación | Ejemplos actuales |
| --- | --- | --- |
| Reglas de negocio, tipos del modelo, límites, validadores, transiciones de estado | `src/domain/` | `src/domain/notes.ts`, `src/domain/formatting.ts` |
| Contrato de persistencia | `src/data/` | `src/data/notes-repository.ts`, `firestore-driver.ts`, `auth-service.ts` |
| Implementación de persistencia | `src/data/` | `LocalGuestRepository.ts`, `FirebaseRepository.ts`, `firestore-web-driver.ts` |
| Integración con SDKs externos (Firebase) | `src/data/` | `firebase-client.ts`, `firebase-auth.ts`, `firebase-app-check.ts`, `firebase-auth-domain.ts`, `backend.ts` |
| Estado global, sesión, hidratación, acciones, DnD optimista, tema, toasts | `src/store/` | `src/store/notes-store.ts` |
| Componentes de la feature de notas | `src/components/notes/` | `NotesApp.tsx`, `Sidebar.tsx`, `Editor.tsx`, `FormattingToolbar.tsx`, `DragProvider.tsx` |
| Componentes de autenticación | `src/components/auth/` | `AuthDialog.tsx`, `EmailVerificationGate.tsx` |
| Buzón de sugerencias | `src/components/suggestions/` | `SuggestionFab.tsx` |
| Administración | `src/components/admin/` | `AdminSuggestionsPage.tsx`, `AdminUsersPage.tsx` |
| Componentes reutilizables sin lógica de negocio | `src/components/ui/` | `Modal.tsx`, `ConfirmDialog.tsx`, `AppLogo.tsx` |
| Registro de la PWA y service worker | `src/components/pwa/` y `public/` | `ServiceWorkerRegister.tsx`, `public/sw.js`, `public/icons/` |
| Aplicar el idioma inicial en el layout | `src/components/i18n/` | `LanguageBootstrap.tsx` |
| Utilidades genéricas | `src/lib/` | `src/lib/cn.ts`, `src/lib/clipboard-formatting.ts` |
| Rutas, layout, metadata, estilos globales | `src/app/` | `layout.tsx`, `page.tsx`, `globals.css`, `manifest.ts` |
| Tests unitarios | Junto al archivo fuente | `src/domain/notes.test.ts` |
| Tests de integración | Junto al módulo o en `src/data/` / `src/store/` | `src/store/notes-store.test.ts` |
| Smoke de UI (Playwright) | `e2e/` | `e2e/smoke.spec.ts` |
| Workflows de GitHub Actions | `.github/workflows/` | `smoke.yml`, `require-release.yml` |
| Documentación para agentes y humanos | `docs/` y `AGENTS.md` | este archivo |
| Skill para resumir el despliegue de `release` | `.agents/skills/release-deploy-notes/` | `SKILL.md` |
| Pendientes y backlog | `docs/todo.md` | lista viva de cosas por hacer |
| Retención, adquisición y monetización | `docs/growth-plan.md` | plan vivo con estados |

Reglas de ubicación:

- Una nueva feature de UI (p. ej. autenticación) va en
  `src/components/<feature>/`, no mezclada en `components/notes/`.
- Una implementación de persistencia (`LocalGuestRepository`,
  `FirebaseRepository`) va en `src/data/` e implementa `NotesRepository`
  (y `GuestRepository`/`CloudNotesRepository` si aplica). El SDK de Firebase
  solo puede importarse dentro de `src/data/` (`firebase-client.ts`,
  `firebase-auth.ts`, `firebase-analytics.ts`, `firestore-web-driver.ts`).
- `FirebaseRepository` no importa el SDK: depende de `FirestoreDriver`. Los
  tests usan `MemoryFirestoreDriver`; producción, `WebFirestoreDriver`.
- Las Security Rules viven en `firestore.rules` (raíz) y se configuran con
  `firebase.json`.
- Si un componente empieza a tener reglas de negocio (límites, validaciones),
  muévelas a `src/domain/notes.ts` y añade tests ahí.
- Si un helper solo lo usa un componente, déjalo en ese archivo; si lo usan dos
  o más, evalúa `src/lib/` (genérico) o `src/domain/` (regla pura).

## Nombres y exports

| Elemento | Convención | Ejemplo |
| --- | --- | --- |
| Componentes React | `PascalCase.tsx`, export nombrado | `export function Sidebar()` |
| Módulos no-componente | `camelCase.ts` / `kebab-case.ts` | `notes-store.ts`, `notes-repository.ts` |
| Clases / implementaciones | `PascalCase.ts` | `LocalGuestRepository.ts` |
| Tests | igual que el fuente + `.test.ts` | `notes.test.ts` |
| Constantes y límites | `UPPER_SNAKE_CASE` | `NOTE_LIMITS`, `GUEST_STORAGE_KEY` |
| Funciones / variables | `camelCase` | `validateNewNote`, `moveNoteInList` |
| Tipos e interfaces | `PascalCase` | `NotesRepository`, `RuleResult` |

- Usa **named exports** en componentes, store, dominio y datos. La única
  excepción son los archivos especiales de Next (`page.tsx`, `layout.tsx`), que
  requieren `export default`.
- Los mensajes visibles al usuario (toasts, errores, textos de UI) salen de
  `src/lib/i18n.ts`. Sin preferencia guardada, el idioma inicial sigue al
  navegador: español si el primer idioma soportado es `es`, e inglés en
  cualquier otro caso. La preferencia elegida se guarda en `mynotes:language`
  y gana sobre el navegador. Los comentarios y
  nombres de tests existentes están en inglés; mantén el idioma del archivo
  que edites.

## Límites cliente/servidor

- `"use client"` solo en archivos que usan hooks, eventos, APIs del navegador o
  el store. Hoy: todos los componentes de `src/components/**`,
  `src/store/notes-store.ts` y los módulos de `src/data/` que tocan Web
  Storage/Firebase en tiempo de ejecución.
- `src/domain/**`, `src/data/notes-repository.ts`, `firestore-driver.ts` y
  `auth-service.ts` deben ser seguros en servidor: sin `window`, `document` ni
  `localStorage` en el nivel de módulo.
- `LocalGuestRepository` recibe `StorageLike` por constructor; el singleton
  `getLocalGuestRepository()` toca `window.localStorage` de forma perezosa y
  solo se usa desde `src/data/backend.ts` en el cliente.
- `firebase-client.ts` inicializa app/auth/db de forma perezosa a partir de
  `NEXT_PUBLIC_FIREBASE_*`; no debe ejecutarse durante el SSR. No importes
  `firebase-client.ts` desde componentes ni desde el store.
- La configuración pública de Firebase vive en `.env.local` (plantilla
  `.env.example`). Nunca escribas claves privadas en variables `NEXT_PUBLIC_*`.
- `src/app/layout.tsx` incluye un script inline que aplica `data-theme` antes
  del primer pintado; no lo elimines ni lo muevas a un efecto de React.

## Imports y alias

- Usa el alias `@/` para imports entre capas y carpetas:
  `import { useNotesStore } from "@/store/notes-store";`.
- Los imports relativos se reservan para archivos hermanos
  (`import { Sidebar } from "./Sidebar";`) y tests junto a su fuente.
- Orden observado en el repo: dependencias externas, línea en blanco, imports
  `@/`, línea en blanco, imports relativos. Los imports de tipos van con
  `import type`.
- No importes `LocalGuestRepository` ni módulos de Firebase desde componentes.
  La UI pasa siempre por el store.
- El backend activo se inyecta con `configureNotesBackend()` (tests) o
  `createFirebaseBackend()` (producción); el store no debe llamar a
  `getLocalGuestRepository()` ni construir `FirebaseRepository` directamente
  fuera de `backend.ts`.

## Estado y UI

- Lee el store con selectores concretos:
  `const hydrated = useNotesStore((state) => state.hydrated);`.
- Las acciones y la lógica de orquestación viven en el store; los componentes
  solo disparan acciones y renderizan estado.
- **Actualizaciones optimistas con rollback:** guarda el estado previo, aplica
  el cambio, llama al repositorio y, si rechaza, restaura y muestra un toast
  (`moveNote`, `moveFolder`, `renameFolder`, `deleteFolder`, `deleteNote`,
  `restoreNote`, `restoreFolder`, `emptyTrash`).
- Feedback al usuario:
  - éxito/error genérico → `toast` de Sonner (`toast.error`, `toast.success`,
    `toast.info`);
  - límites de invitado → `GuestUpgradeModal` con `reason: "folders" | "notes" | "general"`; su CTA abre `AuthDialog` (`openAuthModal`);
  - errores de sesión → `authError` en el store, mostrado dentro de `AuthDialog`;
  - acción destructiva → `ConfirmDialog`.
- Sesión y auth: `AuthDialog` solo dispara acciones del store
  (`signInWithGoogle`, `signInWithEmail`, `signUpWithEmail`,
  `sendPasswordReset`). `EmailVerificationGate` usa
  `confirmEmailVerification`, `resendVerificationEmail` y `signOut`. El
  store expone `user`, `authStatus`, `authBusy`, `authError`, `authNotice` y
  `openAuthModal`. La tarjeta de cuenta del `Sidebar` muestra el usuario
  autenticado o el modo invitado. `signOut` se ofrece en el menú de
  configuración y pide confirmación en ese mismo menú.
- Textos de "este navegador" vs "tu cuenta": usa `authStatus === "authenticated"`
  (o `isGuest`) para elegir el copy; no asumas modo invitado fijo. El correo
  sin verificar no cuenta como cuenta lista para la nube.
- No añadas estado global nuevo fuera del store sin justificarlo.
- El tema se controla con `data-theme="light" | "dark"` en `<html>` y tokens
  semánticos definidos en `src/app/globals.css` (`bg-canvas`, `text-ink`,
  `text-muted`, `bg-accent`, `text-success`, etc.). Usa esos tokens antes que
  colores arbitrarios. El acento es el azul del logo (`#2660EA`); el verde de
  sincronización (`text-success`) se reserva para estados de guardado y
  confirmación. El formato inline usa tokens propios (`--mark-highlight-bg`,
  `--mark-highlight-ink`, `--code-bg`, `--code-line`, `--code-ink`,
  `--editor-selection`) que cambian por tema: en oscuro el resaltado es menta
  pastel con tinta oscura, no el amarillo del tema claro.
- Combina clases condicionales con `cn()` (`src/lib/cn.ts`).
- Iconos con `lucide-react`; si son decorativos, `aria-hidden="true"`.

## Errores y validación

- El dominio **no lanza** en validadores: devuelve `RuleResult` con
  `ruleOk()` / `ruleFail(code, message)`.
- El repositorio **lanza** `DomainRuleError` (con `code` y `message`) cuando se
  viola una regla.
- En el store, comprueba con `isDomainRuleError(error)` y decide entre
  `upgradeModal` o `toast.error`. Nunca dejes un error de regla sin feedback.
- Códigos actuales en `RuleErrorCode`: `GUEST_FOLDER_LIMIT`,
  `GUEST_NOTE_LIMIT`, `GUEST_TRASH_LIMIT`, `ACCOUNT_FOLDER_LIMIT`,
  `ACCOUNT_NOTE_LIMIT`, `ACCOUNT_TRASH_LIMIT`, `FOLDER_DEPTH_LIMIT`,
  `EMPTY_FOLDER_NAME`, `FOLDER_NAME_TOO_LONG`, `FOLDER_NOT_FOUND`,
  `NOTE_NOT_FOUND`, `INVALID_SAVE`.
- Para nuevas reglas: añade el código al union, implementa el validador puro en
  `domain`, revalídalo en el repositorio si aplica y añade tests en ambos lados.

## Reglas duras (no romper)

- No persistas el borrador vacío: una nota solo existe en almacenamiento tras
  el primer carácter real.
- El cuerpo de la nota es texto plano: no persistas HTML enriquecido. El
  formato inline se guarda aparte como `marks` (`{ type, start, end }[]` sobre
  `content`); la UI lo renderiza con spans y reconcilia rangos al editar. El
  editor copia y pega los formatos soportados mediante HTML semántico en el
  portapapeles, y convierte ese HTML a `marks` al pegar. También lee las
  marcas de Slack y el markdown del portapapeles. El HTML no se persiste. La
  tabulación escribe un `\t` por nivel al inicio del párrafo; los puntos `• `
  son un prefijo aparte, elegido en el menú de formato.
- Las reglas de formato inline (normalizar, activar/desactivar, limpiar rango,
  marcas en el cursor, reconciliar ediciones, construir segmentos, tabular
  párrafos y listas con puntos) viven en `src/domain/formatting.ts`,
  son puras y se testean en `formatting.test.ts`.
  El editor no debe construir el DOM de la nota con `innerHTML`. El HTML del
  portapapeles se parsea a texto y `marks`; no se inserta en la nota.
  Sin selección, activar un formato deja ese estilo listo para el siguiente
  texto; «Limpiar formato» sin selección limpia toda la nota.
- Al eliminar una carpeta, sus notas se conservan en la raíz ("Fuera de carpetas").
- Los límites de negocio viven en `NOTE_LIMITS` (`src/domain/notes.ts`):
  profundidad 5, invitado 1 carpeta / 2 notas / 2 en papelera, cuenta
  20 carpetas / 100 notas en total / 100 en papelera,
  nombre de carpeta 80, título 120.
- El store usa el repositorio activo inyectado; nunca `localStorage` directo
  para notas/carpetas. La persistencia local del invitado sigue pasando por
  `LocalGuestRepository`.
- Con sesión (`authStatus === "authenticated"`) los cupos de invitado no
  aplican; aplican 20 carpetas, 100 notas en total sin tope por carpeta,
  100 en papelera y profundidad 5. Sin sesión, invitado 1 carpeta / 2 notas / 2 en papelera.
- Migración invitado → nube: solo después de verificar el correo. Si la
  cuenta está vacía, snapshot en un único
  batch atómico y `clear()` local solo tras éxito. Si la cuenta ya tiene
  datos, preguntar y subir solo lo que quepa; lo que exceda un límite se
  queda en el navegador. Si falla, conservar lo local y avisar.
- No expongas claves privadas ni service accounts en `NEXT_PUBLIC_*`; solo la
  configuración pública documentada en `.env.example`.
- Si cambias una regla de dominio que afecte a campos persistidos, actualiza
  `firestore.rules` (y republícala en Firebase). Los tests unitarios nunca
  deben tocar Firebase real.
- Antes de tocar APIs de Next.js, consulta `node_modules/next/dist/docs/`
  (esta versión de Next tiene cambios respecto a versiones anteriores).

## Checklist para una feature nueva

1. ¿Hay reglas puras? → `src/domain/notes.ts` + tests en `notes.test.ts`.
2. ¿Hay persistencia nueva? → amplía `NotesRepository` y todas sus
   implementaciones + tests.
3. ¿Hay estado global? → acción en `src/store/notes-store.ts` + test en
   `notes-store.test.ts`.
4. ¿Hay UI? → componente en `src/components/notes/`, `src/components/auth/`
   (si es de sesión) o `ui/` si es genérico.
5. ¿Hay ruta/API? → `src/app/`.
6. ¿Decisión relevante? → ADR en `docs/decisions/`.
7. Si cambia una regla persistida, actualiza `firestore.rules` y republícala.
8. Ejecuta `npm test`, `npm run typecheck` y `npm run lint` (y `npm run build`
   si tocaste `src/app/` o configuración de Next).

## Ramas y pull requests

De momento, cada trabajo que vaya a un pull request se suma a la rama
`release`, apuntando a `master`. Si el pull request de `release` ya está
abierto, se actualiza su descripción con el trabajo nuevo. Una rama distinta
solo se crea cuando se pide de forma explícita. El detalle está en
`AGENTS.md`. Para resumir qué se desplegará al mergear, usa el skill
`.agents/skills/release-deploy-notes/SKILL.md`.
