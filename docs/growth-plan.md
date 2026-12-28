# Plan de crecimiento: retención, adquisición y monetización

Panorama de producto y negocio de SyncNote. Es un documento vivo: cada vez
que se avance en uno de estos puntos, se actualiza su estado aquí en el mismo
cambio. Los pendientes sueltos del producto siguen en `docs/todo.md` y las
fases técnicas en `docs/roadmap.md`.

Creado el **2026-12-27**. Última actualización: **2026-12-28**.

## Idea central

Cobrar cuando un grupo pequeño demuestre que vuelve a usar SyncNote. No hace
falta esperar a tener miles de usuarios: si a 100 personas no les aporta
suficiente valor para pagar algo, a 10 000 tampoco.

SyncNote ya tiene una buena entrada: el modo invitado permite escribir sin
registrarse.

## Cómo se actualiza

- Cada punto tiene un identificador estable (`G1`, `G2`…) y vive en una de
  estas secciones: **En curso**, **Siguiente**, **Pendiente**, **Hecho** o
  **Descartado**.
- Al empezar un punto, muévelo a **En curso**. Al terminarlo, muévelo a
  **Hecho** con la fecha y un resumen de lo que quedó.
- Si se descarta, muévelo a **Descartado** con el motivo.
- Actualiza la fecha de última actualización.
- Los puntos marcados como *(negocio)* dependen de acciones fuera del código.

## En curso

Nada por ahora.

## Siguiente

**G14. Correos de universidad o empresa.** El registro con correo y contraseña
solo acepta proveedores personales como Gmail u Outlook.

## Pendiente

### Retención

**G7. Captura rápida.** Un enlace como `/new` que abra directamente una nota
vacía, útil como marcador. Cambiar `Ctrl+N`, que Chrome y otros navegadores
reservan para abrir una ventana nueva.

**G8. Búsqueda y notas fijadas.** Con más de una docena de notas, encontrarlas
importa tanto como escribirlas.

**G9. Listas de tareas.** Casillas marcables que dan un motivo concreto para
reabrir una nota al día siguiente.

**G10. Exportación.** Exportar a texto o Markdown para dar tranquilidad y
facilitar la mudanza a SyncNote.

**G11. Revisar el borrado por inactividad.** Hoy quien vuelve después de 12
meses pierde sus notas en ese mismo momento. Avisar antes o dejar el borrado
en manos del administrador.

### Adquisición

**G12. Elegir un público concreto.** *(negocio)* "Notas online gratis"
compite con Google Keep, Apple Notes y Notion. El cuidado del pegado desde
Slack apunta a personas que trabajan en remoto y quieren un bloc rápido para
copiar, ordenar y volver a pegar texto con formato. Otra opción son
estudiantes que pasan del computador al teléfono. Probar uno durante unas
semanas y hablar con 10–15 de esos usuarios.

**G15. Dominio propio.** *(negocio)* Transmite más confianza que un subdominio
de Vercel cuando alguien va a guardar sus notas.

**G16. Primeros 50–200 usuarios.** *(negocio)* Publicar en comunidades del
nicho elegido, r/SideProject, r/productivity o Indie Hackers, con un video
corto de una nota que aparece al instante en el teléfono.

**G17. SEO por intención.** Páginas como "online notepad no sign up" o "bloc
de notas online" que lleven directo al editor.

**G18. Compartir una nota con enlace de solo lectura.** Incluir un botón
discreto de "Crear mi nota" para que cada nota compartida traiga personas
nuevas.

### Monetización

**G19. Probar la disposición a pagar.** Cuando un usuario recurrente llegue al
límite, mostrarle una oferta de SyncNote Pro con precio y un botón para
reservarla. Si varios hacen clic, cobrar de verdad.

**G20. Oferta de fundador.** Pago único o precio reducido de por vida para los
primeros 50–100 usuarios, con cupos limitados.

**G21. Infraestructura de cobro.**

- Confirmar el pago en servidor: una ruta de Next.js en Vercel o Cloud
  Functions, que requiere el plan Blaze de Firebase.
- Validar los cupos en servidor o en las reglas de Firestore. Hoy se validan
  en el navegador.
- Revisar el hosting: el plan Hobby de Vercel está pensado para uso no
  comercial.

**G22. SyncNote Pro.** Construir solo lo que el grupo recurrente esté
dispuesto a pagar. Ver las ideas de negocio más abajo.

## Hecho

**G1. Abaratar el guardado.** Hecho el 2026-12-27 (ADR 0024). Con sesión, los
cambios del editor se agrupan y se guardan tras 1 segundo sin escribir, o como
máximo cada 3 segundos. Las validaciones reutilizan los datos de la
sincronización en tiempo real, la carga inicial lee cada colección una vez y
mover notas se guarda en un solo lote.

**G2. Ampliar el cupo gratuito.** Hecho el 2026-12-27 (ADR 0025). Una cuenta
admite 100 notas, 20 carpetas y 100 notas en la papelera, sin tope por
carpeta. El invitado conserva 2 notas para empujar a crear cuenta. El aviso
al invitado indica el cupo real de la cuenta.

**G3. Medir la retención.** Hecho el 2026-12-27 (ADR 0026). Firebase
Analytics registra la primera nota, la creación de cuenta, las ediciones en
días posteriores, el uso en otro navegador y los límites alcanzados, sin
contenido de las notas. Falta confirmar en GA4 que los eventos llegan después
del despliegue.

**G4. Metadatos e imagen para compartir.** Hecho el 2026-12-28. El título, la
descripción y `applicationName` quedan en inglés con el nombre SyncNote. Hay
una imagen Open Graph de 1200×630 con el logo y esa misma descripción.

**G5. Recuperación de contraseña.** Hecho el 2026-12-28. En el inicio de
sesión, «Forgot password?» pide el correo y Firebase Auth envía el enlace de
restablecimiento. El mensaje de éxito es el mismo exista o no la cuenta.

**G6. PWA instalable.** Hecho el 2026-12-28. SyncNote se puede instalar desde
el navegador: hay manifiesto, iconos de 192 y 512 px, y un service worker que
cachea la carcasa de la app. Las notas de cuenta siguen en la caché de
Firestore; las de invitado, en este navegador. La app nativa en Expo queda
para la Fase 4.

**G13. Idioma inicial según el navegador.** Hecho el 2026-12-28. En la primera
visita, sin `mynotes:language`, la interfaz usa español si el navegador pide
`es` y inglés en cualquier otro caso. Si la persona ya eligió un idioma, esa
preferencia se mantiene.

## Descartado

- **Anuncios.** Contradicen la propuesta de escribir sin distracciones y
  rinden poco con una audiencia pequeña.

## Métricas

La señal más útil es cuántos usuarios vuelven a escribir en su segunda y
cuarta semana. Como referencia inicial, buscar que al menos un 20–25 % de
quienes crean cuenta sigan escribiendo en la cuarta semana. Con pocos
usuarios, lo más importante es que esa curva se estabilice.

| Evento | Cuándo se registra |
| --- | --- |
| `first_note_written` | Primera nota creada en una biblioteca vacía, una vez por navegador. |
| `sign_up` | Primera sesión de una cuenta recién creada. |
| `return_note_edit` | Una vez al día, al escribir en un día posterior al registro (o al primer día de escritura del invitado). Incluye `days_since_start` y `week_since_start`. |
| `second_device` | Inicio de sesión en un navegador nuevo con una cuenta que ya tenía datos. Es una aproximación. |
| `limit_reached` | Cada vez que se alcanza un cupo, con el código del límite. |

Para verlos: Firebase Console → Analytics, o Google Analytics 4. Conviene
registrar `user_type` y `limit_code` como dimensiones personalizadas,
`week_since_start` como métrica o dimensión personalizada, y marcar
`return_note_edit` como evento clave.

## Ideas de negocio

1. **Freemium con SyncNote Pro.** Es el modelo que mejor encaja. El plan
   gratuito cubre el uso normal y Pro añade notas y carpetas ilimitadas,
   historial de versiones, papelera de 30 días, temas, imágenes y notas
   protegidas con contraseña. Precio de prueba: 3–5 USD al mes, con descuento
   anual.
2. **Oferta de fundador.** Pago único o precio reducido de por vida para los
   primeros 50–100 usuarios. Valida rápido y da ingresos tempranos. Limitar
   los cupos para no cargar con costos indefinidos de demasiadas cuentas.
3. **Funciones de IA opcionales.** Resumir una nota, convertirla en lista de
   tareas, corregir el texto o buscar por significado. Tienen costo por uso,
   así que irían dentro de Pro con un cupo mensual. Deben ser opcionales y
   discretas para conservar el carácter minimalista.
4. **Especialización para un nicho.** Si un grupo concreto es el que más
   vuelve, Pro puede adaptarse a él. Trabajo remoto: plantillas de reuniones,
   fragmentos reutilizables y exportación con formato a Slack o correo.
   Estudiantes: organización por materia y resúmenes.
5. **Plan para equipos pequeños.** Carpetas compartidas y edición conjunta,
   cobradas por persona. Es la opción con más potencial de ingreso y la más
   compleja. Hoy, si dos dispositivos editan la misma nota a la vez, gana el
   último cambio, así que primero habría que resolver los conflictos de
   edición.

## Orden sugerido

1. ~~Abaratar el guardado, ampliar el cupo gratuito y medir la retención.~~
   (G1–G3)
2. ~~Corregir los metadatos, añadir recuperación de contraseña y hacer la
   app instalable.~~ (G4–G6)
3. ~~Idioma inicial según el navegador.~~ Traer usuarios de un solo nicho y
   conversar con quienes vuelven. (G12–G18). En código, el siguiente paso
   son los correos de universidad o empresa (G14); G12 es una decisión de
   negocio.
4. Ofrecer Pro a ese grupo con una oferta de fundador y construir solo lo que
   estén dispuestos a pagar. (G19–G22)

G7–G11 se pueden intercalar según lo que pidan los usuarios que vuelven.
