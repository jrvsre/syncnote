# 0005 — Formato inline como rangos sobre texto plano

- **Estado:** aceptada
- **Fecha:** 2026-12-25

## Contexto

El editor necesita negrita, cursiva, subrayado, resaltado, código en línea y
limpiar formato por selección, disponible para todos los usuarios (invitado y
cuentas) y sin exponer estilos al copiar o pegar. Hasta ahora la nota era solo
`content: string` y una regla dura prohibía guardar HTML enriquecido. Guardar
HTML haría peligrosa la renderización, rompería el contrato de «texto plano» y
dificultaría compartir el modelo con la futura app Expo.

## Decisión

El cuerpo de la nota sigue siendo `content: string` (texto plano) y el formato
inline se persiste como una lista de rangos `marks: { type, start, end }[]`
sobre ese texto, con `type` en `bold | italic | underline | highlight | code`
(los offsets son índices UTF-16 sobre `content`, con `start` inclusivo y `end`
exclusivo). La lógica pura vive en `src/domain/formatting.ts`: normalizar y
parsear `marks`, activar/desactivar una marca sobre un rango, limpiar todas las
marcas de un rango, reconciliar rangos tras editar texto y construir segmentos
para la UI. `Note` y `EphemeralDraft` llevan `marks`, ambos repositorios los
persisten (`LocalGuestRepository` en `mynotes:guest:v1`, `FirebaseRepository`
en el campo `marks` del documento) y `firestore.rules` los admite como lista
acotada (≤ 2000). Los documentos antiguos sin `marks` se leen como `[]`.

La UI renderiza `content` + `marks` con spans temáticos (`note-bold`,
`note-italic`, `note-underline`, `note-highlight`, `note-code`) dentro de un
`contentEditable` controlado, sin generar HTML. Pegar, copiar, cortar y
«Copiar» la nota usan exclusivamente `text/plain`; el portapapeles nunca lleva
estilos. El resaltado usa tokens por tema: amarillo pastel con tinta oscura en
claro y menta pastel con tinta oscura en oscuro. El tamaño del texto del editor
es una preferencia global de UI con 3 pasos (`sm | md | lg`) persistida en
`mynotes:editor-text-size`, no forma parte de la nota.

## Consecuencias

- El modelo sigue siendo portable a Expo y el texto se puede copiar, buscar o
  exportar sin limpiar HTML.
- Los rangos deben mantenerse alineados al teclear, borrar, pegar o hacer
  undo/redo; el editor registra el rango exacto con `beforeinput` y delega en
  `applyMarksForEdit` / `reconcileMarksAfterTextChange`. Cualquier campo nuevo
  en `Note` debe actualizar dominio, ambos repositorios, tests y
  `firestore.rules`.
- `marks` no admite campos extra ni HTML: `parseStoredMarks` rechaza tipos
  desconocidos, rangos no enteros, vacíos o fuera de `content` en Firestore y
  snapshots; el repositorio local normaliza datos locales.
- Las reglas de Firestore validan el campo como lista de tamaño máximo, pero no
  la forma de cada elemento (el lenguaje de reglas no itera listas); la
  validación de forma se hace en `FirebaseRepository` al leer y escribir.
- El formato está disponible para todos los usuarios sin gating; si más
  adelante se limita por plan, el punto de decisión es la UI/estado, no el
  modelo de datos.
- Esta decisión precisa la regla histórica «sin HTML enriquecido» de los ADR
  anteriores: no se guarda HTML, pero sí rangos de formato separados del texto.
