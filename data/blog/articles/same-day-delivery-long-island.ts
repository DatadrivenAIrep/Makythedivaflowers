import { type BlogArticle, cta, h2, list, p, products, qa, tip } from "../types";

export const sameDayDeliveryLongIsland: BlogArticle = {
  slug: "same-day-flower-delivery-long-island-guide",
  category: "local",
  title: {
    en: "Same-day flower delivery on Long Island: how it really works",
    es: "Entrega de flores el mismo día en Long Island: cómo funciona de verdad",
  },
  seoTitle: {
    en: "Same-Day Flower Delivery on Long Island: How It Works",
    es: "Entrega de flores el mismo día en Long Island: cómo funciona",
  },
  description: {
    en: "Order cutoff, delivery areas, what a local florist does differently from a national site, and how to make sure your flowers arrive today in Nassau County.",
    es: "Hora límite, zonas de entrega y qué hace distinto una floristería local: cómo asegurarte de que tus flores lleguen hoy en Nassau County.",
  },
  date: "2026-12-07",
  readingMinutes: 5,
  coverProduct: "garden-party",
  body: [
    p(
      "You remembered the birthday at 11 a.m. It happens to everyone, and it is exactly what same-day delivery is for. Here is what actually happens between your order and the doorbell, and how to make sure it goes right.",
      "Te acordaste del cumpleaños a las 11 de la mañana. Le pasa a todo el mundo, y para eso existe la entrega el mismo día. Esto es lo que pasa de verdad entre tu pedido y el timbre, y cómo asegurarte de que salga bien.",
    ),
    h2("The cutoff: {cutoff}", "La hora límite: {cutoff}"),
    p(
      "Orders placed before **{cutoff}** go out the same day. That is not an arbitrary number: the arrangement is designed after you order, not pulled from a shelf, and our drivers need the afternoon to reach every address. After the cutoff, call us at [{phone}](tel:phone) — if there is still room on a route, we will say yes; if there isn't, we will tell you and deliver first thing tomorrow.",
      "Los pedidos hechos antes de las **{cutoff}** salen el mismo día. No es un número arbitrario: el arreglo se diseña después de que lo pides, no se saca de un estante, y nuestros conductores necesitan la tarde para llegar a cada dirección. Después de la hora límite, llámanos al [{phone}](tel:phone) — si todavía hay espacio en una ruta, te decimos que sí; si no, te lo decimos y entregamos mañana a primera hora.",
    ),
    h2("Where we deliver", "Dónde entregamos"),
    p(
      "Our studio is at {address}. From there we hand-deliver across Nassau County and into nearby Queens and western Suffolk. These are the towns we are in most often:",
      "Nuestro taller está en {address}. Desde ahí entregamos en mano en todo Nassau County y en zonas cercanas de Queens y el oeste de Suffolk. Estos son los pueblos donde más estamos:",
    ),
    list([
      ["[Roslyn](/flower-delivery/roslyn-ny) and Roslyn Heights", "[Roslyn](/flower-delivery/roslyn-ny) y Roslyn Heights"],
      ["[Manhasset](/flower-delivery/manhasset-ny)", "[Manhasset](/flower-delivery/manhasset-ny)"],
      ["[Great Neck](/flower-delivery/great-neck-ny)", "[Great Neck](/flower-delivery/great-neck-ny)"],
      ["[Port Washington](/flower-delivery/port-washington-ny)", "[Port Washington](/flower-delivery/port-washington-ny)"],
      ["[Garden City](/flower-delivery/garden-city-ny)", "[Garden City](/flower-delivery/garden-city-ny)"],
      ["[Mineola](/flower-delivery/mineola-ny) and [Williston Park](/flower-delivery/williston-park-ny)", "[Mineola](/flower-delivery/mineola-ny) y [Williston Park](/flower-delivery/williston-park-ny)"],
    ]),
    p(
      "Delivery is a flat fee by area, shown at checkout as soon as you enter the ZIP code. The full list of areas and rates is on our [delivery page](/legal/shipping).",
      "La entrega tiene una tarifa fija por zona, que aparece en el pago en cuanto escribes el código postal. La lista completa de zonas y tarifas está en nuestra [página de entregas](/legal/shipping).",
    ),
    h2("Local florist or national website?", "¿Floristería local o sitio nacional?"),
    p(
      "Most big flower websites don't make or deliver anything. They take your order, keep a share and forward it to whichever local shop accepts it — so the bouquet you get depends on a florist you never chose, working with less money than you paid. When you order from a local florist directly, the person who takes your order is in the same room as the person who makes it, and the photo you picked is the recipe they work from.",
      "La mayoría de los grandes sitios de flores no hacen ni entregan nada. Toman tu pedido, se quedan con una parte y lo reenvían a la floristería local que lo acepte — así que el ramo que recibes depende de un florista que nunca elegiste, trabajando con menos dinero del que pagaste. Cuando pides directo a una floristería local, quien toma tu pedido está en el mismo cuarto que quien lo hace, y la foto que escogiste es la receta con la que trabajan.",
    ),
    tip(
      ["Five details that prevent a failed delivery", "Cinco detalles que evitan una entrega fallida"],
      [
        "The recipient's mobile number. The apartment, suite or floor. The business name if it is an office. The hours they will be there. And whether we may leave it with a doorman or neighbor. With those five, almost nothing goes wrong.",
        "El celular de quien recibe. El apartamento, la suite o el piso. El nombre del negocio si es una oficina. El horario en que va a estar. Y si podemos dejarlo con el portero o un vecino. Con esos cinco, casi nada sale mal.",
      ],
    ),
    h2("If nobody is home", "Si no hay nadie en casa"),
    p(
      "We text the recipient and leave the arrangement in a safe, shaded spot, then let the recipient or the buyer know where it is. If you would rather we leave it with a doorman or a neighbor, or try again at another time, tell us when you order.",
      "Le escribimos a quien recibe y dejamos el arreglo en un lugar seguro y con sombra, y avisamos a quien recibe o a quien compró dónde quedó. Si prefieres que lo dejemos con el portero o un vecino, o que volvamos a otra hora, dínoslo al hacer el pedido.",
    ),
    products(
      ["Ready for same-day delivery", "Listos para entrega el mismo día"],
      ["designers-choice", "sunny-side-up", "wrapped-red-roses", "garden-party"],
    ),
    cta(
      [
        "Order before {cutoff} and it goes out today — designed in Albertson, delivered by us.",
        "Pide antes de las {cutoff} y sale hoy — diseñado en Albertson, entregado por nosotros.",
      ],
      ["See delivery areas", "Ver zonas de entrega"],
      "/flower-delivery",
    ),
  ],
  faq: [
    qa(
      ["What is the cutoff for same-day flower delivery?", "¿Cuál es la hora límite para entrega de flores el mismo día?"],
      [
        "Order before {cutoff} for delivery the same day. After that, call {phone}: when a route still has room we can often fit one more.",
        "Pide antes de las {cutoff} para entrega el mismo día. Después de esa hora, llama al {phone}: cuando una ruta todavía tiene espacio, muchas veces podemos sumar uno más.",
      ],
    ),
    qa(
      ["Do you deliver flowers on Sundays?", "¿Entregan flores los domingos?"],
      [
        "The studio is open seven days a week, with shorter hours on Sunday. For a Sunday delivery, order early in the day or the day before.",
        "El taller abre los siete días de la semana, con horario más corto el domingo. Para una entrega en domingo, pide temprano o el día anterior.",
      ],
    ),
    qa(
      ["Can I choose a delivery time?", "¿Puedo elegir la hora de entrega?"],
      [
        "You can choose a delivery window — morning, midday, afternoon or evening. If the timing is critical, such as a surprise or a service, call us so we can plan the route around it.",
        "Puedes elegir una franja de entrega — mañana, mediodía, tarde o noche. Si la hora es crítica, como una sorpresa o un servicio, llámanos para planear la ruta alrededor de ella.",
      ],
    ),
  ],
};
