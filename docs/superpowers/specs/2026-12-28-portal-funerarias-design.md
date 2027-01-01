# Portal para funerarias asociadas — diseño

Fecha: 2026-12-28 · Estado: aprobado por el dueño el 2026-12-28

## Intención y porqué

Maky quiere convenios con funerarias de Nassau y Queens: la funeraria recomienda a
Maky y gana una comisión sobre las flores que compran sus familias. Para que el
convenio sea creíble y no dé trabajo extra, cada funeraria tiene su propio link y
su propio portal, conectados al sistema que Maky ya usa.

El dueño lo pidió así: capturar los pedidos y referidos de cada funeraria, darle
soporte, mostrarle su comisión en tiempo real con sus facturas, y darle un link de
referido para su propio sitio web, de modo que lo que compren los clientes que
vienen de ahí se le atribuya.

Usuarios:
- **La familia o el amigo** que compra flores, a menudo triste y con prisa, en el teléfono.
- **El director o la oficina de la funeraria**, que entra unas pocas veces por semana.
- **Maky y el taller**, que siguen trabajando en el panel de siempre.

## Lo que decidió el dueño

1. Siempre paga la familia. La funeraria nunca compra a crédito en esta versión.
2. Cada funeraria tiene un link de referido para su sitio web, además del QR.
3. La atribución dura 30 días desde el último clic. Con dos links, cuenta el último.
4. Se construye dentro del sitio actual, con acceso y registro de comisiones propios.
5. Tres etapas: (1) link, QR y comisiones; (2) portal; (3) pedidos del director y soporte.
6. La comisión nunca pasa del 30%. El convenio propuesto usa 20% de base y 30% solo
   sobre la parte de las ventas del mes que pase de una cifra acordada.

Aceptó también tres reglas propuestas: la comisión aparece al instante como
pendiente y se confirma con el pedido pagado y entregado; los pedidos por teléfono
cuentan; la funeraria no ve los datos de pago ni el teléfono del comprador.

## Metas

1. Un pedido que llega por el link, el QR, el teléfono o el director queda atribuido
   a su funeraria sin que nadie tenga que acordarse.
2. Las comisiones cuadran al centavo con los pedidos, y un mes cerrado no cambia solo.
3. La funeraria ve en su portal, sin llamar, qué se pidió, si se entregó y cuánto ganó.
4. Con la etapa 1 sola ya se puede firmar el primer convenio.

## Lo que no hace

- No hay crédito para funerarias ni se usan las Cuentas por cobrar.
- No paga la comisión: Maky paga por fuera (cheque, Zelle, ACH) y lo registra.
- No reembolsa en Stripe. Hoy tampoco lo hace el panel.
- No incrusta la tienda en la web de la funeraria: es un botón con un link. Dentro de
  un marco ajeno los navegadores bloquean la cookie y se pierde la atribución.
- No hay registro público. Solo Maky da de alta funerarias y personas.
- No guarda el W-9 ni el número fiscal: solo una casilla de «recibido».
- No hay páginas por servicio o por difunto. Es una buena idea para después.

**Sería un fracaso** que una funeraria vea datos de otra, que una comisión se cobre
dos veces o desaparezca, o que la atribución falle y tumbe un pago.

## Formas consideradas

| Forma | A favor | En contra |
|---|---|---|
| **1. Dentro del sitio, con acceso y registro propios (elegida)** | Pedidos, entregas, pagos y mensajes en un solo sistema | El registro de comisiones se hace desde cero |
| 2. Ampliar las Cuentas por cobrar | Reutiliza los estados de cuenta | Ese libro es lo que le deben a Maky; mezclar lo que Maky debe se presta a errores de dinero |
| 3. Programa de afiliados externo | El rastreo ya viene hecho | Los pedidos por teléfono y del director se conectan aparte, y es otro sistema |

## Cómo funciona hoy lo que se toca

- `funeral_homes` (migración 035) guarda nombre, teléfono y una dirección. La usa
  `FuneralHomePicker` en Nueva orden, solo para llenar la dirección. Borra de verdad.
- Los pedidos nacen en `POST /api/checkout/intent` (web) y `POST /api/admin/orders`
  (panel). Se pagan por seis caminos: Stripe directo, link de pago, tarjeta de regalo
  completa, cobro manual, pago al crear en el panel y cuenta por cobrar. Los cinco
  primeros pueden ganar comisión; la cuenta por cobrar no.
- Un pedido entregado no se puede cancelar. Se puede editar, y «saldar» registra la
  devolución de la diferencia. Esa es la única forma de reembolso parcial.
- No existe columna con la fecha de entrega. El cambio queda en el historial.
- Subir el precio de un pedido pagado lo deja como «pagado» con saldo por cobrar.
- La bandeja de Mensajes solo se lee: no hay forma de responder un SMS desde el panel,
  solo un botón a WhatsApp.
- El link de pago del panel no imprime el pedido ni manda el correo de pagado al cobrarse,
  porque los pedidos del panel ya se imprimieron al crearse.
- Los pedidos web sin pagar se ocultan con `activeOrderVisibilitySql`.
- Los clientes entran con código por SMS (`lib/customer-auth.ts`), con llaves
  separadas por propósito para que una sesión de cliente nunca abra el panel.
- `/s/<code>` y `/i/<code>` son links cortos fuera del idioma; `proxy.ts` los excluye.

---

## Reglas comunes a las tres etapas

### Funeraria asociada

Es una fila de `funeral_homes` con convenio. Las guardadas hoy siguen igual, sin
convenio, y siguen sirviendo para llenar direcciones. Lo que se agrega:

- **Slug** para el link: letras minúsculas, números y guiones, único. No cambia
  después de activarse, porque estará en webs ajenas y en QR impresos.
- **Estado:** sin convenio, activa, pausada o terminada.
- **Condiciones:** comisión base, comisión alta, cifra mensual para la alta y días
  para pagar. Por defecto 20%, 30%, sin cifra y 15 días. Sin cifra no hay comisión
  alta. El servidor rechaza cualquier tasa mayor de 30% o una alta menor que la base.
- **Fecha de inicio**, W-9 recibido (sí/no) y nota interna.

Un cambio de condiciones rige desde el primer día del mes siguiente, para que un mes
nunca tenga dos tarifas. Las condiciones del primer mes rigen desde el inicio.

Una funeraria con pedidos atribuidos no se puede borrar, solo terminar.

### Atribución

Cada pedido guarda como mucho una funeraria y **cómo llegó**: web, QR, teléfono,
director o confirmado por Maky.

Prioridad, de mayor a menor:
1. Lo que Maky marque o corrija a mano.
2. El pedido lo armó el director en el portal.
3. La cookie del link.

Reglas:
- La cookie guarda funeraria, vía (web o QR) y fecha del último clic. Es del dominio
  de Maky, `HttpOnly`, `Secure`, `SameSite=Lax` y dura 30 días. No lleva datos personales.
- El servidor la lee al crear el pedido web y revisa que la funeraria esté activa y
  que no hayan pasado los 30 días. El navegador nunca manda la funeraria como dato
  del formulario.
- Si el comprador vuelve a calcular el mismo pedido sin terminar, la atribución que
  ya tenía se conserva.
- Si la atribución falla por lo que sea, el pago sigue y el error se registra.
- Cuentan todos los pedidos de la tienda hechos en esos 30 días, no solo los de
  condolencias. No cuentan la compra de tarjetas de regalo, las suscripciones ni los
  eventos y bodas. El sistema bloquea los pedidos de origen «evento». Las suscripciones
  se toman a mano y no llevan marca: basta con que Maky no les ponga funeraria.
- Un pedido cargado a una cuenta por cobrar no se puede atribuir, y si uno atribuido se
  pasa a cuenta, su comisión se anula. Si el teléfono del comprador es el de la funeraria
  o de su personal, el panel avisa a Maky, que decide.
- «Repetir orden» no copia la atribución.
- Pausada o terminada, el link lleva a `/sympathy` y no atribuye. Los pedidos ya
  hechos conservan su comisión.
- Todo cambio de atribución queda en el historial del pedido.

**Posibles referidos.** Un pedido sin funeraria cuya entrega va a la dirección de una
asociada activa aparece en el panel como «¿Lo refirió X?», con Sí y No. Nunca se
atribuye solo: una entrega a la funeraria no prueba que ella lo recomendara.

### Comisión

**Base:** lo que de verdad se cobró por las flores, es decir, el total menos impuesto,
entrega y propina, nunca menor que cero. En un pedido normal es igual al subtotal menos
descuentos. Se calcula desde el total porque el panel permite escribir un total más bajo
a mano, y Maky no debe pagar comisión por dinero que no cobró. Un código de entrega
gratis no reduce la base. Pagar con una tarjeta de regalo tampoco.

**Pagado** quiere decir marcado como pagado y sin saldo por cobrar.

**Estados de cada pedido:**

| Estado | Cuándo |
|---|---|
| Pendiente | Atribuido, y le falta pago o entrega |
| Confirmada | Pagado y entregado (o recogido) |
| Anulada | Cancelado, reembolsado o sin atribución |

Los pedidos web sin pagar no aparecen: son compras abandonadas. Si un pedido confirmado
vuelve a deber dinero y su mes sigue abierto, regresa a Pendiente; al saldarse recupera su
fecha original. Si el mes ya cerró, se trata como un ajuste.

**Mes:** el mes calendario, hora de Nueva York, en que se confirmó. La fecha de
confirmación es la última de dos que ya quedan fijas, el pago y la entrega, y no se mueve
si después se edita el pedido.

**Llegó tarde:** si un pedido se atribuye o se descubre cuando su mes ya está cerrado,
entra en el primer mes abierto, con su fecha real a la vista. Así la funeraria no pierde
la comisión y el mes cerrado no se toca. Suma en las ventas del mes donde entra.

**Cálculo:** los pedidos confirmados del mes se suman en orden de confirmación. Hasta
la cifra se paga la base; sobre lo que exceda, la alta. Un pedido puede quedar partido
entre las dos. Ejemplo con cifra de $5,000 y ventas de $6,200:
$5,000 × 20% + $1,200 × 30% = **$1,360**.

El redondeo se hace sobre el acumulado, para que las líneas sumen exactamente el total.
Todo en centavos enteros. Lo pendiente se muestra como estimado a la tasa base.

**No se pierde ni se duplica.** Cada pedido tiene como mucho una atribución. La comisión
de un mes abierto no se guarda: se calcula desde el pedido cada vez que se mira, así que no
hay avisos que se pierdan ni filas que se dupliquen. Solo se congela al cerrar el mes. Un
fallo aquí nunca detiene un pago ni una entrega. (Ajustado al escribir el plan de la
etapa 1; antes decía una fila guardada por pedido. El resultado es el mismo.)

**Pagado y sin marcar entregado:** si pasaron dos días de la fecha de entrega, el
panel lo lista para que Maky lo marque. Si no, esa comisión quedaría pendiente siempre.

### Reporte mensual

Es la «factura» de la comisión: lo que Maky le debe a la funeraria.

- Maky lo cierra con un botón cuando el mes terminó. No se cierra solo. El panel avisa
  desde el día 1 si hay meses por cerrar.
- Al cerrar se congela: número propio (`FC-1001`), periodo, condiciones usadas, cada
  pedido con base y comisión, ajustes, total y fecha límite de pago.
- Un mes sin pedidos ni ajustes no genera reporte.
- **Ajustes:** un monto con signo y un motivo obligatorio. Cubren un reembolso posterior
  o un error. Van en el primer mes abierto; un mes cerrado no se reescribe.
- Si un pedido de un mes cerrado cambia de base, o si se le quita la atribución, el
  panel muestra la diferencia y propone el ajuste. Maky lo acepta o lo descarta. La
  diferencia sale de recalcular el mes entero, porque así lo define el convenio: quitar un
  pedido de $1,000 de aquel mes de $6,200 baja la comisión de $1,360 a $1,060, o sea $300.
- Si el total queda negativo, no hay pago y el saldo pasa al reporte siguiente.
- **Pago:** Maky registra fecha, método y referencia. El pago es completo; no hay
  abonos. Se puede deshacer si se marcó por error. No entra en el Cierre del día.
- Se puede anular un reporte sin pagar y volver a cerrar el mes. El número no se reutiliza.
- El panel muestra el total pagado en el año por funeraria, útil para el contador.

### Privacidad

La funeraria ve de cada pedido: número, fecha, arreglo, nombre en la entrega, fecha y
estado de la entrega, foto si la entrega fue en la propia funeraria, vía, base y comisión.

No ve nombre, teléfono, correo ni dirección del comprador, mensaje de la tarjeta, forma
de pago ni notas internas. La excepción es la etapa 3: ve los datos que ella misma
escribió en los pedidos que armó.

El servidor arma esa vista con una lista cerrada de campos. Nunca envía el pedido completo.

---

## Etapa 1: link, QR y comisiones

### Lo que ve la familia

`/f/<slug>` es el link para la web y `/f/<slug>/qr` el del código. Los dos ponen la
cookie y llevan a la página de la funeraria, en español o inglés según el navegador.

```
┌──────────────────────────────────────┐
│  Maky The Diva Flowers               │
│                                      │
│  Flores para las familias de         │
│  Roslyn Heights Funeral Home         │
│  Entregamos directo en 75 Mineola…   │
│                                      │
│  [arreglo] [arreglo] [arreglo]       │
│                                      │
│  ¿Prefiere hablar? (516) 484-3456    │
│  La funeraria puede recibir una      │
│  comisión por los pedidos.           │
└──────────────────────────────────────┘
```

- Muestra el catálogo de condolencias, con los precios vigentes del panel.
- Al pagar, la entrega viene con la dirección, el teléfono y el nombre del lugar (la
  funeraria). El comprador puede cambiarlos. El campo del nombre pide **la persona a quien
  se honra** («En memoria de…»), que es lo que la funeraria necesita para poner las flores
  en la sala correcta y lo que la identifica en el portal.
- El nombre del lugar es un dato nuevo y opcional de la dirección de entrega. Sale en la
  hoja impresa, en la ruta de entregas y en el detalle de la orden.
- No sale en Google ni en el sitemap: son páginas casi iguales entre sí.
- Usa solo el nombre de la funeraria, sin su logo.
- La línea de la comisión va siempre visible y su texto lo revisa el abogado.

### Lo que ve Maky

Una sección nueva, **Funerarias**, dentro de «Más», con las piezas del panel actual.

- **Lista:** funeraria, estado, ventas y comisión del mes, reporte por pagar. Arriba,
  lo que necesita atención: posibles referidos, pagados sin marcar entregados, meses
  por cerrar y reportes por pagar.
- **Ficha:** condiciones; link, código del botón para copiar y QR para descargar (PNG y
  SVG); pedidos; reportes y ajustes.
- **Alta:** desde una guardada o nueva. Si su código postal está fuera de la zona de
  entrega, no se activa y se explica por qué.
- **Nueva orden:** campo «Referido por», opcional, con las asociadas activas. Elegir la
  dirección de una asociada lo sugiere, pero no lo marca.
- **Detalle de orden:** muestra la funeraria y la vía, y permite corregirla. Si el
  mes ya cerró, el cambio sale como ajuste propuesto.

En la etapa 1 el reporte se entrega como PDF o página imprimible desde el panel.

### Botón para la web de la funeraria

Un fragmento corto de HTML sin JavaScript: un enlace con estilo propio a
`https://makythedivaflowers.com/f/<slug>`. La ficha también da el link solo, para quien
use un constructor de páginas.

### Textos que cambian

- `/sympathy` promete hoy «descuento exclusivo de partner». Se reemplaza por lo que se
  ofrece de verdad: página propia, comisión según convenio y coordinación directa.
- La política de privacidad menciona la cookie de referido y sus 30 días.

---

## Etapa 2: portal

En `/<idioma>/partners`, inglés por defecto con opción de español. Pensado primero para
el teléfono, con la marca de Maky y no con el aspecto del panel.

**Acceso.** Maky agrega personas (nombre y celular) en la ficha. Entran con un código
por SMS, con las mismas protecciones del acceso de clientes: código cifrado, 10 minutos,
un solo uso, 5 intentos, límites por número y por conexión, y la misma respuesta para un
número desconocido. La sesión usa llaves propias: no abre el panel ni una cuenta de
cliente, y al revés tampoco. En cada pedido al servidor se revisa que la persona siga
activa, así que quitarla la saca de inmediato. La sesión dura 30 días. Una persona puede
pertenecer a varias funerarias y cambiar entre ellas.

**Pantallas:**

```
Roslyn Heights Funeral Home            Salir
┌───────────┬───────────┬───────────┐
│ Este mes  │ Pendiente │ Por pagar │
│ $1,360.00 │ ~$180.00  │ $940.00   │
└───────────┴───────────┴───────────┘
Pedidos
#4821  Corona blanca · J. Rivera
       Entregado 27 dic · web      $90.00
#4830  Spray de rosas · M. Chen
       Sale mañana · teléfono     ~$110.00
```

- **Inicio:** las tres cifras y los pedidos recientes. Se actualiza cada minuto mientras
  está a la vista. «Tiempo real» significa eso.
- **Pedidos:** lista con filtro por mes y estado.
- **Reportes:** cada mes con su estado (por pagar, pagado, anulado) y descarga en PDF.
- **Mi link:** link, QR y botón para copiar.

Al publicar un reporte, Maky puede avisar por SMS con un toque. No se envía solo.

Una funeraria pausada entra y ve todo. Una terminada entra durante 12 meses en modo
lectura.

### Decisiones al construirla (2026-12-29)

Precisan lo anterior; donde no coincidan, vale esto.

1. **En revisión.** Un mes terminado que Maky aún no cierra se muestra aparte de las tres
   cifras, solo si existe.
2. **Un pedido en un reporte se ve como quedó en el reporte**, aunque después cambie. La
   diferencia llega como ajuste, y la lista suma siempre lo mismo que los reportes.
3. **La fecha visible es el día acordado de entrega**, con su estado: programado, entregado
   o «Sin comisión». Este último cubre los cancelados, los reembolsados y los que pasaron a
   una cuenta por cobrar. No se dice que falta el pago.
4. **PDF:** el portal abre el mismo reporte imprimible del panel, con su botón para guardarlo.
   No se genera un archivo en el servidor.
5. **Sacar a una persona cierra las sesiones de ese número**, aunque luego se vuelva a
   agregar. Si sigue en otra funeraria, entra otra vez con un código.
6. **Un código rechazado responde siempre igual**, sin decir si venció, se agotó o el número
   no existe.
7. **El link que da Maky es `/en/partners`**, con botón para cambiar a español.
8. **La foto aparece cuando el pedido está entregado**, no al subirla: el panel todavía
   puede descartarla. Y **solo si la entrega fue en la propia funeraria** (2026-12-30): el
   link cuenta 30 días y una compra posterior puede ir a una casa particular.
9. **Sin analítica ni aviso de cookies en el portal**: Clarity graba la pantalla, y ahí hay
   nombres de difuntos.
10. **Los ajustes se dicen aparte.** Si «Este mes» o un mes en revisión incluye saldos o
    ajustes, se muestra cuánto suman, nunca el motivo. El motivo sale en el reporte.
11. **Aviso de reporte por SMS:** si no se sabe si salió, queda «sin confirmar» y no se
    repite a esa persona en 10 minutos. «Falló» es solo un rechazo seguro.

---

## Etapa 3: pedidos del director y soporte

### El director arma el pedido

1. Elige arreglos del catálogo de condolencias, al precio público.
2. Pone el nombre en la entrega, fecha y hora, y mensaje de la tarjeta. La dirección ya
   viene puesta.
3. Escribe nombre, celular e idioma de quien paga, y confirma que esa persona aceptó
   recibir el mensaje.
4. La familia recibe un SMS con un link corto. Ve el resumen y paga con tarjeta.

Reglas:
- El pedido es de un origen nuevo, «funeraria». Sin pagar no se imprime ni entra a
  producción, igual que uno web, y no aparece en Por cobrar.
- Maky y el director lo ven como «Esperando pago», con reenvío del link (máximo 3).
- El link sirve hasta el día de la entrega: cada vez que se abre crea un cobro nuevo si
  el anterior venció. Un pedido ya pagado muestra la confirmación y no cobra otra vez.
- Si la entrega es hoy o mañana y sigue sin pagar, el panel lo destaca para Maky.
- Pasada la fecha sin pago, queda vencido y el link ya no cobra.
- Al pagar ocurre lo mismo que con un pedido web: impresión, avisos, cliente en el CRM y
  confirmación por SMS. Una sola vez, aunque Stripe repita el aviso.
- El precio queda fijo cuando se envía. El director puede cancelar mientras no esté
  pagado; después, solo Maky.
- El permiso del SMS es para ese pedido, nunca para promociones.
- El director también puede copiar el link de pago. Sirve cuando la persona bloqueó los SMS
  o el mensaje falla, y el portal lo dice en vez de darlo por enviado.
- La impresión, el correo de pagado y el alta en el CRM hay que construirlos para este
  origen: el camino del link de pago no los hace hoy.

#### Decisiones al construirla: pedidos (2026-12-31)

Precisan lo anterior; donde no coincidan, vale esto.

1. **La solicitud no es una orden hasta que se paga.** Al pagar recibe su número y entra a
   la Bandeja como pedido de funeraria. Antes, Maky la ve en la ficha de la funeraria y, si
   es para hoy o mañana, en la Bandeja. No sale en el Libro de órdenes.
2. **El link cobra hasta la hora acordada de entrega**, no hasta el final del día. Stripe
   exige que un cobro dure al menos 30 minutos: uno abierto justo antes puede pagarse poco
   después.
3. **Si entra dinero, siempre hay orden.** Si la solicitud estaba cancelada o vencida, la
   orden se crea igual y Maky recibe un SMS para decidir. También se le avisa de un segundo
   pago, de un monto distinto, de un pago sin solicitud y de una comisión que no se pudo
   anotar.
4. **Un solo cobro abierto a la vez.** Ver la página no crea ninguno: solo el botón de
   pagar. Cancelar cierra primero el cobro; si la familia ya había pagado, queda pagada y
   se dice.
5. **Solo tarjeta**, con Apple Pay y Google Pay.
6. **El nombre del difunto no va en el SMS**, solo el de la funeraria.
7. **La comisión se gana aunque el convenio termine entre el envío y el pago.** Maky puede
   quitarla, con confirmación, y volver a ponerla sin importar las fechas.
8. **No suma sellos ni premios de fidelidad, ni se registra como compra web en Google.**
9. **La dirección viene puesta y se puede cambiar**, dentro de la zona de entrega. Quien
   recibe es el teléfono de la funeraria; si no tiene, el de la persona que envía.
10. **Sin edición.** Se cancela y se arma otra; «Repetir» la llena, menos el día, la hora y
    el permiso del SMS.
11. **El director confirma el total que se cobra.** Si el precio cambió mientras revisaba,
    no se envía nada y ve el nuevo. Después de enviar queda fijo: si un arreglo cambia de
    precio o se retira antes del pago, sale en la orden con el nombre y el precio enviados.
12. **Reenvíos:** 3 entre el director y Maky, con 2 minutos de espera, o 10 si no se sabe si
    el anterior salió. Con el convenio en pausa o terminado nadie envía ni reenvía, pero el
    link sigue cobrando y Maky lo puede copiar.
13. **Límites:** 10 arreglos distintos y 20 de cada uno, entrega hasta 180 días adelante, 30
    solicitudes al día por funeraria y 10 cada 15 minutos por persona.
14. **Una solicitud sin pagar se ve en el portal hasta 30 días** después de su creación o de
    su fecha de entrega, lo que sea más tarde. Las pagadas pasan a los pedidos.
15. **El borrador vive solo en esa pestaña del navegador** y se borra al enviar o al salir.

### Soporte

El portal tiene un chat con Maky, que puede ir ligado a un pedido. El hilo es por persona,
no por funeraria, y aparece en la sección Mensajes con el nombre de la funeraria y el mismo
aviso de no leído.

Responder desde Mensajes no existe hoy. Se construye **solo para los hilos de funerarias**;
contestar SMS a cualquier cliente queda fuera de este proyecto. La respuesta de Maky se
guarda en el portal y además se envía por SMS a la persona. Si esa persona contesta el SMS,
llega a la bandeja normal, y Maky lo ve con el nombre de la funeraria.

El portal muestra solo lo escrito en ese chat. Un director que también es cliente no ve ahí
sus mensajes personales de pedidos. Si bloqueó los SMS, la respuesta queda en el portal.
También hay un botón para llamar.

#### Decisiones al construirla: chat (2027-01-01)

Precisan lo anterior; donde no coincidan, vale esto.

1. **La conversación es de un número de celular en una funeraria.** Si sacan a la persona y
   la vuelven a agregar, conserva su historia. Quien está en dos funerarias tiene una
   conversación en cada una. Un compañero no ve la de otro.
2. **Maky se entera en el panel**, con el mismo aviso de los SMS de clientes. No le llega un
   SMS a su celular.
3. **El SMS con la respuesta lleva las primeras 300 letras** y siempre el link para leer el
   resto y contestar en el portal.
4. **Si la persona contesta ese SMS**, su mensaje llega a su conversación normal en Mensajes,
   con el nombre de la funeraria y un botón para abrir su chat del portal. No entra al chat.
5. **Con el convenio en pausa, o hasta 12 meses después de terminado, se puede escribir.**
   Sin acceso, Maky lee la conversación, pero no puede responder ahí y el panel se lo dice.
6. **Maky puede escribir primero**, con el botón «Mensajes» de cada persona en la ficha de la
   funeraria.
7. **Un mensaje cuenta como leído cuando se ve en la pantalla**, no al abrir la conversación.
   Si llega uno mientras se lee más arriba, sale «Mensajes nuevos» y sigue sin leer.
   En Mensajes, el que llega con la conversación abierta suena como los demás avisos y sigue
   sin leer hasta que alguien toca la pantalla.
8. **Cada respuesta de Maky dice qué pasó con su SMS:** «Enviado por SMS», «No recibe SMS»,
   «SMS falló», «Sin confirmar», «SMS apagado» o «Modo de prueba: no se envió». En todos los
   casos la respuesta queda en el portal.
9. **El chat abierto busca mensajes nuevos cada 15 segundos.** En las demás pantallas del
   portal, el número del menú se actualiza al cambiar de página. El SMS avisa mientras tanto.
10. **Lo que se está escribiendo queda en esa pestaña**, por persona y por conversación,
    aunque venza la sesión. Un compañero que entre después no lo ve. En el portal se borra al
    salir.
11. **El portal y sus SMS tratan de «tú».**

---

## Cómo se comprueba

**Etapa 1**
- Clic en el link, navegar por la tienda, volver al día 29 y comprar: se atribuye. El día
  31, no. Dos links: gana el último.
- Pagar por cada uno de los cinco caminos válidos produce una sola comisión, también si
  Stripe repite el aviso. Un pedido a cuenta no produce ninguna.
- Un total bajado a mano baja la base.
- Cancelar anula; editar cambia la base; el ejemplo de $6,200 da $1,360 y las líneas suman
  el total.
- Un mes cerrado no cambia cuando se edita uno de sus pedidos, y aparece el ajuste. Quitar
  $1,000 del ejemplo propone −$300.
- Un «Sí» tardío entra en el mes abierto.
- Con la atribución rota a propósito, el pago web funciona.
- Los cobros, totales y sellos de un pedido sin funeraria son idénticos a los de hoy.

**Etapa 2**
- La funeraria A no puede leer nada de la B, ni cambiando el identificador en la dirección.
- Las tres sesiones (panel, cliente y funeraria) no se abren entre sí en ningún sentido.
- La respuesta del servidor no contiene teléfono, correo ni mensaje de tarjeta del comprador.
- Quitar a una persona la saca en su siguiente acción.

**Etapa 3**
- Un pedido sin pagar no se imprime; pagado se imprime una vez.
- Abrir el link dos veces no cobra dos veces.

En las tres: 390, 820 y 1280 px, los dos idiomas, base de datos nueva y copia de una
existente.

## Límites del entorno

- Next.js 16 con cambios importantes: leer la guía en `node_modules/next/dist/docs/` antes
  de escribir código.
- `proxy.ts` debe dejar pasar `/f/` sin tocar el idioma, y proteger lo de siempre.
- `/partners` y sus datos nunca se guardan en caché, como `/account`. Se verifica con
  `next start`, no en desarrollo.
- Las migraciones corren en paralelo durante la publicación. El número se elige al
  construir: el último hoy es 044.
- Las columnas nuevas de `orders` pasan por `types/order.ts`, `lib/order-row.ts` y las dos
  listas de `upsertSqlite`; si falta una, una edición borraría la atribución.

## Lo que queda a criterio de quien construye

Nombres de tablas, columnas y archivos; cómo se guarda la foto de las condiciones; cómo se
precarga la dirección en el pago; la forma de generar el PDF, siguiendo la de las facturas;
y el detalle visual, dentro de la marca y de las piezas existentes.

## Decisiones tomadas por Claude, para que el dueño las revise

1. Cuentan todos los pedidos de la tienda en los 30 días, no solo los de condolencias.
2. La base es lo cobrado por las flores: el total sin impuesto, entrega ni propina.
3. El mes lo define la confirmación (pagado y entregado), no la fecha de compra.
4. Maky cierra cada mes y registra el pago a mano; 15 días para pagar por defecto.
5. La página de la funeraria muestra una línea que dice que puede recibir comisión.
6. La funeraria no ve el nombre del comprador, solo el nombre de la entrega.
7. Al terminar el convenio, la funeraria conserva acceso de lectura 12 meses.
8. Un pedido atribuido tarde entra en el primer mes abierto, no se pierde.
9. Los pedidos cargados a una cuenta por cobrar no ganan comisión.
10. En la compra se pide el nombre de la persona a quien se honra.
11. Responder mensajes desde el panel se construye solo para funerarias.

## Fuera del código

- Al convenio le faltaban los 30 días y la regla de pagado y entregado. Ya se agregaron a
  los PDF el 2026-12-28.
- Un abogado revisa el convenio y la línea de comisión antes de la primera firma. La regla
  de Nueva York (10 NYCRR 79.4 y 78.1) pone la obligación de informar en la funeraria.
