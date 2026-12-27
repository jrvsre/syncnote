# 0007 — Tabulación por párrafo con un punto por línea

- **Estado:** reemplazada por 0015
- **Fecha:** 2026-12-25

## Contexto

El editor necesita tabular el párrafo del cursor o los párrafos de una
selección. Esa tabulación tiene que verse como un punto por párrafo: si hay
dos párrafos, deben salir dos puntos, no un solo marcador que envuelva ambos.

## Decisión

Cada párrafo tabulado guarda el prefijo `• ` al inicio de su línea dentro del
`content` de texto plano. El botón de puntos, `Tab` y `Shift+Tab` aplican o
quitan ese prefijo en cada párrafo afectado. Un párrafo vacío también puede
tabularse (`• `). Enter en un párrafo tabulado continúa el punto en la línea
siguiente; Enter o Retroceso sobre un punto vacío lo quitan.

El prefijo forma parte del texto, así que copiar en `text/plain` conserva los
puntos y no hace falta un campo nuevo ni cambiar `firestore.rules`. El título
y el conteo de palabras ignoran esos prefijos. Un borrador que solo contiene
puntos y espacios sigue siendo efímero.

## Consecuencias

- Las reglas viven en `src/domain/formatting.ts` (`toggleParagraphTabs`,
  `setParagraphTabs`, `continueParagraphTabOnEnter`,
  `removeParagraphTabOnBackspace`) y se prueban en `formatting.test.ts`.
- El portapapeles sigue siendo solo `text/plain`: copiar o cortar una nota
  con formato o con puntos no expone HTML.
- Un cambio futuro de marcador o de niveles de sangría debe actualizar el
  prefijo, el título, el conteo de palabras y el ciclo del borrador vacío.
