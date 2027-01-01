# Vitrina vertical (monitor del mostrador)

`/en/vitrina` sirve para las dos pantallas de la tienda y elige sola:

- **Horizontal** → la presentación de la TV, sin cambios.
- **Vertical** → el recorrido de 40 pantallas del monitor del mostrador.

## Qué se actualiza solo

La página se recarga cada 30 minutos y lee del sitio:

- los precios y las fotos de Admin → Productos;
- los 10 arreglos más vendidos, con el mismo orden que "Recomendados" en la tienda;
- el interruptor **"En la TV"**: un producto oculto tampoco sale aquí, y en las repisas entra el siguiente candidato;
- la cuenta regresiva. Las pantallas de San Valentín aparecen a mediados de diciembre y se van el 15 de febrero;
- las reseñas de Google: la calificación, el total y las reseñas cortas recientes salen del widget de Elfsight, que se consulta dos veces al día.

El bloque de Sympathy va siempre al final. Sus piezas salen aunque en la TV estén ocultas por defecto; para quitar una, apágala a mano.

## Qué se edita en el código (`data/vitrina-vertical.ts`)

- `LOOP`: el orden de las pantallas.
- `SHELVES`: las repisas por tema y sus candidatos.
- `EXTRAS`: sin `productId` el precio dice "Ask us".
- `FILMS`: las tarjetas grabadas. El hilo rojo lleva a `/digital-cards` mientras su demo no esté publicada; al publicarla, pon su dirección en `demo`.

## Reseñas

`data/vitrina-reviews.ts` guarda las reseñas, copiadas tal cual de Google. Se usan las largas siempre, y las cortas cuando el widget no carga. El QR abre el enlace para dejar reseña que esté guardado en Admin → Settings; si no hay, la ficha de Google. El total de respaldo está en `REVIEWS_AGGREGATE` (`data/reviews.ts`) y es el que usa el resto del sitio: ese se actualiza a mano.

Designer's Choice no tiene foto propia (su portada es el logo), así que su nicho muestra el video de Maky en la nevera (`HERO_FILM_BY_SLUG`).

## Videos

Para que corran parejos en el PC de la tienda: 30 cuadros por segundo (el monitor va a 60), menos de 1.5 Mbps y, los que van de fondo, 12 segundos o más para que no reinicien a la vista. Solo se reproduce el de la pantalla que se ve.

`studio-30.mp4` sale de `public/story/behind-the-scenes-loop.mp4` sin las tomas de hortensias (movidas o quemadas) ni la del centro blanco visto desde arriba, que viene cortada a saltos en el original.

## Fotos recortadas

`data/vitrina-cutouts.json` une cada foto de portada con su versión sin fondo (`public/vitrina/cut`, WebP con transparencia, hasta 960 × 1040). Un producto sin recorte sale con su foto completa dentro del nicho, pero no puede ir en una repisa.

## En la tienda

Chrome en el monitor vertical, abrir `https://makythedivaflowers.com/en/vitrina` y presionar **F** (pantalla completa). Las flechas del teclado cambian de pantalla.
