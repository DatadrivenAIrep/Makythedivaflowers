# Vitrina vertical (monitor del mostrador)

`/en/vitrina` sirve para las dos pantallas de la tienda y elige sola:

- **Horizontal** → la presentación de la TV, sin cambios.
- **Vertical** → el recorrido de 33 pantallas del monitor del mostrador.

## Qué se actualiza solo

La página se recarga cada 30 minutos y lee del sitio:

- los precios y las fotos de Admin → Productos;
- los 10 arreglos más vendidos, con el mismo orden que "Recomendados" en la tienda;
- el interruptor **"En la TV"**: un producto oculto tampoco sale aquí, y en las repisas entra el siguiente candidato;
- la cuenta regresiva. Las pantallas de San Valentín aparecen a mediados de diciembre y se van el 15 de febrero.

El bloque de Sympathy va siempre al final. Sus piezas salen aunque en la TV estén ocultas por defecto; para quitar una, apágala a mano.

## Qué se edita en el código (`data/vitrina-vertical.ts`)

- `LOOP`: el orden de las pantallas.
- `SHELVES`: las repisas por tema y sus candidatos.
- `EXTRAS`: sin `productId` el precio dice "Ask us".
- `FILMS`: las tarjetas grabadas. El hilo rojo lleva a `/digital-cards` mientras su demo no esté publicada; al publicarla, pon su dirección en `demo`.

## Fotos recortadas

`data/vitrina-cutouts.json` une cada foto de portada con su versión sin fondo (`public/vitrina/cut`, WebP con transparencia, hasta 960 × 1040). Un producto sin recorte sale con su foto completa dentro del nicho, pero no puede ir en una repisa.

## En la tienda

Chrome en el monitor vertical, abrir `https://makythedivaflowers.com/en/vitrina` y presionar **F** (pantalla completa). Las flechas del teclado cambian de pantalla.
