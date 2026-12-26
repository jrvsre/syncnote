# 0010 — Pegado del código que Slack copia con acentos graves

- **Estado:** aceptada
- **Fecha:** 2026-12-26
- **Extiende:** ADR 0009

## Contexto

En iPhone, Slack puede copiar un mensaje como texto plano y dejar el código
entre acentos graves: `` `archivo.png` ``. El pegado anterior no veía HTML ni
markdown, así que la nota mostraba los acentos y no el formato de código.

## Decisión

Si el HTML del portapapeles no trae marcas, y el texto plano contiene código
entre acentos graves, la nota quita esos acentos y guarda el fragmento como
marca `code`. El resto del texto se conserva igual.

## Consecuencias

- Lo que en Slack se ve como código puede verse igual en la nota aunque iPhone
  solo entregue texto plano.
- Un texto pegado que use acentos graves como código de Slack se interpreta
  como código, no como caracteres literales.
