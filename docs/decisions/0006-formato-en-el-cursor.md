# 0006 — Formato en el cursor y limpiar toda la nota

- **Estado:** aceptada
- **Fecha:** 2026-12-25

## Contexto

El ADR 0005 dejó el formato inline como rangos `marks` sobre texto plano, pero
la barra solo actuaba cuando había una selección. En un editor de notas lo
esperado es poder activar negrita, cursiva u otro estilo y seguir escribiendo
con ese formato, y poder limpiar toda la nota si no hay nada seleccionado.

## Decisión

Si hay texto seleccionado, los botones de formato siguen aplicando o quitando
la marca en ese rango. Si el cursor está colapsado, el mismo control activa o
desactiva un conjunto de marcas de tecleo: el texto que se escriba después
recibe exactamente esas marcas (`insertedMarkTypes` en
`applyMarksForEdit`), sin cambiar el texto ya guardado. Al mover el cursor, las
marcas de tecleo vuelven a las que heredaría la inserción en esa posición
(`getMarkTypesAtOffset`).

«Limpiar formato» con selección sigue limpiando solo ese rango. Sin selección,
limpia todas las marcas de la nota y deja el tecleo sin formato.

El modelo persistido no cambia: el cuerpo sigue siendo texto plano y el
formato sigue en `marks`. No hace falta republicar `firestore.rules`.

## Consecuencias

- El editor mantiene el estado efímero de marcas de tecleo; no se guarda en la
  nota ni en preferencias de UI.
- Pegar sigue insertando texto plano sin formato; el formato de tecleo no
  altera el portapapeles.
- El deshacer/rehacer del editor restaura también las marcas de tecleo junto
  con contenido, rangos y selección.
- Cualquier cambio futuro en la herencia al teclear debe actualizar
  `getMarkTypesAtOffset`, `applyMarksForEdit` y `formatting.test.ts`.
