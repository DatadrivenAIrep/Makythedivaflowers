# Rediseño premium del panel de administración — diseño

Fecha: 2026-12-26 · Estado: aprobado por el dueño el 2026-12-26

## Intención y porqué

El dueño dice que el panel «funciona perfecto» pero «se ve muy genérico», y
quiere que se vea «de mejor calidad y premium». El problema es de aspecto, no de
funcionamiento: cada pantalla tiene su propio estilo de título, tarjeta, tabla y
etiqueta; hay 15 pestañas iguales en una fila; el logo no se lee a 36 px; los
avisos usan los rojos, verdes y ámbar de fábrica de Tailwind; y las cifras
importantes no destacan.

Se rediseña el aspecto de todo el panel con un mismo juego de piezas, a partir de
la maqueta que el dueño vio y a la que dijo «Si dale».

Usuarios: el dueño, Maky y el equipo del taller, en computador, iPad y teléfono,
en español o inglés, muchas veces con prisa en el mostrador.

## La maqueta

- En línea (privada del dueño): https://claude.ai/artifact/DrZcDUS742wqQPrdQ8MDwi
- Copia en el repo: `docs/superpowers/specs/2026-12-26-panel-premium-maqueta/`,
  un HTML por pantalla. Se abren en el navegador.

La maqueta manda en **aspecto y distribución**. El panel actual manda en
**contenido y comportamiento**: si la maqueta omite un dato, un botón, un aviso o
un estado que hoy existe, se conserva y se viste con el estilo nuevo. Los
nombres, montos y órdenes de la maqueta son inventados. Este documento gana
cuando contradice a la maqueta; las diferencias a propósito están en «Donde el
panel se aparta de la maqueta».

## Metas

1. Las 16 secciones y sus pantallas internas usan el mismo encabezado, títulos,
   tarjetas, tablas, filtros, etiquetas, botones, campos y ventanas.
2. En cada pantalla se ve primero lo que importa: qué hay que hacer ahora y las
   cifras clave.
3. El menú pasa de 15 pestañas a 7 visibles más «Más».
4. Se lee y se toca bien a 390, 820 y 1280 px de ancho.
5. Una pantalla futura se arma con las piezas existentes, sin inventar estilo.

## No-metas

- Cambiar cómo funciona algo: ni reglas, ni cálculos, ni permisos, ni rutas, ni
  textos que reciben los clientes, ni base de datos.
- Sitio público, `/club/panel` (Fidelización, otra app), pantalla de TV
  (`/admin/tv`, pensada para verse de lejos), hojas y tickets impresos
  (incluida `/admin/events/[id]/print`), correos y SMS.
- Tema oscuro del panel.
- Librerías nuevas de componentes o de gráficos.

## Anti-metas

- Que alguien del taller no encuentre un botón que usaba ayer.
- Que se pierda un dato, un aviso, el sonido de orden nueva o una confirmación
  antes de enviar o borrar.
- Que el panel cargue o responda notablemente más lento.
- Que quede a medio camino: dos estilos conviviendo por mucho tiempo.

## Restricciones

- Next.js 16.4.6: leer la guía correspondiente en `node_modules/next/dist/docs/`
  antes de escribir código (AGENTS.md).
- Tailwind v4 con tokens en `styles/tokens.css`, expuestos en `app/globals.css`
  (`@theme inline`). Fraunces y Cabinet Grotesk ya cargan en todo el sitio
  (`app/layout.tsx`). Solo falta la cursiva real de Fraunces para el nombre del
  encabezado: se carga en el layout del panel, nunca en el del sitio público, que
  cambiaría de aspecto y pesaría más. Cabinet no tiene cifras tabulares:
  los montos se alinean a la derecha.
- Los tokens globales son también del sitio público: no se cambia el valor de
  ninguno. Los nuevos llevan el prefijo `--admin-`.
- Textos en `messages/es.json` y `messages/en.json`, siempre los dos.
- Iconos: Phosphor, los que ya se usan. Los emojis de la interfaz (🕐 🔔 🔇) se
  cambian por iconos.
- La suite completa tiene fallos previos conocidos: comparar contra
  `origin/main` antes de atribuir un fallo a este trabajo.
- Publicar es hacer push a `main`. Cada push y cada merge requieren el visto
  bueno del dueño.
- `feat/estudio-reels` (sin fusionar) agrega pantallas al panel. No se espera por
  ella; cuando se fusione, tomará las piezas nuevas.

## Enfoques considerados

- **A. Repintar.** Cambiar solo colores, esquinas y sombras. Es lo más rápido y
  de menor riesgo, pero los filtros seguirían ocupando cinco filas, las cifras
  sin destacar y el menú con 15 pestañas. No llega a la maqueta. Descartado.
- **B. Piezas comunes y pantalla por pantalla.** Primero el estilo y el
  encabezado, luego la Bandeja como prueba, después el resto por grupos. Cada
  grupo se publica solo y se puede revertir solo. A cambio, durante unas entregas
  conviven pantallas nuevas y viejas. **Es el que se le propuso al dueño y al
  que dijo «Si dale».**
- **C. Todo de una vez.** Un solo cambio de cerca de 16 000 líneas de interfaz.
  Nunca conviven dos estilos, pero es muy difícil de revisar y, si algo falla en
  plena jornada, hay que revertirlo todo. Descartado.

## Diseño

### 1. Base visual

| Uso | Valor |
|---|---|
| Fondo de página | `#FAF6F0` (`bone`, ya existe) |
| Tarjeta | blanco, borde `rgb(14 13 12 / .08)`, radio 18 px, sombra `0 1px 0 rgb(14 13 12 / .04), 0 14px 30px -22px rgb(14 13 12 / .25)` |
| Pie de tarjeta y campos | `#FDFBF8` |
| Título de pantalla | Fraunces 400, 40 px (32 px en teléfono) |
| Título de sección | Fraunces 500, 22–24 px |
| Cifras y montos destacados | Fraunces, 20–34 px |
| Texto | Cabinet Grotesk 15 px; secundario `mute-600`; apoyo `mute-500`, mínimo 13 px |
| Acción principal | `rouge` con texto blanco; al pasar el cursor `#A22C52` |
| Zona táctil | 44 × 44 px como mínimo |

Colores de estado (texto sobre fondo; contraste calculado, todos ≥ 4.5):

| Tono | Fondo | Texto | Para |
|---|---|---|---|
| Urgente | `#F8E4E1` | `#8B1F1F` | falta pago de hoy, vencido, falló |
| Atención | `#F8EBDD` | `#8A4A17` | por cobrar, sin despachar, parcial, en riesgo |
| Marca | `#FBEAF0` | `#96284B` | nuevo, en camino, VIP |
| Bien | `#E6F0E9` | `#1F6E3D` | pagado, entregada, activa |
| Neutro | `#F1ECE4` | `#4A453B` | recibida, preparando, borrador, pausada |

El estado siempre lleva texto; nunca se distingue solo por color. Canales en
gráficos, en orden fijo: Teléfono `#B8345E`, Web `#4C8FC7`, WhatsApp `#A66A00`,
Walk-in `#8E6CC9`, Evento `#1F8A70` (validados para daltonismo). En la
comparación de años, 2026 va en rouge y el año anterior en gris.

**Un solo rojo a la vista por bloque.** En el encabezado, «Nueva orden» es la
acción principal. La acción propia de la pantalla («Nueva cuenta», «Emitir gift
card», «Nuevo lead», «Nuevo evento») va en blanco con borde y texto rouge. Dentro
de una tarjeta o formulario, solo la acción que lo completa va en rouge.

**Cambio de fondo.** Hoy la página es gris yeso (`mute-100`) y las tarjetas son
hueso (`bone`), a veces sin borde ni sombra. Con la página en hueso, esas
tarjetas desaparecerían. Por eso la primera entrega cambia a la vez el fondo de
la página y el de **todas** las superficies de tarjeta del panel, que pasan a
blanco, aunque su pantalla se rediseñe después. Es solo color, sin mover nada, y
se revisa pantalla por pantalla. Incluye `components/admin/events/styles.ts`,
cuyos botones están pensados para el fondo yeso.

### 2. Piezas comunes

En `components/admin/ui/`. Cada una se crea cuando la primera pantalla la
necesita, no antes.

- **Encabezado de pantalla:** título, línea opcional arriba (fecha), descripción
  corta y acciones a la derecha.
- **Tarjeta**, con pie opcional para acciones.
- **Banda de cifras:** 3 a 5 datos en una sola tarjeta dividida.
- **Etiqueta de estado:** recibe un tono, no un color. Un solo módulo traduce
  cada estado (pago, cumplimiento, cuenta, envío, campaña, gift card, segmento)
  a su tono, y reemplaza los mapas de colores repetidos en los componentes.
- **Selector de opciones** (píldoras): períodos, segmentos, vistas.
- **Filtro desplegable:** píldora que abre una lista de casillas, porque los
  filtros del Libro permiten elegir **varios valores a la vez** y eso se conserva.
  Se tiñe cuando tiene algo elegido y dice qué: «Pago: Pagado», o «Pago: 2» si
  son varios. Aplica al marcar, sin botón extra. Donde solo cabe un valor (orden
  de la lista de clientes, por ejemplo) se usa `<select>` nativo con esa forma.
- **Buscador, campo de texto y área de texto.**
- **Tabla:** encabezado discreto, filas altas. Si no cabe, se desliza dentro de
  su tarjeta; la página nunca se desliza de lado.
- **Estado vacío, aviso de error y carga.**
- **Ventana y panel lateral:** un solo marco visual para las ventanas y paneles
  actuales. Debe conservar cierre con Escape, foco y bloqueo de fondo donde hoy
  existan, y añadirlos donde falten.

`AdminButton` se queda en su archivo y con su interfaz actual, porque lo usan
unos 20 componentes; cambia de aspecto y gana dos variantes: `outline` (borde
rouge) y `ghost` (solo texto).

### 3. Encabezado y menú

- Sello del logo de 44 px (la imagen `logo-mark.webp` de la carpeta de la
  maqueta, que pasa a `public/brand/`) y al lado «Maky the Diva» en Fraunces cursiva, con
  «Flowers & Events · Panel» debajo.
- A la derecha: hora de la última actualización y botón de actualizar (donde hoy
  aparecen), Ajustes, idioma y «Nueva orden». El encabezado sigue fijo arriba.
- **Pestañas visibles:** Bandeja, Fidelización, Entregas hoy, Libro de órdenes,
  Mensajes, Clientes, Métricas.
- **En «Más»:** Cierre, Cuentas, Gift Cards, Promos, Ocasiones, Pipeline,
  Eventos, Campañas, en ese orden.
- Dentro de una sección de «Más», el botón dice «Más · Cierre» y va subrayado.
- «Más» es un botón que muestra una lista de enlaces. Se abre con toque, clic o
  teclado; se cierra con Escape, al tocar fuera o al elegir. Va **fuera** de la
  fila que se desliza, para que no se recorte.
- **Teléfono y iPad angosto:** la fila de pestañas se desliza y «Más» queda fijo
  a la derecha, siempre visible. Se conserva que la pestaña actual quede a la
  vista, y Fidelización en segundo lugar.
- Fidelización sigue abriendo `/club/panel` en pestaña nueva, con `noopener`.
- El menú sale de una sola lista de secciones, no de un bloque por pestaña.
- Ajustes y Precios del catálogo, que hoy no llevan el encabezado, pasan a
  llevarlo.

### 4. Pantallas

Lo que sigue es solo lo que cambia de distribución. Todo lo demás se conserva.

- **Bandeja.** Dos columnas en computador: Pendientes a la izquierda; Mensajes de
  clientes, Nuevas solicitudes, Por cobrar y Actividad a la derecha. En teléfono
  van en una columna: Pendientes, Mensajes, Nuevas solicitudes, Por cobrar,
  Actividad. Arriba, cuatro cifras: Pendientes, Entregas hoy, Por cobrar,
  Mensajes sin leer. La urgencia deja de ser el color del borde y pasa a una
  etiqueta con el motivo en palabras.
- **Detalle de orden** (panel lateral, más `OrderEditForm`, `OrderHistoryList` y
  la hoja de entrega con foto). Arriba: destinatario, estado, pago y monto.
  Después, en tarjetas: entrega, productos, pago, historial. Acciones al pie,
  todas visibles. Como «Efectivo» y «Zelle» registran el cobro con un solo toque,
  el rouge sigue esta regla: si falta el pago, los botones de cobro van juntos y
  son los principales, y «Entregada» queda secundaria; si ya está pagada, la
  principal es «Entregada».
- **Libro de órdenes.** Las filas de filtros pasan a buscador + período arriba, y
  Pago, Cumplimiento, Fuente y Entrega como desplegables debajo. Las fichas de
  filtro activo se retiran porque cada desplegable ya muestra su valor; queda
  «Limpiar filtros». El enlace para ver las órdenes ocultas se conserva. Las filas ganan foto. La barra de acciones masivas va en
  negro y se mantiene a la vista al bajar.
- **Entregas hoy.** Hora grande a la izquierda, foto, datos, y estado y pago a la
  derecha. Barra con las entregas completadas del total. Se conserva elegir
  cualquier fecha.
- **Cierre del día.** Izquierda: Cobrado del día y Venta del día. Derecha: Cuadre
  del efectivo e Historial. La diferencia va en una banda: verde si cuadra,
  urgente si falta, atención si sobra.
- **Nueva orden.** Cuatro bloques numerados: Cliente, Destinatario y entrega,
  Productos, Pago y total. El total va grande y repetido en el botón de guardar.
  La barra de guardar queda fija abajo.
- **Mensajes.** Tres columnas: conversaciones, hilo, contexto del cliente. En
  teléfono se conserva el orden de navegación actual.
- **Clientes y su ficha.** Banda de cifras, buscador, segmentos y tabla con
  iniciales. La ficha usa las mismas tarjetas.
- **Ocasiones.** Los días que faltan van en un recuadro grande; «Hoy» en rouge.
- **Métricas.** Banda de cinco cifras, gráfico con «Lo que hay que saber» al
  lado, y debajo las tres pestañas actuales con sus mismos gráficos.
- **Cuentas y su detalle, Gift Cards, Promos.** Tabla y tarjetas comunes. En
  Promos, encender o apagar un código es un interruptor con la misma función.
- **Pipeline.** Cinco columnas (las etapas activas de hoy) sobre fondo suave.
  Arriba, el valor del pipeline más dos cifras nuevas: leads activos y
  seguimientos para hoy.
- **Campañas.** Redactar a la izquierda; vista previa y envío a la derecha;
  historial debajo. Se conserva lo de hoy: hay que guardar el borrador antes de
  enviar, la prueba es opcional y el envío masivo pide confirmación.
- **Eventos, su hoja y Materiales.** Ya tienen un estilo cuidado; se alinean
  tarjetas, títulos y botones sin cambiar la distribución.
- **Ajustes, Precios del catálogo y entrada al panel.** Tarjetas y campos
  comunes. Los formularios de credenciales siguen como están.

### 5. Datos nuevos en pantalla

Son de solo lectura y salen de información que el sistema ya tiene. Si una cifra
no viene en lo que la pantalla ya pide, se agrega a esa respuesta; no se crean
tablas ni migraciones.

- **Fotos** en Entregas y Libro: la miniatura que ya usa la Bandeja
  (`firstThumb` en `product-lookup.ts`). Los productos a medida o retirados
  muestran un recuadro neutro con una flor.
- **Cuatro cifras de la Bandeja.** «Entregas hoy» cuenta las mismas órdenes que
  la pantalla Entregas hoy. «Por cobrar» es el mismo total que ya muestra su
  sección. Las otras dos son los conteos que ya existen.
- **Completadas de Entregas hoy:** las que hoy cuenta su encabezado.
- **Leads activos:** los de etapa Nuevo, Contactado, Propuesta y Reservado, los
  mismos que suman al valor. **Seguimientos para hoy:** de esos, los que tienen
  fecha de seguimiento de hoy o atrasada.

### 6. Donde el panel se aparta de la maqueta

1. **Nueva orden no lleva pestañas.** Hoy tampoco las tiene. Se conserva un
   encabezado corto con «← Bandeja», para que nadie se salga a mitad de un pedido
   por un toque equivocado.
2. **«Más» en el teléfono.** La maqueta de teléfono no lo mostraba.
3. **Detalle de orden, fichas y demás pantallas internas** no están dibujadas en
   la maqueta. Se arman con las piezas comunes; el dueño ve el detalle de orden en
   la segunda entrega, que es la de prueba.
4. **Credenciales en Ajustes.** La maqueta las esconde tras «Cambiar»; se dejan
   visibles como hoy, para no cambiar cómo se usan.

## Entregas

Cada una es un grupo de commits propio, que se publica con el visto bueno del
dueño y se puede revertir sin tocar las otras.

1. **Base:** colores, fondo y tarjetas blancas en todo el panel, botón,
   encabezado, menú y entrada al panel. Se nota en todas las pantallas desde el
   primer día.
2. **Bandeja y detalle de orden.** Es la prueba: el dueño la usa y confirma antes
   de seguir.
3. **Libro de órdenes, Entregas hoy y Cierre.**
4. **Nueva orden.** Sola, porque es donde un error cuesta una venta.
5. **Mensajes, Clientes y Ocasiones.**
6. **Métricas, Cuentas, Gift Cards y Promos.**
7. **Pipeline, Campañas, Eventos, Ajustes y Precios del catálogo.** Al terminar
   se borran los estilos viejos que ya nadie use.

## Cómo se comprueba

En cada entrega:

- **Inventario antes y después.** Antes de tocar una pantalla se anotan sus
  datos, acciones, avisos, estados (vacío, cargando, error, sin permiso) y
  confirmaciones; al terminar están todos.
- **Pruebas:** pasan las del panel. Si una falla solo porque buscaba algo que se
  movió de sitio, se actualiza; nunca se borra ni se debilita una que cuide
  comportamiento. Pruebas nuevas para «Más», la traducción de estados a tonos y
  las cifras nuevas.
- **Vigilancia de color:** una prueba falla si una carpeta ya rediseñada vuelve a
  usar colores de fábrica de Tailwind (`amber-*`, `rose-*`, `emerald-*`, etc.).
- **A ojo,** con datos de prueba, en 390, 820 y 1280 px, en español e inglés,
  comparando con la maqueta. Nada cortado, encimado ni deslizándose de lado.
- **Teclado y contraste:** menú, filtros y ventanas se usan sin ratón; el foco se
  ve; axe sin fallos graves en las pantallas tocadas
  (la prueba de axe actual solo cubre el sitio público y omite el contraste: hace
  falta una nueva, con sesión iniciada, y medir el contraste aparte).
- **`npm run build`** pasa antes de proponer la publicación.

## A criterio de quien construye

Nombres y división de archivos, puntos exactos en que las columnas se apilan,
tamaños intermedios de letra, transiciones (cortas, y sin ellas si el sistema
pide menos movimiento) y cómo organizar las pruebas.

## Fuera de este trabajo, para anotar

- En la Bandeja, «Marcar pagado» registra siempre el cobro como **efectivo**, y
  eso entra al Cierre del día. Es así hoy y aquí no se cambia; conviene decidirlo
  aparte.
- Los nombres de productos salen siempre en español aunque el panel esté en
  inglés.
