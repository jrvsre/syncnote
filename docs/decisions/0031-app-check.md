# 0031 — App Check en el cliente de Firebase

- **Estado:** aceptada
- **Fecha:** 2026-12-29

## Contexto

La configuración web de Firebase es pública. Sin una prueba de que la
petición sale de la app, Auth y Firestore se pueden llamar desde un script.
La verificación de correo frena cuentas desechables, pero no esas llamadas.

## Decisión

El cliente inicializa App Check en `src/data/firebase-client.ts` antes de
Auth o Firestore, con reCAPTCHA Enterprise invisible. Si
`NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY` está vacía, no se inicializa, para
que el modo invitado y el desarrollo local sigan funcionando.

En `localhost` se usa el proveedor de depuración. El token de depuración no
se acepta fuera de ese host. La aplicación de App Check (bloquear peticiones
sin token válido) se activa en la consola de Firebase después de mirar las
métricas, primero Auth y Firestore.

## Consecuencias

- Hay que crear la clave de sitio, registrar la app web en App Check y poner
  la clave en Vercel y en `.env.local`.
- En local, el token de depuración hay que registrarlo en la consola antes
  de aplicar App Check. `localhost` no se añade a la clave de reCAPTCHA de
  producción.
- Aplicar App Check sin desplegar antes este cliente cortaría el inicio de
  sesión y la sincronización.
- App Check no reemplaza la verificación de correo ni las reglas de
  Firestore.
