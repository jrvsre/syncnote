# 0023 — Cupo de 12 notas por cuenta

- **Estado:** aceptada
- **Fecha:** 2026-12-27

## Contexto

El ADR 0022 dejó el contador de notas de la cuenta como un total sin barra,
porque las notas sin carpeta no tenían límite. Hacía falta recuperar la
barra de cupo con un máximo real.

## Decisión

Una cuenta admite hasta 12 notas activas: 3 en cada una de sus 3 carpetas y
3 sin carpeta. La barra de notas de la tarjeta de cuenta muestra el total de
notas activas sobre `NOTE_LIMITS.ACCOUNT_MAX_NOTES` (12).

## Consecuencias

- Crear, mover o restaurar una nota sin carpeta respeta el límite de 3 y
  falla con `UNFILED_CAPACITY_LIMIT`. El diálogo explica que se puede crear o
  abrir una carpeta para añadir más notas.
- Las cuentas que ya tenían más de 3 notas sin carpeta las conservan y pueden
  editarlas; no pueden añadir otra ahí hasta bajar del límite.
- `firestore.rules` no cambia: los cupos se validan en el dominio y en los
  repositorios.
