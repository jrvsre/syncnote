# Todo

Backlog de pendientes. Lista viva de cosas por hacer o por estudiar; se irá
actualizando. El plan por fases vive en `docs/roadmap.md`.

Cuando un punto se cierre, márcalo como hecho o quítalo. Si se descarta,
indícalo aquí.

## Pendientes

Anotados el **2026-12-26**.

1. **Avatar de invitado y de cuenta.** Con la interfaz en inglés, el círculo
   de la tarjeta de invitado sigue mostrando `TÚ` (texto fijo en
   `Sidebar.tsx`). Hay que cambiarlo por el icono habitual de usuario
   desconocido: solo la silueta de una persona. Con sesión, el círculo debe
   mostrar una sola inicial: si hay nombre (por ejemplo el de Google), la
   primera letra de ese nombre; si solo hay correo, la primera letra del
   correo. Hoy `getInitials()` puede devolver dos letras.
2. **Título de la pestaña.** El `<title>` del layout sigue en español
   (`Notas — Minimalista`) aunque la app arranque en inglés. El nombre de la
   pestaña debe quedar: `SyncNote — Free Online Notes Taker — Notepad Online`.
3. **Pista del estado vacío.** En la pantalla sin notas, al final del mensaje
   «Your ideas, without noise.» aparece «You can also use the button or press
   Ctrl+N». Esa pista sobra y hay que quitarla.
4. **Sticky notes (por estudiar).** Valorar notas tipo sticky que se puedan
   arrastrar por toda la pantalla y agrandar o achicar, visibles aunque se
   cambie de carpeta o de nota, para dejar un apunte más presente.
5. **Dictado en computador (por estudiar).** Valorar un botón de dictado que
   escriba en la nota abierta. Antes de implementarlo, hay que estudiar cómo
   se elige el idioma: si un visitante, por ejemplo desde India, ya dicta en
   su idioma porque el sistema o el navegador lo interpretan así, o si depende
   de cómo se configure aquí (idioma de la app, del documento o de la API de
   reconocimiento de voz).
6. **Tabulación sin puntos automáticos.** Hoy `Tab` y `Shift+Tab` insertan o
   quitan el prefijo `• ` de cada párrafo (ADR 0007). `Tab` debe tabular el
   texto sin esos puntos. Los puntos solo aparecen cuando el usuario los elige
   en el menú de formato. En móvil hará falta un botón nuevo de tabular, con
   el mismo efecto que `Tab` en computador, y esa tabulación tiene que
   soportarse en las notas. Este cambio reemplaza la decisión del ADR 0007 y
   pide un ADR nuevo.
7. **Cupo de invitado más visible.** En la tarjeta de invitado, `Folders 1/1`
   y `Notes 2/2` siguen en tono oscuro y pasan desapercibidos. Conviene una
   animación o un efecto en esas barras que muestre que se van llenando o que
   ya se llenaron.
