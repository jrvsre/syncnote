# 0014 — Paleta fría alineada con el logo

- **Estado:** aceptada
- **Fecha:** 2026-12-26

## Contexto

El icono de SyncNote pasó de una pluma naranja a una marca azul (`#2660EA`)
con flechas de sincronización verdes (`#13B784`). La interfaz seguía usando
papel cálido y acento terracota, así que el logo y los botones ya no
combinaban. SyncNote es un bloc para escribir sin distracciones, con modo
claro/oscuro y sincronización en la nube: necesita neutros calmados, un solo
acento para acciones y un verde reservado para estados de guardado.

## Decisión

Adoptar una paleta fría de papel/pizarra, con el azul del logo como acento
principal y el verde de sincronización solo para confirmaciones:

- Claro: lienzo `#F6F8FB`, panel `#EEF2F7`, tinta `#1B2433`, acento sólido
  `#2660EA`.
- Oscuro: lienzo `#12151C` (sin negro puro), panel `#0E1117`, tinta `#E8EDF5`,
  el mismo azul sólido `#2660EA` con texto blanco.
- `text-success` (`#0A7556` / `#3DDBA8`) marca «Guardado» y los toasts de
  éxito.

Los tokens siguen en `src/app/globals.css`. El resaltado inline se mantiene
funcional (amarillo en claro, menta en oscuro) y no usa el acento de marca.

## Consecuencias

- Botones, FAB, foco, selección y estados activos leen el azul del logo.
- El verde no compite con las acciones primarias.
- `themeColor` del layout usa los nuevos lienzos claro y oscuro.
