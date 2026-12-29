# 0029 — Mostrar el host de Vercel en el inicio de sesión con Google

- **Estado:** aceptada
- **Fecha:** 2026-12-28

## Contexto

En el móvil, Google Sign-In usa redirect. La pantalla de Google muestra el
`authDomain` de Firebase. Con el valor por defecto, esa pantalla dice
`syncnote-c4ae5.firebaseapp.com`, un nombre que no se parece a la app.

## Decisión

Mientras la app se sirve en `syncnote-live.vercel.app`, ese host es el
`authDomain`. Next.js reenvía `/__/auth/*` hacia
`https://syncnote-c4ae5.firebaseapp.com/__/auth/*` con un rewrite, sin
redirigir el navegador. En local se conserva el `authDomain` de
`NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`. El service worker deja pasar las rutas
`/__/`.

## Consecuencias

- En producción, Google puede mostrar «Ir a syncnote-live.vercel.app».
- El cliente OAuth web debe autorizar
  `https://syncnote-live.vercel.app/__/auth/handler`. La URI de
  `firebaseapp.com` se conserva para el desarrollo local.
- `syncnote-live.vercel.app` tiene que seguir en los dominios autorizados de
  Firebase Auth.
- Cuando exista un dominio propio, esta decisión se reemplaza para usar ese
  dominio como `authDomain`.
