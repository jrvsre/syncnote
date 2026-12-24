# Notas — Fase 1 (MVP web local)

App de notas minimalista para escribir sin distracciones. Esta primera fase es
100% local: funciona en el navegador sin registro, sin servidor de datos y sin
dependencias externas.

## Arrancar en local

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000). Si ese puerto está ocupado:

```bash
npm run dev -- -p 3070
```

y abre [http://localhost:3070](http://localhost:3070).

Requisitos: Node.js 20.9 o superior y npm.

## Qué incluye la Fase 1

- **Panel lateral colapsable** con árbol de carpetas y notas, cuotas de invitado,
  cambio de tema y botón para crear cuenta. En móvil funciona como drawer.
- **Editor de texto plano** con borrador efímero en memoria: crear una nota no
  escribe nada en disco hasta que tecleas el primer carácter. Si sales sin
  escribir, el borrador se descarta sin dejar huérfanos.
- **Pegado y copiado en texto plano**: se intercepta el pegado y solo se lee
  `text/plain` en la posición del cursor. Al copiar o cortar solo se expone
  `text/plain`, también en modo oscuro, para que no viajen estilos ni colores.
- **Tema claro/oscuro** persistido y aplicado antes de pintar (sin destello).
- **Drag & Drop** con `@dnd-kit/core`: arrastra notas a una carpeta, a la zona
  «Sin carpeta» o sobre otra nota para reordenar. Actualización optimista con
  rollback si el repositorio rechaza el movimiento.
- **Carpetas**: crear, renombrar en línea y eliminar. Al eliminar una carpeta,
  sus notas se conservan en «Sin carpeta».
- **Límites de negocio**: hasta 5 niveles de profundidad y 5 notas por carpeta.
  Las reglas viven en el dominio y se vuelven a validar en el repositorio.
- **Modo invitado** en `localStorage` (clave `mynotes:guest:v1`): máximo 1
  carpeta y 2 notas. Al superar el límite se abre un modal que invita a crear
  una cuenta; el borrador y los datos existentes se conservan.
- **Toasts** de éxito/error con Sonner, confirmaciones para borrados y atajos
  `Ctrl/Cmd + N` (nueva nota) y `Escape` para cerrar modales.

## Arquitectura

```
src/
  domain/notes.ts                  Reglas puras: tipos, límites, validaciones,
                                   transiciones, títulos y conteo de palabras.
  data/notes-repository.ts         Interfaz NotesRepository (contrato).
  data/LocalGuestRepository.ts     Persistencia local del invitado. Incluye
                                   dump/bulkInsert/clear para migrar a la nube.
  store/notes-store.ts             Estado Zustand: hidratación, borrador
                                   efímero, CRUD, DnD optimista, tema, toasts.
  components/notes/                UI: NotesApp, Sidebar, FolderNode, NoteRow,
                                   Editor, DragProvider, NewNoteFab, modales.
  components/ui/                   Modal y ConfirmDialog reutilizables.
  app/                             Layout, página, estilos y favicon.
```

El store solo habla con la interfaz `NotesRepository`. `LocalGuestRepository`
es la implementación de la Fase 1; en la Fase 2 se añadirá
`SupabaseRepository` sin tocar la UI ni las reglas de dominio.

## Límites actuales (invitado)

| Concepto                 | Límite |
| ------------------------ | ------ |
| Carpetas                 | 1      |
| Notas                    | 2      |
| Profundidad de carpetas  | 5      |
| Notas por carpeta        | 5      |
| Longitud de nombre       | 80     |
| Longitud de título       | 120    |

Los botones «Crear cuenta gratis» / «Crear cuenta» abren el modal de invitación
y explican que el registro llegará con Supabase en la Fase 2. No hay una cuenta
falsa ni se envían datos a ningún servidor.

## Pruebas y calidad

```bash
npm test           # Vitest: dominio, repositorio y store
npm run typecheck  # TypeScript estricto
npm run lint       # ESLint
npm run build      # Build de producción
```

## Próximas fases

- **Fase 2**: Supabase (Postgres + RLS), autenticación real, sincronización y
  migración de datos locales con `dump`/`bulkInsert`.
- **Fase 3**: temas avanzados, PWA/offline e interacciones ampliadas.
- **Fase 4**: monorepo con Expo para la app móvil compartiendo dominio.
