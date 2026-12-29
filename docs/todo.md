# Todo

Backlog de pendientes. Lista viva de cosas por hacer o por estudiar; se irá
actualizando. El plan por fases vive en `docs/roadmap.md` y el de retención,
adquisición y monetización en `docs/growth-plan.md`.

Cuando un punto se cierre, márcalo como hecho o quítalo. Si se descarta,
indícalo aquí.

## Pendientes

Anotados el **2026-12-26**.

4. **Sticky notes (por estudiar).** Valorar notas tipo sticky que se puedan
   arrastrar por toda la pantalla y agrandar o achicar, visibles aunque se
   cambie de carpeta o de nota, para dejar un apunte más presente.
5. **Dictado en computador (por estudiar).** Valorar un botón de dictado que
   escriba en la nota abierta. Antes de implementarlo, hay que estudiar cómo
   se elige el idioma: si un visitante, por ejemplo desde India, ya dicta en
   su idioma porque el sistema o el navegador lo interpretan así, o si depende
   de cómo se configure aquí (idioma de la app, del documento o de la API de
   reconocimiento de voz).

Anotado el **2026-12-28**.

8. **Inicio desde el logo y el título Notes.** Al hacer clic en el icono o
   en el título Notes de arriba a la izquierda, volver a la vista inicial
   «Tus ideas, sin ruido» (o «Your ideas, without noise.»), la misma pantalla
   que aparece cuando no hay ninguna nota ni carpeta abierta. Es una forma
   rápida de limpiar lo que esté abierto en ese momento.
9. **Recordar última nota.** Añadir al menú de configuraciones una opción
   para recordar la última nota. Si está seleccionada, al abrir el sitio o
   recargar se abre esa última nota. Si está deseleccionada, siempre se
   muestra la vista inicial «Tus ideas, sin ruido», tanto al recargar como
   al visitar el sitio. Por defecto queda deseleccionada, igual que el
   comportamiento actual.
10. **Protección contra carga abusiva (por estudiar).** Hoy el invitado solo
    guarda en el navegador (1 carpeta y 2 notas) y la cuenta tiene cupos
    (100 notas, 20 carpetas y 100 en papelera), pero esos cupos se validan
    en el cliente. Las reglas de Firestore exigen dueño y forma de los
    campos, y no el tope de notas ni un tamaño máximo del cuerpo. Tampoco
    hay un freno de ritmo al crear notas, cuentas o sugerencias. Estudiar
    un tope de contenido por nota, cupos en las reglas o en servidor, y un
    límite a escrituras repetidas.

## Hechos

Cerrados el **2026-12-26**.

1. **Avatar de invitado y de cuenta.** El invitado muestra la silueta de una
   persona. Con sesión, el círculo muestra una sola inicial: la primera letra
   del nombre o, si no hay nombre, la del correo.
2. **Título de la pestaña.** El `<title>` queda
   `SyncNote — Free Online Notes Taker — Notepad Online`.
3. **Pista del estado vacío.** Se quitó «You can also use the button or press
   Ctrl+N».
6. **Tabulación sin puntos automáticos.** `Tab` y el botón de tabular sangran
   el texto sin `• `. Los puntos solo salen del menú de formato (ADR 0015).
7. **Cupo de invitado más visible.** Las barras de carpetas y notas se llenan
   con el uso y pulsan al llegar al cupo.
