# 0017 — Fusión de notas de invitado cuando la cuenta ya tiene datos

- **Estado:** aceptada
- **Fecha:** 2026-12-26

## Contexto

Si alguien creaba notas como invitado en un dispositivo y luego entraba a una
cuenta que ya tenía notas, la app no subía nada. Las notas locales quedaban
ocultas mientras la sesión seguía abierta, y el aviso no decía cómo volver a
verlas ni qué límite se había alcanzado.

## Decisión

Si la cuenta está vacía, las notas de invitado se suben como antes.

Si la cuenta ya tiene datos, se pregunta si subir las notas de invitado que
quepan o dejarlas solo en este navegador. La subida respeta los límites de
la cuenta: 3 carpetas, 3 notas por carpeta y 5 en la papelera. Nada de la
cuenta se sobrescribe. Lo que no cabe permanece en el navegador.

El mensaje nombra el límite alcanzado (carpetas, notas de una carpeta o
papelera), dice qué se subió y pide cerrar sesión para ver lo que quedó en
este navegador.

Las preguntas frecuentes viven en `/faq`.

## Consecuencias

- La regla de qué cabe vive en `planGuestMerge` (`src/domain/notes.ts`).
- `mergeGuestSnapshot` añade documentos nuevos y no pisa los de la cuenta.
- Las notas de invitado siguen sin guardarse en el servidor.
