# 0025 — Cupo total de 100 notas por cuenta

- **Estado:** aceptada
- **Fecha:** 2026-12-27
- **Reemplaza:** ADR 0023

## Contexto

El cupo de 12 notas, con 3 por carpeta, frenaba a quien usaba la app a
diario. El plan de crecimiento (`docs/growth-plan.md`) pide espacio
suficiente para que se forme el hábito.

## Decisión

Una cuenta admite 100 notas activas, 20 carpetas y 100 notas en la papelera.
Desaparece el tope por carpeta y el de notas sin carpeta. Crear o restaurar
por encima del total falla con `ACCOUNT_NOTE_LIMIT`. El invitado conserva
1 carpeta, 2 notas y 2 en papelera.

## Consecuencias

- La papelera iguala el total de notas para que cualquier carpeta pueda
  moverse a una papelera vacía.
- Mover una nota entre carpetas ya no depende de la ocupación del destino.
- Los textos de límites y de preguntas frecuentes toman los valores de
  `NOTE_LIMITS`.
- `firestore.rules` no cambia: los cupos se validan en el dominio y en los
  repositorios.
