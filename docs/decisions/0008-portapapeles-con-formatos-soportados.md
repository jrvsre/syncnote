# 0008 — Portapapeles con los formatos soportados

- **Estado:** aceptada
- **Fecha:** 2026-12-26
- **Reemplaza:** la regla de portapapeles solo `text/plain` del ADR 0005

## Contexto

El ADR 0005 dejó copiar, cortar y pegar en texto plano para no sacar estilos
del editor. En la práctica, lo que se ve en la nota no coincidía con lo que
aparecía en Slack, y el formato que Slack sí mostraba no volvía a la nota.

## Decisión

Copiar y cortar escriben `text/plain` y `text/html` semántico con los formatos
que la nota ya soporta: negrita, cursiva, subrayado, resaltado y código. Pegar
lee ese HTML, o estilos equivalentes como `<code>` y una fuente monoespaciada,
y lo convierte en texto plano más `marks`. Si no hay HTML usable, se pega el
texto plano sin formato.

El HTML del portapapeles no se guarda y no se inserta en el DOM de la nota.
Los colores del tema no viajan en la copia.

## Consecuencias

- Lo que se ve formateado en la nota puede verse igual en Slack, y el código u
  otros formatos soportados que vienen de Slack pueden verse igual en la nota.
- La conversión vive en `src/lib/clipboard-formatting.ts` y se prueba en
  `clipboard-formatting.test.ts`.
- Un formato que la nota no soporta, como un enlace o un color arbitrario, no
  se convierte en una marca nueva.
