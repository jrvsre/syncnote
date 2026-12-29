# Roadmap

Estado y dirección del proyecto. Última actualización: **Fase 2 implementada**
(Firebase Auth + Cloud Firestore, hosting en Vercel) y PWA instalable de la
Fase 3.

## Fase 1 — MVP web local (cerrada)

App 100 % cliente, sin backend ni registro; se conserva como modo invitado:

- Panel lateral colapsable con árbol de carpetas y notas; drawer en móvil.
- Editor de texto plano con borrador efímero en memoria (nada se persiste
  hasta el primer carácter real).
- Copiar/pegar en texto plano (solo `text/plain`).
- Tema claro/oscuro persistido y aplicado antes del primer pintado.
- Drag & drop con `@dnd-kit/core` y actualización optimista con rollback.
- Carpetas: crear, renombrar en línea, eliminar (las notas pasan a "Sin
  carpeta").
- Límites: 5 niveles de profundidad, 3 notas por carpeta, nombre 80 chars,
  título 120 chars; invitado: 1 carpeta, 2 notas y 2 en papelera.
- Modo invitado en `localStorage` (`mynotes:guest:v1`) con `dump` /
  `bulkInsert` / `clear`.
- Toasts con Sonner, confirmaciones de borrado, atajos `Ctrl/Cmd + N` y
  `Escape`.
- Tests Vitest de dominio, repositorio local y store.

## Fase 2 — Firebase: Auth + Cloud Firestore (actual, implementada)

Cuentas reales, sincronización y migración de datos locales:

- `FirebaseRepository` implementa `NotesRepository` sobre Cloud Firestore con
  datos por usuario (`users/{uid}/folders/{folderId}` y
  `users/{uid}/notes/{noteId}`). El SDK de Firebase solo se importa en
  `src/data/`, mediante un `FirestoreDriver` inyectable.
- Firebase Auth con **Google** (popup en escritorio, redirect en móvil) y
  **correo/contraseña** (login, registro y recuperación de contraseña). Sin
  magic link (límite del plan Spark). El registro con contraseña pide
  confirmar el correo antes de abrir la nube (ADR 0030).
- El cliente inicia App Check cuando hay clave de sitio. El bloqueo se
  activa en la consola después de revisar métricas (ADR 0031).
- `AuthDialog` reemplaza el antiguo modal informativo: `GuestUpgradeModal` y
  la tarjeta de cuenta del sidebar abren el login/registro real. Con sesión, el
  sidebar muestra el usuario; cerrar sesión vive en el menú de configuración
  y pide confirmación dentro del mismo menú, sin un diálogo a pantalla
  completa.
- Invitados y cuentas pueden enviar sugerencias. El administrador las revisa
  en `/admin/suggestions` y ve solo las cuentas inactivas 12 meses en
  `/admin/users`.
- Backend inyectado en el store (`configureNotesBackend()` /
  `createFirebaseBackend()`): el repositorio activo cambia entre
  `LocalGuestRepository` (sin sesión) y `FirebaseRepository(uid)` (con sesión).
- Cuentas autenticadas: 20 carpetas, 100 notas en total sin tope por carpeta,
  100 en papelera y profundidad 5 (ADR 0025). El invitado conserva 1 carpeta / 2 notas / 2 en papelera.
- Interfaz en inglés por defecto, con español seleccionable desde
  Configuración. El tema claro/oscuro también vive en ese menú.
- Migración invitado → nube: si la cuenta está vacía, `importGuestSnapshot()`
  escribe todo en un único batch atómico con los ids originales y solo
  entonces se limpia lo local. Si falla, se conservan los datos locales. Si la
  nube ya tiene datos, se pregunta si subir lo que quepa; el resto permanece
  en el navegador hasta cerrar sesión.
- `deleteFolder` en Firestore borra una carpeta vacía o mueve a la papelera
  una carpeta con notas, en un batch atómico; las mutaciones se serializan.
- Security Rules versionadas en `firestore.rules` (+ `firebase.json`):
  propiedad por `request.auth.uid`, correo verificado, campos permitidos,
  tipos, longitudes, `depth` 1–5 y `createdAt` inmutable en updates. Sin
  conteos.
- Tests: suite de contrato reutilizable para `NotesRepository`
  (`notes-repository.contract.ts`), `FirebaseRepository` contra
  `MemoryFirestoreDriver` (incluida la importación del snapshot) y store con
  backend fake (login, logout, límites, migración, errores).
- Configuración de cliente por variables públicas `NEXT_PUBLIC_FIREBASE_*`
  (plantilla en `.env.example`). Hosting en Vercel.
- **Formato inline en el editor** (disponible para todos los usuarios, sin
  gating): negrita, cursiva, subrayado, resaltado, código en línea y limpiar
  formato. Con selección se aplica al texto marcado; sin selección, el formato
  queda activo para lo que se escriba después. Sin selección, «Limpiar
  formato» limpia toda la nota. Tamaño de texto en 3 pasos
  (`sm | md | lg`) persistido en `mynotes:editor-text-size`. El cuerpo sigue
  siendo texto plano; el formato se guarda como rangos `marks` en la nota
  (ADR 0005 y 0006) y el resaltado cambia por tema (amarillo pastel en claro,
  menta pastel en oscuro). `firestore.rules` admite `marks` (lista ≤ 2000).
  Copiar y pegar conservan negrita, cursiva, subrayado, resaltado y código
  en ambos sentidos, también al traer texto desde Slack (ADR 0008, 0009 y 0010).
  Si Slack en iPhone copia el código entre acentos graves, el pegado quita
  esos acentos y aplica la marca `code`.
- Arrastrar notas y carpetas desde cualquier parte de la fila del panel
  lateral. Las carpetas se pueden soltar en otra carpeta o en la raíz.
- Papelera: al eliminar una nota se conserva 10 días, se puede restaurar o
  vaciar en cualquier momento, y pasado ese plazo se borra sola.
  La tabulación es por párrafo: `Tab`, `Shift+Tab` y el botón de tabular
  sangran o desangran el texto con un tabulador, sin puntos. Los puntos `• `
  solo aparecen desde el menú de formato.
- Cuentas: listeners en tiempo real y caché offline de Firestore (ADR 0016).
  Un cambio en un dispositivo aparece en los demás sin recargar. Sin red, la
  cuenta guarda en el dispositivo y sincroniza al volver la conexión.
- Guardado agrupado de ediciones y validaciones desde la sincronización en
  tiempo real (ADR 0024).
- Medición de retención con Firebase Analytics (ADR 0026).

### Deuda conocida / candidatos a limpieza

- No hay tests de componentes (ver `docs/testing.md`).
- Los cupos se validan en el cliente. Antes de cobrar hará falta validarlos
  en servidor o en las reglas de Firestore.
- Si dos dispositivos editan la misma nota a la vez, gana el `updatedAt` más
  reciente; no hay fusión carácter a carácter.
- La app desplegada necesita que el dominio de Vercel esté en Firebase Auth →
  Authorized domains y que los proveedores Google/Email estén activados.
  El cliente OAuth web también necesita
  `https://syncnote-live.vercel.app/__/auth/handler` (ADR 0029).

## Fase 3 — Temas avanzados y offline (siguiente)

- Temas avanzados / personalización.
- ~~PWA instalable (service worker y caché de la app).~~ Hecho el 2026-12-28.
  La caché de notas de cuenta sigue en Firestore; el service worker cubre la
  carcasa de la app y la instalación.
- Interacciones ampliadas.

## Fase 4 — Monorepo con Expo

- Monorepo con app móvil Expo/React Native compartiendo `src/domain` (por eso
  el dominio es puro y sin dependencias de React/Next/DOM).

## Qué NO hacer ahora

- No importar el SDK de Firebase fuera de `src/data/`.
- No exponer claves privadas ni service accounts con `NEXT_PUBLIC_*`; solo la
  configuración pública de la app web.
- No añadir otro backend/base de datos: el backend es Firebase (Auth +
  Firestore). Magic link no se usa por límites del plan Spark.
- No guardar ni exponer HTML enriquecido: el cuerpo de la nota es texto plano
  y el formato inline se persiste como rangos `marks` (nunca HTML). El
  portapapeles puede llevar HTML semántico solo para intercambiar esos
  formatos; la nota no guarda ese HTML. La tabulación usa un `\t` por nivel
  y los puntos `• ` solo cuando el usuario los pide.
- No duplicar límites de negocio fuera de `src/domain/notes.ts` ni reglas de
  formato fuera de `src/domain/formatting.ts`; si cambia una regla persistida,
  actualiza también `firestore.rules` y republica.
- No romper claves de almacenamiento (`mynotes:guest:v1`, `mynotes:theme`,
  `mynotes:sidebar`, `mynotes:editor-text-size`, `mynotes:language`) sin plan
  de migración.
- No tocar Firebase real en tests unitarios.

## Cómo se actualiza este documento

- Al cerrar o empezar una fase, mueve los puntos correspondientes y refleja el
  estado en `README.md` (resumen para humanos).
- Toda decisión técnica relevante se registra como ADR en `docs/decisions/`
  (contexto, decisión y consecuencias), no solo aquí.
- Si una tarea cambia de fase o se descarta, indícalo explícitamente.
- Los pendientes sueltos, sin fase asignada, van en `docs/todo.md`.
- El plan de retención, adquisición y monetización vive en `docs/growth-plan.md`.
