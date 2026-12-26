# 0009 — Pegado del formato que llega desde Slack

- **Estado:** aceptada
- **Fecha:** 2026-12-26
- **Extiende:** ADR 0008

## Contexto

El ADR 0008 dejó copiar y pegar con HTML semántico. Copiar de la nota a Slack
conservaba el código, pero al traer de Slack el mismo fragmento la nota lo
recibía en texto plano. Slack no siempre copia `<code>`: también usa
`c-mrkdwn__code`, `data-stringify-type="code"` y, en algunos clientes, markdown
con acentos graves. En iPhone el evento de pegado puede exponer solo texto
plano aunque el portapapeles todavía tenga el formato.

## Decisión

Al pegar se leen esas marcas de Slack y, si el HTML no trae formato, el
markdown del portapapeles cuando describe el mismo texto visible. Si el evento
no entrega marcas, el navegador puede insertar el pegado nativo y el editor
recupera negrita, cursiva, subrayado, resaltado y código desde ese DOM. La nota
sigue guardando solo texto plano y `marks`.

## Consecuencias

- Lo que Slack muestra como código, negrita u otro formato soportado puede
  verse igual al pegarlo en la nota.
- El HTML pegado no se guarda. Tras recuperar las marcas, el editor vuelve a
  sus propios spans.
- Un portapapeles que solo contiene texto plano, sin HTML, markdown ni pegado
  enriquecido, sigue entrando sin formato.
