# 0022 — Contador total de notas en la tarjeta de cuenta

- **Estado:** reemplazada por 0023
- **Fecha:** 2026-12-27

## Contexto

La tarjeta de cuenta mostraba las notas de la carpeta abierta o de «Sin
carpeta», con máximo 3 (ADR 0018). Al crear una carpeta, esa carpeta queda
seleccionada: una nota dentro y otra fuera hacía que el contador marcara
solo 1. El cupo de invitado ya contaba todas las notas activas.

## Decisión

El contador de notas de la cuenta muestra el total de notas activas, estén
dentro de una carpeta o en la raíz. Una cuenta no tiene un tope global de
notas (sí 3 por carpeta), así que esa cifra se muestra sin `/máximo` ni
barra de cupo. Carpetas (máximo 3) y papelera (máximo 5) siguen igual.

## Consecuencias

- El ADR 0018 deja de aplicar al conteo de notas de la carpeta abierta.
- El límite de 3 notas por carpeta no cambia; solo deja de usarse como
  denominador del contador inferior.
