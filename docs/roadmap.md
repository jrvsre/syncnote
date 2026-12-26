# Roadmap

Estado y dirección del proyecto. Última actualización: **Fase 2 implementada**
(Firebase Auth + Cloud Firestore, hosting en Vercel).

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
  **correo/contraseña** (login y registro). Sin magic link (límite del plan
  Spark).
- `AuthDialog` reemplaza el antiguo modal informativo: `GuestUpgradeModal` y
  la tarjeta de cuenta del sidebar abren el login/registro real. Con sesión, el
  sidebar muestra el usuario y permite cerrar sesión.
- Backend inyectado en el store (`configureNotesBackend()` /
  `createFirebaseBackend()`): el repositorio activo cambia entre
  `LocalGuestRepository` (sin sesión) y `FirebaseRepository(uid)` (con sesión).
- Cuentas autenticadas: 3 carpetas, 3 notas por carpeta, 5 en papelera y
  profundidad 5. El invitado conserva 1 carpeta / 2 notas / 2 en papelera.
- Interfaz en inglés por defecto, con español seleccionable desde
  Configuración. El tema claro/oscuro también vive en ese menú.
- Migración invitado → nube: si la cuenta está vacía, `importGuestSnapshot()`
  escribe todo en un único batch atómico con los ids originales y solo
  entonces se limpia lo local. Si falla, se conservan los datos locales. Si la
  nube ya tiene datos, no se sobrescribe ni duplica; se avisa al usuario.
- `deleteFolder` en Firestore borra una carpeta vacía o mueve a la papelera
  una carpeta con notas, en un batch atómico; las mutaciones se serializan.
- Security Rules versionadas en `firestore.rules` (+ `firebase.json`):
  propiedad por `request.auth.uid`, campos permitidos, tipos, longitudes,
  `depth` 1–5 y `createdAt` inmutable en updates. Sin `exists()` ni conteos.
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
  La tabulación es por párrafo: el botón de puntos, `Tab` y `Shift+Tab`
  añaden o quitan un `• ` al inicio de cada párrafo afectado. Dos párrafos
  seleccionados reciben dos puntos.

### Deuda conocida / candidatos a limpieza

- No hay tests de componentes (ver `docs/testing.md`).
- `FirebaseRepository` relee la colección completa en cada validación de
  capacidad/profundidad (necesario para mantener las reglas simples y sin
  `exists()`/conteos en Security Rules). Si el volumen crece, valorar
  contadores o validaciones en backend.
- `getFolders`/`getNotes` no usan listeners en tiempo real: los cambios se
  sincronizan por escritura optimista del cliente; no hay resolución de
  conflictos entre dispositivos simultáneos.
- La app desplegada necesita que el dominio de Vercel esté en Firebase Auth →
  Authorized domains y que los proveedores Google/Email estén activados.

## Pendientes en el radar

Anotados el **2026-12-26**. Todavía no están implementados; sirven para no
perderlos de vista. Cuando se cierre uno, muévelo a la fase que corresponda o
márcalo como hecho.

1. **Avatar de invitado y de cuenta.** Con la interfaz en inglés, el círculo
   de la tarjeta de invitado sigue mostrando `TÚ` (texto fijo en
   `Sidebar.tsx`). Hay que cambiarlo por el icono habitual de usuario
   desconocido: solo la silueta de una persona. Con sesión, el círculo debe
   mostrar una sola inicial: si hay nombre (por ejemplo el de Google), la
   primera letra de ese nombre; si solo hay correo, la primera letra del
   correo. Hoy `getInitials()` puede devolver dos letras.
2. **Título de la pestaña.** El `<title>` del layout sigue en español
   (`Notas — Minimalista`) aunque la app arranque en inglés. El nombre de la
   pestaña debe quedar: `SyncNote — Free Online Notes Taker — Notepad Online`.
3. **Pista del estado vacío.** En la pantalla sin notas, al final del mensaje
   «Your ideas, without noise.» aparece «You can also use the button or press
   Ctrl+N». Esa pista sobra y hay que quitarla.
4. **Sticky notes (por estudiar).** Valorar notas tipo sticky que se puedan
   arrastrar por toda la pantalla y agrandar o achicar, visibles aunque se
   cambie de carpeta o de nota, para dejar un apunte más presente.
5. **Dictado en computador (por estudiar).** Valorar un botón de dictado que
   escriba en la nota abierta. Antes de implementarlo, hay que estudiar cómo
   se elige el idioma: si un visitante, por ejemplo desde India, ya dicta en
   su idioma porque el sistema o el navegador lo interpretan así, o si depende
   de cómo se configure aquí (idioma de la app, del documento o de la API de
   reconocimiento de voz).
6. **Tabulación sin puntos automáticos.** Hoy `Tab` y `Shift+Tab` insertan o
   quitan el prefijo `• ` de cada párrafo (ADR 0007). `Tab` debe tabular el
   texto sin esos puntos. Los puntos solo aparecen cuando el usuario los elige
   en el menú de formato. En móvil hará falta un botón nuevo de tabular, con
   el mismo efecto que `Tab` en computador, y esa tabulación tiene que
   soportarse en las notas. Este cambio reemplaza la decisión del ADR 0007 y
   pide un ADR nuevo.
7. **Cupo de invitado más visible.** En la tarjeta de invitado, `Folders 1/1`
   y `Notes 2/2` siguen en tono oscuro y pasan desapercibidos. Conviene una
   animación o un efecto en esas barras que muestre que se van llenando o que
   ya se llenaron.

## Fase 3 — Temas avanzados y offline (siguiente)

- Temas avanzados / personalización.
- PWA / offline (caché local de notas de cuenta y cola de sincronización).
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
  formatos; la nota no guarda ese HTML. La tabulación usa un `• ` por
  párrafo dentro de ese texto plano.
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
- Los pendientes sueltos que aún no tienen fase van en «Pendientes en el
  radar» hasta que se implementen, se muevan o se descarten.
