---
name: release-deploy-notes
description: Resume qué se va a desplegar al mergear la rama release a master, en viñetas cortas centradas en qué cambió y cómo validarlo en la UI. Úsalo cuando pregunten qué se va a desplegar, qué incluye este release, qué sale a producción al mergear release, o qué deberían validar al desplegar.
---

# Notas de despliegue de release

Responde solo con lo que entraría a producción al mergear `release` en `master`.

## Cuándo usarlo

- «Dime qué se va a desplegar»
- «Qué desplegaremos en este release»
- «Qué se va a desplegar después de mergear release»
- «Qué deberíamos validar al desplegar»

## Pasos

1. Trae el estado remoto: `git fetch origin master release`.
2. Compara `origin/master...origin/release`. Si `release` no existe en el remoto, usa la rama local `release`. Si no hay diferencia, dilo en una frase: no hay nada pendiente de desplegar.
3. Lee el diff, los commits y, si ayuda, la descripción del pull request abierto de `release` a `master`.
4. Agrupa por comportamiento visible para quien usa la app. No listes archivos, commits ni refactors internos.
5. Omite documentación, tests, skills y reglas de repositorio, salvo que el despliegue pida una acción fuera de la UI (por ejemplo republicar `firestore.rules` o añadir una variable de entorno). En ese caso, una sola viñeta al final.

## Respuesta

Escribe en el idioma de la pregunta. Por defecto, español.

Empieza con una línea: `Al mergear release se va a desplegar:`

Luego una viñeta por cambio, corta. Cada viñeta dice qué cambió y cómo validarlo:

- Se va a desplegar la recuperación de contraseña desde el inicio de sesión. Validar: abrir Sign in, pulsar Forgot password, pedir el enlace y ver el mensaje de éxito.
- Se va a desplegar el nuevo límite de notas de cuenta, de 100 a 120. Validar: con sesión, crear notas hasta el nuevo tope y ver que el aviso aparece en 120, no en 100.
- Se va a desplegar una opción nueva en Configuración llamada Editar perfil. Validar: abrir el menú de la cuenta, entrar a Configuración y comprobar que Editar perfil está y guarda el cambio.

Reglas de redacción:

- Viñetas cortas. Una o dos frases.
- Di dónde mirar en la UI y qué acción confirma el cambio.
- Si un cambio no se ve en la pantalla, di dónde validarlo (por ejemplo el menú del navegador para instalar la app, o Firebase Console para las reglas).
- No inventes cambios que no estén en el diff entre `master` y `release`.
- No añadas explicación larga, plan de pruebas ni lista de archivos.
