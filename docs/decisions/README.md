# ADRs — Registro de decisiones de arquitectura

Registro de decisiones tomadas en este proyecto. Cada ADR es corto e inmutable:
si una decisión cambia, se crea un ADR nuevo que referencia y reemplaza al
anterior (no se reescribe el historial).

## Índice

- [0001 — Almacenamiento local-first en modo invitado](0001-local-first-guest-storage.md)
- [0002 — Interfaz `NotesRepository` como contrato de persistencia](0002-repository-interface.md)
- [0003 — Dominio puro compartido con la futura app Expo](0003-dominio-puro-compartido-con-expo.md)
- [0004 — Firebase (Auth + Cloud Firestore) como backend de Fase 2](0004-firebase-firestore-auth.md)
- [0005 — Formato inline como rangos sobre texto plano](0005-formato-inline-por-rangos.md)
- [0006 — Formato en el cursor y limpiar toda la nota](0006-formato-en-el-cursor.md)
- [0007 — Tabulación por párrafo con un punto por línea](0007-tabulacion-por-parrafo.md) (reemplazada por 0015)
- [0008 — Portapapeles con los formatos soportados](0008-portapapeles-con-formatos-soportados.md)
- [0009 — Pegado del formato que llega desde Slack](0009-pegado-desde-slack.md)
- [0010 — Pegado del código que Slack copia con acentos graves](0010-pegado-con-acentos-graves-de-slack.md)
- [0011 — Papelera de notas con retención de 10 días](0011-papelera-de-notas.md)
- [0012 — Límites de cuenta, papelera, idioma y ajustes](0012-limites-idioma-y-ajustes.md)
- [0013 — Carpetas en la papelera](0013-carpetas-en-la-papelera.md)
- [0014 — Paleta fría alineada con el logo](0014-paleta-fria-alineada-con-el-logo.md)
- [0015 — Tabulación sin puntos automáticos](0015-tabulacion-sin-puntos-automaticos.md)
- [0016 — Sincronización en tiempo real y caché offline de la cuenta](0016-sincronizacion-tiempo-real-y-offline.md)
- [0017 — Fusión de notas de invitado cuando la cuenta ya tiene datos](0017-fusion-notas-invitado-con-cuenta.md)
- [0018 — Dominio de correo, cupos de cuenta e inactividad](0018-dominio-correo-actividad-e-inactividad.md)
- [0019 — Sugerencias, administración e inactividad visible](0019-sugerencias-y-administracion.md)
- [0020 — Última actividad solo en el perfil de cuenta](0020-ultima-actividad-en-perfil.md)
- [0021 — Silenciar el aviso BloomFilter de Firestore](0021-silenciar-aviso-bloomfilter-firestore.md)
- [0022 — Contador total de notas en la tarjeta de cuenta](0022-contador-total-de-notas-de-cuenta.md) (reemplazada por 0023)
- [0023 — Cupo de 12 notas por cuenta](0023-cupo-de-12-notas-por-cuenta.md) (reemplazada por 0025)
- [0024 — Guardado agrupado y lecturas desde la sincronización](0024-guardado-agrupado-y-lecturas-desde-la-sincronizacion.md)
- [0025 — Cupo total de 100 notas por cuenta](0025-cupo-total-de-100-notas-por-cuenta.md)
- [0026 — Medición de retención con Firebase Analytics](0026-medicion-de-retencion-con-firebase-analytics.md)
- [0027 — PWA instalable con manifiesto y service worker](0027-pwa-instalable.md)
- [0028 — Idioma inicial según el navegador](0028-idioma-inicial-segun-el-navegador.md)
- [0029 — Mostrar el host de Vercel en el inicio de sesión con Google](0029-authdomain-en-el-host-de-vercel.md)
- [0030 — Verificar el correo antes de abrir la nube](0030-verificacion-de-correo.md)
- [0031 — App Check en el cliente de Firebase](0031-app-check.md)

> Nota: el ADR 0005 precisa la regla «sin HTML enriquecido» de los ADR
> anteriores: el cuerpo sigue siendo texto plano y el formato se guarda como
> rangos `marks`, nunca como HTML. El ADR 0006 añade el formato de tecleo sin
> selección y la limpieza de toda la nota. El ADR 0008 reemplaza la regla de
> portapapeles solo `text/plain` del ADR 0005: copiar y pegar conservan los
> formatos soportados, y la nota sigue sin guardar HTML. El ADR 0009 cubre el
> pegado desde Slack cuando el HTML no usa las etiquetas semánticas.

## Plantilla

```md
# NNNN — Título corto de la decisión

- **Estado:** propuesta | aceptada | reemplazada por NNNN
- **Fecha:** YYYY-MM-DD

## Contexto

Qué problema o restricción motivó la decisión.

## Decisión

Qué se decidió, en una o dos frases concretas.

## Consecuencias

Implicaciones positivas, costes y reglas que se derivan para el código.
```
