# 0030 — Verificar el correo antes de abrir la nube

- **Estado:** aceptada
- **Fecha:** 2026-12-29

## Contexto

Crear una cuenta con correo y contraseña abría Firestore al momento. Un
script podía registrar muchas cuentas sin controlar el buzón. La
configuración pública de Firebase permite llamar a Auth fuera de la app, así
que un filtro solo en la interfaz no basta.

## Decisión

Una cuenta de contraseña sigue iniciando sesión, pero la biblioteca en la
nube, la migración de notas de invitado y el perfil de actividad esperan a
que Firebase marque `emailVerified`. Mientras tanto la app muestra una
pantalla para confirmar el correo, reenviar el enlace o usar otra cuenta.
Las notas de invitado se quedan en el navegador.

`firestore.rules` exige `request.auth.token.email_verified == true` para
leer o escribir datos de la cuenta, para el perfil y para la administración.
Una sugerencia sin sesión sigue permitida. Con sesión, el remitente también
necesita el correo verificado. Las cuentas de Google suelen llegar ya
verificadas.

La sesión se observa con `onIdTokenChanged`, y al pulsar «Ya lo confirmé» se
recarga el usuario y se fuerza un token nuevo. `onAuthStateChanged` no avisa
cuando solo cambia la verificación.

## Consecuencias

- Hay que republicar `firestore.rules`. Hasta entonces, un cliente modificado
  todavía podría escribir sin verificar el correo.
- Las cuentas de contraseña creadas antes de este cambio verán la pantalla
  de confirmación en la siguiente visita, hasta que verifiquen el correo.
- El plan Spark limita los correos de verificación. Un envío fallido no borra
  la cuenta: la pantalla permite reenviarlo.
- Esta regla no sustituye App Check ni un tope de escrituras.
