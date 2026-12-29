# SyncNote — notas minimalistas en la nube

App de notas minimalista para escribir sin distracciones. Las cuentas se
sincronizan entre dispositivos con **Firebase Auth + Cloud Firestore** y, sin
sesión, sigue disponible el **modo invitado** 100 % local en el navegador.

Producción: [https://syncnote-live.vercel.app](https://syncnote-live.vercel.app)
(Vercel).

## Arrancar en local

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000). Si ese puerto está ocupado:

```bash
npm run dev -- -p 3070
```

y abre [http://localhost:3070](http://localhost:3070).

Requisitos: Node.js 20.9 o superior y npm.

### Configurar Firebase

1. Copia `.env.example` a `.env.local` y rellena las claves públicas de tu app
   web de Firebase (Project settings → General → Your apps):
   `NEXT_PUBLIC_FIREBASE_API_KEY`, `AUTH_DOMAIN`, `PROJECT_ID`,
   `STORAGE_BUCKET`, `MESSAGING_SENDER_ID`, `APP_ID` y, opcionalmente,
   `MEASUREMENT_ID` (activa Firebase Analytics en producción). Son identificadores públicos, no secretos; nunca pongas
   claves privadas ni service accounts en `NEXT_PUBLIC_*` ni las commitees.
2. En Firebase Console → **Authentication** → Sign-in method, activa
   **Google** y **Correo electrónico/contraseña**.
3. En **Authentication** → Settings → Authorized domains, añade el dominio de
   producción (`syncnote-live.vercel.app`; `localhost` ya viene por defecto).
4. En el cliente OAuth web de Google Cloud, añade la URI de redirección
   `https://syncnote-live.vercel.app/__/auth/handler` y conserva
   `https://<project-id>.firebaseapp.com/__/auth/handler`. En producción la
   app usa `syncnote-live.vercel.app` como `authDomain` y reenvía
   `/__/auth/*` a Firebase, para que Google muestre ese dominio.
5. En **Firestore Database**, crea la base de datos y publica las reglas de
   `firestore.rules` (consola o `firebase deploy --only firestore:rules` con
   `firebase.json`). Vuelve a publicarlas después de este cambio: ahora
   exigen correo verificado.
6. En **Authentication** → Templates, el correo de verificación puede
   quedarse con la plantilla de Firebase. El enlace vuelve a la app.
7. App Check (después de desplegar el cliente): crea una clave de sitio de
   reCAPTCHA Enterprise, sin `localhost` en los dominios de producción.
   Registra la app web en Firebase → Security → App Check. Pon la clave en
   `NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY` (Vercel y `.env.local`). Mira
   las métricas y solo entonces aplica App Check en Authentication y
   Firestore. En local, registra el token de depuración que imprime la
   consola del navegador. Sin la clave, App Check no se inicia.

Sin `.env.local`, la app muestra un error claro al intentar inicializar
Firebase; el modo invitado local sigue funcionando.

## Qué incluye la Fase 2

- **Cuentas reales** con Firebase Auth: Google (popup en escritorio, redirect
  en móvil) y correo/contraseña (iniciar sesión, crear cuenta y restablecer
  la contraseña). Sin magic link por límites del plan Spark. Crear una
  cuenta con contraseña envía un enlace; hasta confirmarlo, las notas de
  invitado siguen en este navegador.
- **Sincronización en Cloud Firestore** por usuario:
  `users/{uid}/folders/{folderId}` y `users/{uid}/notes/{noteId}`. El SDK de
  Firebase solo se importa dentro de `src/data/`. Con sesión, los cambios de
  otro dispositivo aparecen sin recargar. Si se cae la red, la nota queda en
  este dispositivo y se sube al reconectar.
- **Modo invitado como fallback**: sin sesión, las notas viven en
  `localStorage` (`mynotes:guest:v1`) con 1 carpeta y 2 notas como máximo.
- **Migración automática invitado → nube**: si la cuenta no tiene notas y hay
  datos locales, se suben en un único batch atómico conservando ids y después
  se limpia el almacenamiento local. Si el batch falla, no se borra nada local.
  Si la cuenta ya tiene datos, se pregunta si subir las notas de invitado que
  quepan. Lo que alcance el límite máximo de carpetas, notas o papelera se
  queda en este navegador; hay que cerrar sesión para verlas.
- **Editor de texto plano** con borrador efímero en memoria: crear una nota no
  escribe nada hasta que tecleas el primer carácter. Si sales sin escribir, el
  borrador se descarta sin dejar huérfanos.
- **Formato inline** para todos los usuarios: negrita, cursiva, subrayado,
  resaltado, código en línea y «Limpiar formato». Con texto seleccionado, el
  formato se aplica a esa selección; sin selección, lo que se escriba a
  continuación usa el formato activo. «Limpiar formato» actúa sobre la
  selección o, si no hay nada seleccionado, sobre toda la nota. El tamaño de
  texto tiene 3 pasos (`A−` / `A+`). El cuerpo sigue siendo texto plano y el
  formato se guarda como rangos `marks` (nunca HTML); el resaltado cambia
  con el tema (amarillo pastel en claro, menta pastel en oscuro).
- **Pegado y copiado con formato compatible**: al copiar o cortar, la nota
  lleva texto plano y el formato que ya soporta (negrita, cursiva, subrayado,
  resaltado y código). Al pegar desde Slack u otra app, esos mismos formatos
  se conservan. El cuerpo sigue siendo texto plano; el HTML del portapapeles
  no se guarda.
- **Tabulación por párrafos**: `Tab`, `Shift+Tab` y el botón de tabular
  sangran o desangran la línea del cursor o cada párrafo de la selección,
  sin añadir puntos. El botón de lista del menú de formato es el que pone
  `• ` en cada párrafo.
- **Panel lateral colapsable** con árbol de carpetas y notas, tarjeta de
  cuenta/invitado, cambio de tema y drawer en móvil. Con sesión muestra el
  usuario; cerrar sesión pide confirmación en el menú de configuración.
- **Tema claro/oscuro** persistido y aplicado antes de pintar (sin destello).
- **Drag & Drop** con `@dnd-kit/core`: arrastra notas a una carpeta, a la zona
  «Fuera de carpetas» o sobre otra nota para reordenar. Actualización optimista con
  rollback si el repositorio rechaza el movimiento.
- **Carpetas**: crear, renombrar en línea y eliminar. Al eliminar una carpeta,
  sus notas se conservan en «Fuera de carpetas»; en Firestore se hace en un batch
  atómico.
- **Límites de negocio** en `src/domain/notes.ts`, revalidados en cada
  repositorio y en las Security Rules (`firestore.rules`).
- **Toasts** de éxito/error con Sonner, confirmaciones para borrados y atajos
  `Ctrl/Cmd + N` (nueva nota) y `Escape` para cerrar modales.

## Arquitectura

```
src/
  domain/notes.ts                  Reglas puras: tipos, límites, validaciones,
                                   transiciones, títulos y conteo de palabras.
  domain/formatting.ts             Formato inline puro: rangos marks, reconciliación
                                   de ediciones y segmentos para la UI.
  data/notes-repository.ts         Contrato NotesRepository (+ GuestRepository,
                                   CloudNotesRepository) y tipos de snapshot.
  data/LocalGuestRepository.ts     Persistencia local del invitado (localStorage).
  data/FirebaseRepository.ts       Persistencia en Cloud Firestore por usuario.
  data/firestore-driver.ts         Abstracción de Firestore para tests.
  data/firestore-web-driver.ts     Driver real con el SDK de Firestore.
  data/MemoryFirestoreDriver.ts    Driver en memoria para tests.
  data/auth-service.ts             Contrato AuthService/AuthUser.
  data/firebase-auth.ts            Firebase Auth (Google, email/contraseña, reset y verificación).
  data/firebase-client.ts          Inicialización perezosa de app/auth/db y App Check.
  data/firebase-app-check.ts       App Check con reCAPTCHA; se omite si no hay clave.
  data/auth-errors.ts              Traducción de errores de Firebase Auth.
  data/backend.ts                  Backend inyectable en el store.
  store/notes-store.ts             Estado Zustand: sesión, hidratación, borrador
                                   efímero, CRUD, DnD optimista, migración, tema.
  components/notes/                UI: NotesApp, Sidebar, FolderNode, NoteRow,
                                   Editor, FormattingToolbar, DragProvider,
                                   NewNoteFab, modales.
  components/auth/                 AuthDialog (login/registro y reset) y la pantalla para confirmar el correo.
  components/ui/                   Modal y ConfirmDialog reutilizables.
  components/pwa/                  Registro del service worker en producción.
  app/                             Layout, página, estilos, favicon, manifiesto e imagen OG.
public/                            Service worker e iconos PNG de instalación.
firestore.rules                    Security Rules versionadas.
firebase.json                      Config de despliegue de reglas.
.env.example                       Plantilla de variables públicas de Firebase.
```

El store solo habla con `NotesRepository`; el backend activo se inyecta con
`configureNotesBackend()` / `createFirebaseBackend()`: `LocalGuestRepository`
sin sesión y `FirebaseRepository(uid)` con sesión. La UI nunca importa
Firebase ni repositorios directamente.

## Límites

| Concepto | Invitado (sin sesión) | Cuenta (con sesión) |
| --- | --- | --- |
| Carpetas | 1 | 20 |
| Notas | 2 | 100 en total, sin tope por carpeta |
| Papelera | 2 | 100 |
| Profundidad de carpetas | 5 | 5 |
| Longitud de nombre | 80 | 80 |
| Longitud de título | 120 | 120 |

Al superar un límite de invitado se abre `GuestUpgradeModal`, que invita a
crear cuenta y abre `AuthDialog`. Los límites de cuenta muestran el mismo diálogo
con el cupo alcanzado.

## Seguridad

- `firestore.rules` restringe lectura/escritura al propietario
  (`request.auth.uid == userId`) con correo verificado, valida campos
  permitidos, tipos, longitudes, `depth` 1–5 y `createdAt` inmutable en
  updates. No usa conteos.
- La configuración de Firebase del cliente son claves públicas por diseño; el
  control de acceso está en las reglas.
- Los tests unitarios nunca tocan Firebase real.

## Documentación

- [`AGENTS.md`](AGENTS.md): guía de entrada para agentes (comandos, reglas duras y enlaces).
- [`docs/architecture.md`](docs/architecture.md): capas, dependencias y flujo de datos.
- [`docs/conventions.md`](docs/conventions.md): dónde va cada archivo y patrones de código.
- [`docs/testing.md`](docs/testing.md): ubicación y estrategia de tests.
- [`docs/decisions/`](docs/decisions/README.md): ADRs con las decisiones tomadas.
- [`docs/roadmap.md`](docs/roadmap.md): estado por fases y dirección del proyecto.
- [`docs/todo.md`](docs/todo.md): backlog de pendientes.
- [`docs/growth-plan.md`](docs/growth-plan.md): plan de retención, adquisición y monetización.
- [`AGENTS.md`](AGENTS.md): reglas del repositorio, incluido el flujo de la
  rama `release` hacia `master`.
- [`.agents/skills/release-deploy-notes/SKILL.md`](.agents/skills/release-deploy-notes/SKILL.md):
  resumen corto de lo que se desplegará al mergear `release`, con cómo
  validarlo.

## Pruebas y calidad

```bash
npm test           # Vitest: dominio, repositorios, contrato, migración y store
npm run typecheck  # TypeScript estricto
npm run lint       # ESLint
npm run build      # Build de producción
```

## Próximas fases

- **Fase 3**: temas avanzados e interacciones ampliadas. La PWA instalable ya
  está: manifiesto, iconos y service worker.
- **Fase 4**: monorepo con Expo para la app móvil compartiendo dominio.
