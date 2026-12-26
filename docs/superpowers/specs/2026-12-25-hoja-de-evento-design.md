# Hoja de evento (bodas y eventos) — diseño

Fecha: 2026-12-25 · Estado: pendiente de aprobación del dueño

## Intención y porqué

Hoy una boda se arma en un formulario de papel. Ese papel no sirve de hoja de
ruta, no puede guardar fotos, videos ni el floor plan del venue, y las cuentas
de material (cuánta flor pedir) a veces salen mal porque se hacen a mano.

Se construye una sección **Eventos** en el panel de administración donde cada
boda o evento tiene una **hoja de trabajo** digital. La hoja reemplaza el papel:
guarda los datos de la gente, las piezas con su «receta», las fotos y videos de
referencia, el floor plan, y **calcula sola el material total del evento**. El
conjunto de hojas es a la vez el tablero de trabajo (lo que viene) y el archivo
(lo que ya se hizo, para volver a consultarlo).

Usuarios: el dueño, Maky y el equipo del taller, desde el panel (computador,
iPad o teléfono).

## Metas

1. Una hoja por evento con: datos del evento y de las personas, bloques
   (Ramo, Personal, Reception y los que se agreguen), piezas dentro de cada
   bloque, y archivos (fotos, videos, floor plan).
2. Cada pieza lleva cantidad, receta (flores y bases con sus cantidades),
   descripción, instrucciones y cobros especiales.
3. El sistema totaliza el material del evento: tallos por tipo y color de
   flor, y bases por tipo, sumando receta × cantidad de todas las piezas.
4. Control de bases rentadas: cuáles salieron y si ya volvieron.
5. Tablero con próximos eventos y archivo de pasados, con buscador.
6. Crear la hoja desde una solicitud del pipeline sin volver a teclear, o a mano.

## Fuera de alcance (no-metas)

- Dinero más allá de una nota: no hay cotización, ni total cobrado al cliente
  calculado como factura, ni pagos, ni costo por tallo, ni ganancia. (El dueño
  eligió «solo producción».) Los cobros especiales son un concepto + monto por
  pieza y se muestra su suma, nada más.
- Inventario de flores o de bases en bodega; pedidos a proveedores.
- Conversión de tallos a paquetes/bunches.
- Nada visible para el cliente (no hay página pública ni envío por SMS/correo).
- Editor de floor plan: el floor plan es un archivo que se sube (imagen o PDF).
- Mostrar eventos en la TV del taller.

## Anti-metas

- Que dos formas de escribir la misma flor queden como líneas distintas en el
  total (es el error del papel). La receta nunca es texto libre.
- Que llenar una hoja sea más lento que el papel: agregar una pieza y su receta
  debe ser cuestión de segundos, también en iPad.
- Que una subida de video tumbe el sitio o llene el disco.

## Restricciones

- Next.js 16 con cambios incompatibles: leer `node_modules/next/dist/docs/`
  antes de escribir código (AGENTS.md). El middleware es `proxy.ts` y ya protege
  `/api/admin/*`; las rutas nuevas además llaman `requireAdmin` como las demás.
- SQLite con migraciones numeradas en `db/migrations/` (la siguiente es 044).
  `next build` corre migraciones desde varios procesos a la vez: usar solo
  `CREATE TABLE/INDEX IF NOT EXISTS`; si hace falta un `ALTER`, verificar con
  base limpia (`rm data/diva.sqlite*` y build).
- Hosting Hostinger con límite de procesos y disco compartido. Los archivos
  viven en `data/` (fuera de git), como `data/delivery-photos/`.
- Panel bilingüe: textos en `messages/es.json` y `messages/en.json`.
- La suite completa tiene fallos previos conocidos; comparar contra main.

## Enfoques considerados

- **A. Sección nueva «Eventos» con recetas sobre una lista de materiales**
  (elegida por el dueño). Las flores y bases se escogen de una lista que crece
  sola; por eso el total suma bien.
- **B. Igual, con receta en texto libre.** Más rápida de construir, pero no se
  puede sumar con seguridad («hydrangea blanca» ≠ «hortensia white»). Repite el
  error que se quiere quitar. Descartada.
- **C. Todo dentro de la tarjeta del pipeline.** Sin sección nueva, pero mezcla
  venta (etapas, seguimiento) con producción y archivo. Descartada; a cambio, la
  solicitud tiene un botón para crear su hoja.

## Diseño

### Dónde vive

- `/[locale]/admin/events` — tablero.
- `/[locale]/admin/events/[id]` — la hoja.
- Enlace «Eventos» en el menú del panel (`DashboardShell`), junto a Pipeline.
- En el cajón de una solicitud del pipeline (`InquiryDrawer`), tipo `wedding` o
  `event`: botón «Crear hoja de evento». Si ya existe, el botón dice «Abrir hoja
  de evento». Una solicitud tiene como máximo una hoja. Crear la hoja no cambia
  la etapa de la solicitud.

### Tablero

```
Eventos                                   [ + Nuevo evento ]  [ buscar… ]

Próximos
  sáb 16 ene · Boda Ana & Luis · The Carltun · 14 piezas · 3 bases por volver
  vie 05 feb · Quinceañera Sofía · Leonard's · 6 piezas

Bases por volver
  Boda Pérez (12 dic) · 8 de 12 bases doradas pendientes

Archivo
  12 dic 2026 · Boda Pérez · Crest Hollow
  …
```

- «Próximos»: fecha del evento hoy o futura, o sin fecha; orden por fecha.
- «Archivo»: eventos pasados, del más reciente al más viejo.
- «Bases por volver»: eventos pasados con bases rentadas sin marcar como
  devueltas. Es el recordatorio de que deben retornar.
- El buscador filtra por nombre del evento, nombres de las personas y venue.
- No hay etapas ni columnas tipo kanban: el estado sale de la fecha.

### La hoja

Encabezado: nombre del evento, tipo (boda / evento), fecha, hora, venue y
dirección, número de invitados, contacto (nombre, teléfono, correo) y notas
generales. Al crearla desde una solicitud se copian contacto, fecha, venue,
invitados y notas; después se editan con libertad (la hoja no se resincroniza).

Personas: lista libre de filas «rol + nombre + nota». Roles sugeridos: novia,
novio, mamá, papá, bridesmaid, groomsman, otro (se puede escribir cualquiera).
Dos novias o dos novios es simplemente dos filas.

Bloques: una hoja nueva trae tres bloques — **Ramo**, **Personal**,
**Reception** — que se pueden renombrar, reordenar, borrar, y se pueden agregar
otros (p. ej. Ceremonia).

Pieza (dentro de un bloque):

```
Centro de mesa alto                    × 12
  Receta por pieza
    5  Hydrangea · blanca
    8  Rosa · blush
    3  Eucalipto · verde
    1  Base dorada alta        (rentada)
  Descripción   Alto, suelto, cae hacia un lado…
  Instrucciones Montar en sitio a las 3 pm, mesa 1 a 12
  Cobros especiales   Renta de base  $15 c/u
  Fotos / videos      [img] [img] [video]  [+ subir]
```

- Nombre, cantidad (entero ≥ 1), descripción, instrucciones.
- Receta: líneas «cantidad por pieza + material». La cantidad admite decimales
  (medio manojo de follaje).
- Cobros especiales: líneas «concepto + monto» y si el monto es por pieza o
  único. La hoja muestra la suma de cobros especiales del evento como dato
  informativo.
- Archivos de la pieza: fotos y videos.

Archivos del evento (no de una pieza): floor plan(s) y fotos/videos generales
del venue o de inspiración.

### Lista de materiales

Una sola lista compartida por todos los eventos. Cada material es:

- **Flor/follaje**: tipo + color (p. ej. «Hydrangea» + «blanca»). Cada material
  tiene su **unidad**, elegida al crearlo: `tallos` (por defecto) o `manojos`
  (follajes que se cuentan por manojo). La unidad es parte del material, así
  que nunca se suman tallos con manojos, y el total la muestra siempre.
- **Base/contenedor**: nombre (p. ej. «Base dorada alta») y si **normalmente
  es rentada**. Unidad: unidades. Ese valor es solo el punto de partida: cada
  línea de receta tiene su propia marca «rentada» (debe volver), que se puede
  cambiar para ese evento (la misma base puede rentarse en una boda y venderse
  en otra).

Al escribir en una línea de receta aparece el autocompletado de la lista; si no
existe, «Crear “Hydrangea · lila”» lo agrega en el momento y queda para siempre.
La coincidencia ignora mayúsculas, tildes y espacios para no crear duplicados
(«hydrangea Blanca» = «Hydrangea blanca»). No se hace traducción automática
entre idiomas. Hay una pantalla sencilla para renombrar un material o **fusionar**
dos duplicados (todas las recetas pasan al que queda). La lista arranca vacía.

### Total del evento

Al final de la hoja, y como vista para imprimir:

```
Material del evento
  Flores
    Hydrangea · blanca      64 tallos   (Centro de mesa alto 60 · Ramo novia 4)
    Rosa · blush           121 tallos
  Bases
    Base dorada alta        12   rentada → deben retornar
```

- Total por material = Σ (cantidad en receta × cantidad de la pieza) sobre
  todas las piezas del evento. Se muestra el desglose por pieza.
- Orden: flores por tipo y color, luego bases. Los totales con decimales se
  muestran redondeados hacia arriba, con el valor exacto en el desglose.
- Se recalcula solo al cambiar cualquier receta o cantidad. La lógica de suma
  es una función pura, sin base de datos, con pruebas unitarias.

### Retorno de bases

En la hoja, sección «Bases rentadas»: por cada base rentable del total, cuántas
salieron (lo calculado) y un campo «devueltas» (0…salieron) con botón «todas
volvieron». El evento cuenta como pendiente en el tablero mientras devueltas <
salieron en alguna base y la fecha del evento ya pasó. «Salieron» cuenta solo
las líneas marcadas como rentadas y siempre se calcula de las recetas (no se
congela al pasar el evento); si una edición posterior lo deja por debajo de
«devueltas», «devueltas» se ajusta al nuevo máximo.

### Archivos

- Fotos: JPEG, PNG, WebP y HEIC del iPhone. Se reducen en el navegador antes de
  subir (lado largo ~2000 px, JPEG) como ya hace la foto de entrega; máx. 8 MB
  por foto ya reducida.
- Videos: MP4/MOV, máx. 100 MB cada uno, sin transcodificar. Se reproducen con
  el `<video>` del navegador.
- Floor plan: imagen o PDF, máx. 20 MB.
- Se guardan en `event-files/`, en la misma carpeta de la base de datos (o en `EVENT_FILES_DIR`), con nombre de token aleatorio (mismo patrón
  que `lib/delivery-photos.ts`: escribir a temporal y renombrar). Se sirven por
  una ruta bajo `/api/admin/…` (solo con sesión de admin; nunca públicas), con
  soporte de `Range` para video.
- No se conoce el límite de tamaño de petición ni el tiempo máximo de Hostinger,
  así que los archivos de más de 4 MB (videos, floor plans grandes) se suben
  **por partes** de ~4 MB que el servidor va anexando a un temporal en disco y
  une al final; nunca se carga el archivo entero en memoria. Si una parte
  falla se reintenta; los temporales abandonados se limpian.
- Topes de seguridad: 1 GB por evento y un tope global de todos los eventos
  (variable de entorno, 15 GB por defecto). Al llegar a cualquiera se avisa y
  no deja subir más. El tablero muestra el espacio usado.
- Compatibilidad: HEIC solo se puede subir desde un navegador que lo decodifique
  (Safari en iPhone/iPad/Mac); en los demás se aceptan JPEG/PNG/WebP y se
  explica con un mensaje claro. Los videos se guardan tal cual; si el navegador
  no puede reproducir uno (p. ej. HEVC del iPhone en Chrome de Windows) se
  muestra el enlace «Descargar» en su lugar. No hay conversión en el servidor.
- `data/` no está en git: estos archivos son la única copia del archivo
  histórico. El respaldo del servidor es tarea del dueño (fuera de alcance).
- Acceso: el panel tiene una sola contraseña compartida y sin roles; Eventos
  usa ese mismo acceso. No se agregan roles.
- Borrar un archivo, pieza o evento borra sus archivos del disco. Borrar un
  evento pide confirmación escribiendo su nombre.

### Datos (orientativo)

Migración `044_events.sql`, todo `IF NOT EXISTS`:

- `events` (id, inquiry_id único y opcional, name, type, event_date, event_time,
  venue, venue_address, guests, contact_*, notes, created_at, updated_at)
- `event_people` (id, event_id, role, name, note, position)
- `event_sections` (id, event_id, name, position)
- `event_items` (id, section_id, name, quantity, description, instructions, position)
- `materials` (id, kind `flower|base`, name, color, unit `stem|bunch|unit`,
  rentable_default, norm_key único)
- `event_item_materials` (id, item_id, material_id, qty_per_item, rented)
- `event_item_charges` (id, item_id, label, amount_cents, per `item|once`)
- `event_base_returns` (event_id, material_id, returned_qty)
- `event_files` (id, event_id, item_id opcional, kind `photo|video|floorplan`,
  token, mime, bytes, original_name, created_at)

Cada cambio se guarda al momento (sin botón «guardar todo»), como el resto del
panel.

## Decisiones

Del dueño:
- Enfoque A; solo producción (sin cotización, pagos ni costos).
- Bloques de ejemplo Ramo / Personal (flores personales) / Reception.
- Cobros especiales = cargos extra como la renta de bases; las bases rentadas
  deben retornar.
- La receta incluye número de flores, tipos, colores, distribución y bases; el
  sistema totaliza el material por evento.

Mías (el dueño puede cambiarlas):
- Sin etapas en el tablero; próximos/archivo salen de la fecha.
- Cada material tiene su unidad (tallos o manojos); no se convierte a paquetes.
- «Rentada» se marca por línea de receta, con el valor habitual de la base como
  punto de partida.
- Subida por partes, tope global de 15 GB, sin conversión de HEIC/video en el
  servidor, mismo acceso que el resto del panel (sin roles).
- «Distribución» se escribe en descripción/instrucciones de la pieza, no es un
  campo estructurado.
- Límites de archivos (8 MB foto, 100 MB video, 20 MB floor plan, 1 GB evento).
- La lista de materiales arranca vacía y crece al usarla; hay fusión de duplicados.
- La hoja copia los datos de la solicitud una vez y no se resincroniza.
- Vista de impresión del total de material y de la hoja (CSS de impresión del
  navegador, no el agente de impresión de la tienda).

## Queda al constructor

- Componentes y layout exactos (seguir los patrones de `components/admin/*`).
- Forma de las rutas API y de las funciones de almacenamiento.
- Cómo hacer la subida en streaming y el `Range` dentro de lo que permite esta
  versión de Next.
- Reordenar con flechas o arrastrando.
- Cobertura de pruebas más allá del cálculo de totales, la normalización de
  nombres de material y la fusión.
