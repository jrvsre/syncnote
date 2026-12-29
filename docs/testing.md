# Testing

Runner: **Vitest**. Configuración en `vitest.config.mts`:

- `environment: "node"` (sin DOM real).
- `include: ["src/**/*.test.ts"]`.
- Alias `@` → `./src`.

## Comandos

```bash
npm test           # Vitest en una pasada
npm run test:smoke # Playwright: smoke de UI (después de npm run build)
npm run typecheck  # tsc --noEmit
npm run lint       # ESLint
npm run build      # build de producción
```

Antes de dar por terminado un cambio: `npm test`, `npm run typecheck` y
`npm run lint`. Ejecuta también `npm run build` si tocaste `src/app/`,
`next.config.ts` o dependencias. Si el cambio afecta un flujo crítico de la
UI, corre también `npm run build && npm run test:smoke`.

## Dónde van los tests

Los tests van **colocados junto al archivo que prueban** (misma carpeta):

```
src/domain/notes.test.ts                     Reglas puras, queries y transiciones
src/domain/formatting.test.ts                Marcas inline: normalizar, toggle, limpiar, reconciliar, segmentos
src/lib/clipboard-formatting.test.ts         HTML del portapapeles: serializar y leer formatos soportados
src/lib/account-avatar.test.ts               Inicial única del avatar de cuenta
src/lib/site-metadata.test.ts                Nombre, título y descripción públicos
src/data/firebase-auth-domain.test.ts        Host de authDomain en producción y fuera de ella
src/data/firebase-app-check.test.ts          Clave de App Check, proveedor y token de depuración local
src/data/LocalGuestRepository.test.ts        Persistencia local + límites + migración
src/data/FirebaseRepository.test.ts          Firestore fake: límites de cuenta, batch, snapshot
src/data/live-collection-driver.test.ts      Lecturas desde el snapshot en vivo
src/data/pending-edit-journal.test.ts        Copia local de ediciones pendientes
src/data/retention-tracker.test.ts           Eventos de retención y su deduplicación
src/store/note-save-scheduler.test.ts        Agrupación de guardados
src/data/suggestions-repository.test.ts      Buzón de sugerencias: alta, papelera y purga
src/data/admin-accounts.test.ts              Solo cuentas inactivas 12 meses y flag de admin
src/domain/password.test.ts                  Contraseña nueva: longitud, letra y número
src/domain/suggestions.test.ts               Búsqueda, paginación y validación del buzón
src/data/MemoryFirestoreDriver.ts            Driver Firestore en memoria para tests
src/data/notes-repository.contract.ts        Suite de contrato compartida (no es *.test.ts)
src/store/notes-store.test.ts                Store: sesión, migración, DnD, borrador, tema
```

| Tipo | Patrón de archivo | Ubicación | ¿Hay hoy? |
| --- | --- | --- | --- |
| Unitario | `*.test.ts` | Junto al módulo (`src/<capa>/`) | Sí |
| Integración | `*.integration.test.ts` | Junto al módulo o en `src/data/` / `src/store/` | Sí, vía tests que integran store + repositorios reales/fake |
| Componentes / UI | `*.test.tsx` | Junto al componente | No (ver más abajo) |
| Smoke de UI | `e2e/*.spec.ts` | `e2e/` | Sí, Playwright |

Notas:

- `*.integration.test.ts` ya cumple el `include` actual (`src/**/*.test.ts`)
  porque termina en `.test.ts`; no hace falta tocar la config para añadirlos.
- No crees una carpeta `tests/` paralela: el repo sigue la convención de tests
  colocados.
- Los archivos de test están incluidos en `tsconfig.json`, así que
  `npm run typecheck` también los valida.

## Cómo se escriben los tests (patrones del repo)

- **Sé determinista:** `LocalGuestRepository` acepta `storage`, `now` y `newId`
  por constructor. `FirebaseRepository` acepta un `FirestoreDriver` inyectado
  (en tests `MemoryFirestoreDriver`) más `now` y `newId` fijos, en lugar de
  usar `Date.now()`, `Math.random()` o Firebase real.
- **Sustituye el navegador, no la lógica:** `notes-store.test.ts` usa
  `vi.stubGlobal("window" | "document", ...)`, un `MemoryStorage` propio y
  reinicia el store en `beforeEach`. No se mockea el dominio ni los
  repositorios en los tests del store.
- **Backend fake vía contrato:** para probar sesión y migración el store usa
  `configureNotesBackend({ auth, getGuestRepository, createCloudRepository })`.
  El fake de auth permite simular login, logout y errores (`failNext`) y el
  repositorio de nube es un `FirebaseRepository` real contra
  `MemoryFirestoreDriver`. Los tests nunca instancian el SDK de Firebase ni
  llaman al proyecto real.
- **Mockea solo el borde externo:** `sonner` se mockea con `vi.mock("sonner", ...)`
  para poder afirmar qué toasts se dispararon sin montar React.
- **Aserciones sobre efectos observables:** estado del store, resultado de
  funciones puras, snapshot crudo en la clave `mynotes:guest:v1` o error
  `DomainRuleError` con su `code`.
- **Sin snapshots** de archivos completos ni tests dependientes de hora real.
- Los tests actuales usan `describe`/`it` en inglés; mantén el estilo del
  archivo que edites.

## Qué probar en cada capa

| Capa | Qué cubrir |
| --- | --- |
| `src/domain/notes.ts` | Límites (`NOTE_LIMITS`), validadores (`validateCreateFolder`, `validateNewNote`, `validateMoveNote`, `validateMoveFolder`, `validateFolderName`), transiciones (`moveNoteInList`, `applyFolderDeletion`, `applyFolderMove`), papelera (`isTrashExpired`) y queries (`getFolderPath`, `deriveNoteTitle`, etc.) incluyendo casos límite y entradas inválidas, y `planGuestMerge`. |
| `src/domain/formatting.ts` | `normalizeMarks`, `parseStoredMarks`, `toggleMark`, `clearMarksInRange`, `getActiveMarkTypes`, `getMarkTypesAtOffset`, `applyMarksForEdit` (incluida herencia explícita en el cursor), `reconcileMarksAfterTextChange`, `diffTextEdit`, `buildTextSegments`, `sliceMarks`, tabulación por párrafo (`indentParagraphs`, `outdentParagraphs`), listas con puntos (`toggleParagraphBullets`, continuar/quitar el punto) y límites de `marks`, incluyendo rangos fuera de límites, solapes, splits y pegado sin herencia. |
| `src/lib/clipboard-formatting.ts` | Serializar marcas a HTML semántico, leer código/negrita/cursiva/subrayado/resaltado desde HTML de Slack (incluidas `c-mrkdwn__code` y `data-stringify-type`), markdown del portapapeles, acentos graves de código en texto plano, saltos de línea, y el fallback a texto plano. |
| `src/lib/account-avatar.ts` | Inicial única a partir del nombre o del correo. |
| `src/domain/email-domain.ts` | Dominios de correo permitidos al crear una cuenta. |
| `src/domain/account-activity.ts` | Inactividad de 12 meses según `lastActiveAt`. |
| `src/data/account-activity.ts` | `lastActiveAt` en `accountProfiles` y borrado de notas tras 12 meses. |
| `src/data/LocalGuestRepository.ts` | Persistencia entre instancias, validación duplicada de reglas con `DomainRuleError`, corrupción/ausencia de storage, notas antiguas sin `marks`, `dump` / `bulkInsert` / `clear`. Comparte la suite de contrato. |
| `src/data/FirebaseRepository.ts` | Suite de contrato + cupo de cuenta (20 carpetas, 100 notas en total, 100 en papelera), `loadLibrary`, `saveNotePlacements`, serialización de escrituras, rollback de batch al borrar carpeta, forma de los documentos (incluido `marks` como rangos), notas antiguas sin `marks`, `marks` corruptos, documentos corruptos, `importGuestSnapshot` (éxito atómico con `marks`, fallo sin efectos, validación previa) y `subscribeLibrary`. |
| `src/lib/i18n.ts` | Diccionario inglés/español, interpolación e idioma inicial según la preferencia guardada o el navegador |
| `src/lib/site-metadata.ts` | Nombre, título, descripción y URL públicos del sitio |
| `src/app/manifest.ts` | Manifiesto instalable: nombre, `display` e iconos de 192 y 512 |
| `src/lib/device.ts` | Detección de teléfono para los botones de deshacer/rehacer |
| `src/data/MemoryFirestoreDriver.ts` | Infraestructura de tests: no se prueba en aislamiento; replica `list`/`set`/`delete`/`commit` atómico y fallos simulados. |
| `src/store/notes-store.ts` | Hidratación, borrador efímero (no se persiste vacío), CRUD optimista con rollback, `marks` al materializar/editar/limpiar, tamaño de texto del editor persistido, DnD y reordenado, tema/sidebar persistidos, cupos de invitado, login/logout, recuperación de contraseña, verificación de correo (sin migrar ni cargar la nube hasta confirmar), carga de notas de la cuenta, cambios remotos en tiempo real, guardado agrupado, migración local→nube (éxito, fallo, nube con datos y subida parcial), errores de auth y apertura del diálogo de auth desde límites. |
| `src/data/firebase-app-check.ts` | Sin clave de sitio no hay App Check; en producción se ignora el token de depuración; en localhost se activa. |
| `src/app/**` | Route handlers, server actions o metadata con lógica propia (`manifest.ts`). Las reglas de notas siguen viviendo en `domain`. |

## Tests de integración

Patrones actuales:

- **Suite de contrato del repositorio:** `notes-repository.contract.ts`
  exporta `runNotesRepositoryContract(name, { createRepository, reset })` y
  valida el mismo comportamiento contra `LocalGuestRepository` y
  `FirebaseRepository` (persistencia, validaciones, CRUD, movimiento, borrado
  de carpeta, notas huérfanas).
- **Store + repositorio real/fake:** `notes-store.test.ts` ejecuta el store real
  contra `LocalGuestRepository` (storage en memoria), `FirebaseRepository` y
  `MemoryFirestoreDriver`, y un `AuthService` fake inyectado con
  `configureNotesBackend`.
- **Migración local → nube:** se prueba `dump()` →
  `importGuestSnapshot()` → `clear()` sin pérdida de datos, el fallo del batch
  sin estado parcial ni borrado local, y el caso de cuenta con notas propias.

No se usa Firebase real en tests unitarios. Si en el futuro se añade un
`*.integration.test.ts`, debe cumplir el mismo `include` y seguir sin tocar
producción (emulador o driver en memoria).

## Smoke de UI

Los flujos críticos de la interfaz se cubren con Playwright en `e2e/smoke.spec.ts`.
Corren contra el build de producción en modo invitado, sin Firebase real.

Escenarios actuales:

- Carga del espacio vacío.
- Crear una nota y conservarla al recargar.
- Crear una carpeta y mantener visible la sección «Fuera de carpetas».
- Mover una nota a una carpeta y devolverla fuera de carpetas.
- Enviar una nota a la papelera y restaurarla.

`npm run test:smoke` arranca `next start`. Antes hay que ejecutar `npm run build`.
El workflow `.github/workflows/smoke.yml` corre todos los días a las 03:00
hora de Colombia y también se puede disparar a mano eligiendo la rama.

Estos tests deben seguir siendo cortos: el job de GitHub Actions tiene un
tope de 5 minutos. No añadas escenarios lentos ni de cuenta/Firebase al smoke.

## Tests de componentes (no disponibles todavía)

No hay soporte para renderizar React en tests unitarios:

- `environment` es `"node"`.
- No están instalados `jsdom` / `happy-dom` ni `@testing-library/react`.

Si necesitas tests de componentes, primero añade esas dependencias y
configura el entorno (por archivo con `// @vitest-environment jsdom` o
creando un project/config aparte en `vitest.config.mts`). Actualiza este
documento y `package.json` en el mismo cambio. No escribas tests de componentes
asumiendo que `document` real existe. El smoke de UI no sustituye esa capa:
usa Playwright contra la app en marcha.

## Mantenimiento

- Si cambias la configuración de Vitest (`include`, `environment`, alias) o
  de Playwright (`playwright.config.ts`, `e2e/`), actualiza este documento.
- Si añades una capa o carpeta nueva, añade su fila en la tabla de "Dónde van
  los tests".
