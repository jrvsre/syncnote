# 0015 — Tabulación sin puntos automáticos

- **Estado:** aceptada
- **Fecha:** 2026-12-26
- **Reemplaza:** 0007

## Contexto

El ADR 0007 unía dos acciones distintas: `Tab` / `Shift+Tab` y el botón de
formato insertaban o quitaban el prefijo `• ` en cada párrafo. Eso hacía que
tabular el texto produjera siempre una lista con puntos.

## Decisión

`Tab` y el botón de tabular sangran el párrafo con un tabulador (`\t`) al
inicio de cada línea afectada, sin añadir puntos. `Shift+Tab` quita un nivel
de sangría. Los puntos `• ` solo aparecen cuando el usuario los elige en el
menú de formato. En móvil el botón nuevo de tabular tiene el mismo efecto
que `Tab`. La sangría y los puntos se guardan en el texto plano de la nota;
pueden combinarse (`\t• texto`). Enter continúa el prefijo de la línea
actual; Enter o Retroceso sobre un prefijo vacío lo quitan. Un borrador que
solo contiene tabuladores, puntos y espacios sigue siendo efímero.

Las notas antiguas que ya tienen `• ` conservan esos puntos como lista.

## Consecuencias

- Las reglas viven en `src/domain/formatting.ts` (`indentParagraphs`,
  `outdentParagraphs`, `toggleParagraphBullets`,
  `continueParagraphPrefixOnEnter`, `removeParagraphPrefixOnBackspace`) y se
  prueban en `formatting.test.ts`.
- El título y el conteo de palabras ignoran tabuladores iniciales y el
  prefijo `• `.
- El cuerpo sigue siendo texto plano; no hace falta cambiar `firestore.rules`.
