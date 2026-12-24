// data/products.ts
import type { Product } from "@/types/product";

const img = (slug: string, n: number, alt: { en: string; es: string }, aspect: "4/5" | "1/1" | "16/9" = "4/5") => ({
  src: `https://picsum.photos/seed/${slug}-${n}/1200/1500`,
  alt,
  aspect,
});

export const PRODUCTS: Product[] = [
  // ─── Signature statement piece ───────────────────────────
  {
    id: "p-arr-ie01",
    slug: "ivory-and-emerald",
    addedAt: "2026-08-17",
    title: { en: "Ivory & Emerald", es: "Marfil y Esmeralda" },
    category: "sympathy",
    blurb: {
      en: "Our grandest white-and-green statement — cascading phalaenopsis orchids, green cymbidium, and calla lilies, built by hand into a piece that quiets the whole room.",
      es: "Nuestra pieza blanca y verde más imponente — orquídeas phalaenopsis en cascada, cymbidium verde y callas, armadas a mano en un arreglo que silencia la sala entera.",
    },
    description: {
      en: "A one-of-a-kind showpiece, built stem by stem the morning it ships: cascading white phalaenopsis orchids, green cymbidium, calla lilies, garden and spray roses, and white-and-green hydrangea, gathered with bells of Ireland in a hand-painted ceramic urn. This is the arrangement for the head table, the gallery entrance, the moment that deserves more than a bouquet — the kind of flowers that say the occasion mattered before anyone reads the card. Made to order on Long Island; reserve at least 24 hours ahead so we can source every orchid at its peak. Shown as pictured.",
      es: "Una pieza central irrepetible, armada tallo por tallo la mañana del envío: orquídeas phalaenopsis blancas en cascada, cymbidium verde, callas, rosas de jardín y mini-rosas, y hortensias blancas y verdes, reunidas con bells of Ireland en un jarrón de cerámica pintado a mano. Es el arreglo para la mesa principal, la entrada del salón, el momento que merece más que un ramo — de esas flores que dicen que la ocasión importaba antes de que alguien lea la tarjeta. Hecho por encargo en Long Island; reserva con al menos 24 horas para conseguir cada orquídea en su punto. Tal cual la foto.",
    },
    images: [
      {
        src: "/products/ivory-and-emerald.jpg",
        alt: {
          en: "Grand white and green arrangement of orchids, calla lilies, roses and hydrangea in a hand-painted ceramic urn",
          es: "Gran arreglo blanco y verde de orquídeas, callas, rosas y hortensias en jarrón de cerámica pintado a mano",
        },
        aspect: "4/5",
      },
    ],
    variants: [
      {
        id: "as-shown",
        label: { en: "As shown", es: "Tal cual la foto" },
        priceCents: 108000,
        subtitle: { en: "Grand scale · made to order", es: "Gran escala · por encargo" },
      },
    ],
    tags: ["staff-pick"],
    occasions: ["congrats", "sympathy"],
    colorFamily: ["white", "green"],
    active: true,
    quoteOnly: true,
    seo: {
      title: {
        en: "Ivory & Emerald — Grand White & Green Arrangement | Diva Flowers",
        es: "Marfil y Esmeralda — Gran Arreglo Blanco y Verde | Diva Flowers",
      },
      description: {
        en: "A grand one-of-a-kind arrangement of white orchids, calla lilies, and green cymbidium in a hand-painted urn. Statement piece for celebrations and tributes on Long Island.",
        es: "Gran arreglo irrepetible de orquídeas blancas, callas y cymbidium verde en jarrón pintado a mano. Pieza central para celebraciones y homenajes en Long Island.",
      },
    },
  },
  // ─── Maky catalog import — pilot (8) ─────────────────────
  {
    id: "p-arr-m01",
    slug: "a-thousand-heartbeats",
    addedAt: "2026-05-01",
    title: { en: "A Thousand Heartbeats", es: "Mil Latidos" },
    category: "arrangements",
    blurb: {
      en: "For the anniversary that deserves more than the dinner reservation — roses and dahlia, hand-built that morning.",
      es: "Para el aniversario que merece más que la cena reservada: rosas y dalia armadas a mano la mañana misma.",
    },
    description: {
      en: "Dense composition of red garden roses and burgundy dahlia over seasonal greenery, set in a low vase made for the dining table. This is the gift that says 'I remembered' before the card is even opened — the kind of gesture that takes years of practice to look this effortless. Order before 2:00 pm and it walks through her door this afternoon, hand-built today on Long Island.",
      es: "Composición densa de rosas rojas y dalia borgoña sobre follaje de temporada, montada en jarrón bajo para la mesa del comedor. Este es el regalo que dice «me acuerdo» antes de que se abra la tarjeta — el detalle que toma años de práctica para verse así de natural. Ordénalo antes de las 2:00 pm y entra por su puerta esta tarde, hecho a mano hoy en Long Island.",
    },
    images: [
      {
        src: "/products/a-thousand-heartbeats.jpg",
        alt: { en: "Red rose and dahlia arrangement in a low vase, front view", es: "Arreglo de rosas rojas y dalia en jarrón bajo, vista frontal" },
        aspect: "4/5",
      },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Clásico" }, priceCents: 25000, subtitle: { en: "Lower stem count, same care", es: "Menos tallos, mismo cuidado" } },
      { id: "lush", label: { en: "Lush", es: "Generoso" }, priceCents: 28000 },
      { id: "opulent", label: { en: "Opulent", es: "Opulento" }, priceCents: 34400, subtitle: { en: "+35% more stems, larger vase", es: "+35% más tallos, jarrón más grande" } },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["anniversary", "romance", "mothers-day"],
    colorFamily: ["red", "pink"],
    active: true,
    seo: {
      title: { en: "A Thousand Heartbeats — Anniversary | Diva Flowers", es: "Mil Latidos — Aniversario | Diva Flowers" },
      description: {
        en: "Red roses and dahlia in a low vase, hand-built. Anniversary, romance. Same-day delivery on Long Island.",
        es: "Rosas rojas y dalia en jarrón bajo, hecho a mano. Aniversario, romance. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-m01",
    slug: "dozen-roses-bouquet",
    addedAt: "2026-05-01",
    title: { en: "Dozen Roses Bouquet", es: "Ramo de Doce Rosas" },
    category: "bouquets",
    blurb: {
      en: "Twelve red roses, hand-tied and delivered to her door — the classic, done the way it should be done.",
      es: "Doce rosas rojas atadas a mano y entregadas en su puerta — el clásico, hecho como tiene que hacerse.",
    },
    description: {
      en: "Twelve long-stem red roses, hand-tied and wrapped in matte paper — no plastic ribbon, no theatrics. These aren't the roses you grab on the way home; these are the ones that say the person thought it through before leaving the office. Order before 2:00 pm and they go out today on Long Island, fresh from the morning cut.",
      es: "Doce rosas rojas de tallo largo, atadas a mano y envueltas en papel mate — sin cinta plástica, sin floritura. No son las rosas que uno agarra de pasada; son las que demuestran que la persona lo pensó antes de salir de la oficina. Ordénalas antes de las 2:00 pm y salen hoy mismo en Long Island, recién cortadas esa mañana.",
    },
    images: [
      {
        src: "/products/dozen-roses-bouquet.jpg",
        alt: { en: "Twelve red roses wrapped in matte paper, tied with cord", es: "Doce rosas rojas envueltas en papel mate, atadas con cordón" },
        aspect: "4/5",
      },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Clásico" }, priceCents: 7900, subtitle: { en: "Lower stem count, same care", es: "Menos tallos, mismo cuidado" } },
      { id: "lush", label: { en: "Lush", es: "Generoso" }, priceCents: 10500 },
      { id: "opulent", label: { en: "Opulent", es: "Opulento" }, priceCents: 14200, subtitle: { en: "+35% more stems, larger vase", es: "+35% más tallos, jarrón más grande" } },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "anniversary", "romance", "congrats", "graduation"],
    colorFamily: ["red"],
    active: false,
    seo: {
      title: { en: "Dozen Red Roses Bouquet | Diva Flowers", es: "Ramo de Doce Rosas Rojas | Diva Flowers" },
      description: {
        en: "Twelve hand-tied red roses in matte wrap. Romance, anniversary. Same-day delivery on Long Island.",
        es: "Doce rosas rojas atadas a mano en papel mate. Romance, aniversario. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-m02",
    slug: "hundred-roses-vase",
    addedAt: "2026-05-01",
    title: { en: "Hundred Roses Vase", es: "Cien Rosas en Jarrón" },
    category: "arrangements",
    blurb: {
      en: "One hundred red roses in a single tall vase — the room changes before she finishes reading the card.",
      es: "Cien rosas rojas en un solo jarrón alto — la habitación cambia antes de que termine de leer la tarjeta.",
    },
    description: {
      en: "One hundred red roses arranged in a tall glass vase, built stem by stem across the morning of delivery. This is for the anniversaries you count on two hands, the proposals planned in silence, the thank-yous that don't fit in a sentence. Reserve at least 24 hours ahead anywhere in Long Island and we'll build all hundred the day they ship — book yours before stems run out for the week.",
      es: "Cien rosas rojas en jarrón alto de cristal, construidas tallo por tallo durante toda la mañana del envío. Es para los aniversarios que se cuentan con las dos manos, las pedidas de mano planeadas en silencio, los «gracias» que no caben en una frase. Reserva con 24 horas mínimo dentro de Long Island y armamos las cien el día de la entrega — sepárala antes de que se acaben los tallos de la semana.",
    },
    images: [
      {
        src: "/products/hundred-roses-vase.png",
        alt: { en: "One hundred red roses arranged in a tall glass vase", es: "Cien rosas rojas dispuestas en un jarrón de cristal alto" },
        aspect: "4/5",
      },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Clásico" }, priceCents: 47200, subtitle: { en: "Lower stem count, same care", es: "Menos tallos, mismo cuidado" } },
      { id: "lush", label: { en: "Lush", es: "Generoso" }, priceCents: 62900 },
      { id: "opulent", label: { en: "Opulent", es: "Opulento" }, priceCents: 84900, subtitle: { en: "+35% more stems, larger vase", es: "+35% más tallos, jarrón más grande" } },
    ],
    tags: ["staff-pick"],
    occasions: ["anniversary", "romance", "mothers-day"],
    colorFamily: ["red"],
    active: true,
    seo: {
      title: { en: "Hundred Red Roses Vase — Premium | Diva Flowers", es: "Cien Rosas Rojas en Jarrón — Premium | Diva Flowers" },
      description: {
        en: "One hundred red roses in a tall vase, hand-built. For anniversaries that count. Long Island, book 24 hours ahead.",
        es: "Cien rosas rojas en jarrón alto, hecho a mano. Para los aniversarios que cuentan. Long Island, reserva con 24 horas.",
      },
    },
  },
  {
    id: "p-bou-m02",
    slug: "sunburst-garden",
    addedAt: "2026-05-01",
    title: { en: "Sunburst Garden", es: "Jardín al Sol" },
    category: "bouquets",
    blurb: {
      en: "Sunflowers, gerbera, and yellow roses, hand-tied — the flowers that walk into the party first.",
      es: "Girasoles, gerberas y rosas amarillas atados a mano — la flor que entra primero a la fiesta.",
    },
    description: {
      en: "Hand-tied bouquet of sunflowers, orange gerbera, and yellow roses, bound with natural cord. This is the birthday gift that arrives before the cake and leaves the house five degrees warmer — chosen for the person who doesn't need more things, just more mornings like this one. Order before 2:00 pm and we hand them off at her door today, anywhere on Long Island.",
      es: "Ramo de mano con girasoles, gerberas naranjas y rosas amarillas, atado con cordón natural. Es el regalo de cumpleaños que llega antes que la torta y deja la casa cinco grados más cálida — pensado para la persona que ya no necesita más cosas, sino más mañanas como esta. Ordénalo antes de las 2:00 pm y lo entregamos en su puerta hoy mismo, en cualquier parte de Long Island.",
    },
    images: [
      {
        src: "/products/sunburst-garden.jpg",
        alt: { en: "Hand-tied bouquet of sunflowers, orange gerbera, and yellow roses", es: "Ramo atado a mano de girasoles, gerberas naranjas y rosas amarillas" },
        aspect: "4/5",
      },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Clásico" }, priceCents: 11300, subtitle: { en: "Lower stem count, same care", es: "Menos tallos, mismo cuidado" } },
      { id: "lush", label: { en: "Lush", es: "Generoso" }, priceCents: 15000 },
      { id: "opulent", label: { en: "Opulent", es: "Opulento" }, priceCents: 20300, subtitle: { en: "+35% more stems, larger vase", es: "+35% más tallos, jarrón más grande" } },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "anniversary", "congrats", "just-because", "graduation", "thank-you", "thinking-of-you"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Sunburst Garden — Birthday Bouquet | Diva Flowers", es: "Jardín al Sol — Ramo Cumpleaños | Diva Flowers" },
      description: {
        en: "Sunflowers, gerbera, and yellow roses, hand-tied. Birthday gift. Same-day delivery on Long Island.",
        es: "Girasoles, gerberas y rosas amarillas atados a mano. Regalo de cumpleaños. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-m03",
    slug: "rainforest-rhapsody",
    addedAt: "2026-05-01",
    title: { en: "Rainforest Rhapsody", es: "Rapsodia Selvática" },
    category: "arrangements",
    blurb: {
      en: "Anthurium, monstera, and orchid — closer to a greenhouse than a centerpiece, built to be photographed.",
      es: "Antúrios, monstera y orquídeas — más invernadero que centro de mesa, hecho para ser fotografiado.",
    },
    description: {
      en: "Tropical arrangement of red anthurium, monstera leaf, orchid, and heliconia on a low mossed base. Built for long dining tables, generous entryways, or anyone who collects pieces that get posted before the dinner guests arrive. Order before 2:00 pm and we build it the day it ships — same-afternoon delivery on Long Island while it's still in season.",
      es: "Arreglo tropical de antúrios rojos, follaje monstera, orquídeas y heliconias sobre base baja con musgo. Hecho para mesas largas, recibidores con espacio o para quien colecciona piezas que se publican antes de que lleguen los invitados a cenar. Ordénalo antes de las 2:00 pm y lo construimos el día del envío — entrega esa misma tarde en Long Island mientras dura la temporada.",
    },
    images: [
      {
        src: "/products/rainforest-rhapsody.jpg",
        alt: { en: "Tropical arrangement on a low base with red anthurium, monstera leaves, and orchids", es: "Arreglo tropical en base baja con antúrios rojos, hojas de monstera y orquídeas" },
        aspect: "4/5",
      },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Clásico" }, priceCents: 24800, subtitle: { en: "Lower stem count, same care", es: "Menos tallos, mismo cuidado" } },
      { id: "lush", label: { en: "Lush", es: "Generoso" }, priceCents: 33000 },
      { id: "opulent", label: { en: "Opulent", es: "Opulento" }, priceCents: 44600, subtitle: { en: "+35% more stems, larger vase", es: "+35% más tallos, jarrón más grande" } },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["birthday", "thank-you"],
    colorFamily: ["green", "mixed"],
    active: true,
    seo: {
      title: { en: "Rainforest Rhapsody — Tropical Arrangement | Diva Flowers", es: "Rapsodia Selvática — Arreglo Tropical | Diva Flowers" },
      description: {
        en: "Tropical arrangement with anthurium, monstera, and orchid on a low base. Long Island, same-day.",
        es: "Arreglo tropical con antúrios, monstera y orquídeas sobre base baja. Long Island, mismo día.",
      },
    },
  },
  {
    id: "p-gif-m01",
    slug: "designers-choice",
    addedAt: "2026-05-01",
    title: { en: "Designer's Choice", es: "A Elección de la Florista" },
    category: "gifts",
    blurb: {
      en: "You pick the budget — the florist picks from what's freshest in the studio this week.",
      es: "Tú pones el presupuesto — la florista escoge entre lo más fresco del taller esta semana.",
    },
    description: {
      en: "You choose the amount; the florist picks the bloom from this week's market cut. This is the gift for the person who knows Monday's stems beat three days of looking for 'something nice' — and the last-minute order that still walks in looking thought through. Order before 2:00 pm and we hand-build it for same-afternoon delivery anywhere on Long Island.",
      es: "Tú eliges el monto y la florista escoge la flor del corte fresco de esta semana. Es el regalo de quien sabe que los tallos del lunes valen más que tres días buscando «algo bonito» — y la orden de último minuto que igual termina viéndose pensada. Ordénalo antes de las 2:00 pm y lo armamos a mano para entrega esa misma tarde en cualquier parte de Long Island.",
    },
    images: [
      {
        src: "/products/designers-choice.png",
        alt: { en: "Maky the Diva Flowers & Events logo on a light background — designer's choice placeholder", es: "Logotipo de Maky the Diva Flowers & Events sobre fondo claro — marcador a elección de la florista" },
        aspect: "4/5",
      },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Clásico" }, priceCents: 5000, subtitle: { en: "Lower stem count, same care", es: "Menos tallos, mismo cuidado" } },
      { id: "lush", label: { en: "Lush", es: "Generoso" }, priceCents: 10000 },
      { id: "opulent", label: { en: "Opulent", es: "Opulento" }, priceCents: 20000, subtitle: { en: "+35% more stems, larger vase", es: "+35% más tallos, jarrón más grande" } },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["birthday", "anniversary", "romance", "congrats", "just-because", "mothers-day", "get-well", "graduation", "new-baby", "thank-you", "thinking-of-you", "sympathy"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Designer's Choice — Florist's Pick | Diva Flowers", es: "A Elección de la Florista | Diva Flowers" },
      description: {
        en: "You set the budget, the florist picks the day's flower. Same-day delivery on Long Island.",
        es: "Tú eliges el presupuesto, la florista elige la flor del día. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-m03",
    slug: "velvet-sun",
    addedAt: "2026-05-01",
    title: { en: "Velvet Sun", es: "Sol de Terciopelo" },
    category: "bouquets",
    blurb: {
      en: "A small hand-tied in warm yellows — the Wednesday flower, for days that don't ask for a reason.",
      es: "Pequeño ramo de mano en amarillos cálidos — la flor de los miércoles, para días que no piden razón.",
    },
    description: {
      en: "Right-sized hand-tied bouquet in warm yellows and cream, bound with natural cord. This is the 'thinking of you' that doesn't turn into an event — it fits the work desk, the small apartment table, the kitchen ledge, without making a fuss. Order before 2:00 pm and we hand it off at her door this same afternoon on Long Island.",
      es: "Ramo de mano de tamaño justo en amarillos cálidos y crema, atado con cordón natural. Es el «pensé en ti» que no se vuelve evento — cabe en el escritorio del trabajo, en la mesa pequeña del apartamento, en la repisa de la cocina sin pedir permiso. Ordénalo antes de las 2:00 pm y lo entregamos esa misma tarde en su puerta, en Long Island.",
    },
    images: [
      {
        src: "/products/velvet-sun.jpg",
        alt: { en: "Small bouquet of yellow and cream flowers tied with natural cord", es: "Ramo pequeño de flores amarillas y crema atado con cordón natural" },
        aspect: "4/5",
      },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Clásico" }, priceCents: 7500, subtitle: { en: "Lower stem count, same care", es: "Menos tallos, mismo cuidado" } },
      { id: "lush", label: { en: "Lush", es: "Generoso" }, priceCents: 10000 },
      { id: "opulent", label: { en: "Opulent", es: "Opulento" }, priceCents: 12000, subtitle: { en: "+35% more stems, larger vase", es: "+35% más tallos, jarrón más grande" } },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "anniversary", "congrats", "just-because", "graduation", "thank-you", "thinking-of-you"],
    colorFamily: ["mixed", "pastel"],
    active: true,
    seo: {
      title: { en: "Velvet Sun — Small Hand-Tied Bouquet | Diva Flowers", es: "Sol de Terciopelo — Ramo Pequeño | Diva Flowers" },
      description: {
        en: "Small bouquet in warm yellows, hand-tied. No occasion needed. Long Island, same-day.",
        es: "Ramo pequeño en amarillos cálidos, atado a mano. Sin ocasión. Long Island, mismo día.",
      },
    },
  },
  {
    id: "p-bou-m04",
    slug: "katsobad",
    addedAt: "2026-05-01",
    title: { en: "Katsobad", es: "Katsobad" },
    category: "bouquets",
    blurb: {
      en: "A hand-tied mixed bouquet in warm tones — the one that arrives with you and stays through the weekend.",
      es: "Ramo mixto de mano en tonos cálidos — el que llega contigo y se queda hasta el fin de semana.",
    },
    description: {
      en: "Mixed hand-tied bouquet of garden roses, alstroemeria, and seasonal greenery, bound with natural cord. This is the host gift that doesn't compete with the dinner or the conversation — it walks in with the guest, lands on the coffee table, and still looks good when the leftovers come out on Sunday. Order before 2:00 pm and walk in with it tonight anywhere on Long Island.",
      es: "Ramo mixto en mano con rosas de jardín, alstroemerias y follaje de temporada, atado con cordón natural. Es el regalo de visita que no compite con la cena ni con la conversación — entra con la persona, se queda en la mesa de centro y sigue viéndose bien cuando salen las sobras el domingo. Ordénalo antes de las 2:00 pm y entra con él esta noche, en cualquier parte de Long Island.",
    },
    images: [
      {
        src: "/products/katsobad.jpg",
        alt: { en: "Hand-tied mixed bouquet with roses and green foliage tied with cord", es: "Ramo mixto en mano con rosas y follaje verde atado con cordón" },
        aspect: "4/5",
      },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Clásico" }, priceCents: 14300, subtitle: { en: "Lower stem count, same care", es: "Menos tallos, mismo cuidado" } },
      { id: "lush", label: { en: "Lush", es: "Generoso" }, priceCents: 19000 },
      { id: "opulent", label: { en: "Opulent", es: "Opulento" }, priceCents: 25700, subtitle: { en: "+35% more stems, larger vase", es: "+35% más tallos, jarrón más grande" } },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "anniversary", "congrats", "just-because", "graduation", "thank-you", "thinking-of-you"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Katsobad — Hand-Tied Mixed Bouquet | Diva Flowers", es: "Katsobad — Ramo Mixto Atado | Diva Flowers" },
      description: {
        en: "Mixed hand-tied bouquet with roses and alstroemeria. Visit gift. Long Island, same-day.",
        es: "Ramo mixto con rosas y alstroemerias atado a mano. Regalo de visita. Long Island, mismo día.",
      },
    },
  },

  // ─── New catalog imports — Batch 1 (29) ─────────────────
  {
    id: "p-arr-b1-01",
    slug: "abundant-table",
    addedAt: "2026-05-01",
    title: { en: "Abundant Table", es: "Mesa Abundante" },
    category: "arrangements",
    blurb: {
      en: "A low centerpiece for the host who feeds everyone twice.",
      es: "Centro de mesa bajo para quien sirve dos platos a todos.",
    },
    description: {
      en: "For the host who treats every Sunday like a holiday — garden roses, ranunculus, and trailing greens kept low so conversation crosses the table. Drop it on her counter the morning of, and watch the dinner change shape. Order before 2pm for same-day delivery across Long Island.",
      es: "Para quien convierte cada domingo en fiesta — rosas de jardín, ranúnculos y verdes que caen, todo bajo para que la conversación cruce la mesa. Llévalo a su cocina la mañana del evento y mira cómo cambia la cena. Pídelo antes de las 2pm para entrega el mismo día en Long Island.",
    },
    images: [
      { src: "/products/abundant-table.jpg", alt: { en: "Abundant Table low centerpiece arrangement", es: "Centro de mesa Mesa Abundante" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Clásico" }, priceCents: 12000, subtitle: { en: "Lower stem count, same care", es: "Menos tallos, mismo cuidado" } },
      { id: "lush", label: { en: "Lush", es: "Generoso" }, priceCents: 15000 },
      { id: "opulent", label: { en: "Opulent", es: "Opulento" }, priceCents: 19600, subtitle: { en: "+35% more stems, larger vase", es: "+35% más tallos, jarrón más grande" } },
    ],
    addOns: [
      { id: "candles", label: { en: "Add taper candle pair", es: "Añadir par de velas" }, priceCents: 2500 },
    ],
    tags: ["same-day", "staff-pick", "seasonal"],
    occasions: ["thank-you"],
    colorFamily: ["mixed"],
    active: true,
    seasonMonths: [9, 10, 11],
    seo: {
      title: { en: "Abundant Table — Diva Flowers", es: "Mesa Abundante — Diva Flowers" },
      description: {
        en: "Low garden-style centerpiece for hosts. Same-day delivery on Long Island.",
        es: "Centro de mesa bajo estilo jardín. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b1-01",
    slug: "all-my-love",
    addedAt: "2026-05-01",
    title: { en: "All My Love", es: "Todo Mi Amor" },
    category: "bouquets",
    blurb: {
      en: "Red garden roses for the anniversary they'll keep talking about.",
      es: "Rosas rojas de jardín para el aniversario del que seguirán hablando.",
    },
    description: {
      en: "For the partner who counts the years and the small Tuesday moments equally — twenty-four red garden roses, hand-tied with eucalyptus and a ribbon they'll save. Order before 2pm and we'll have it on Long Island doorsteps the same afternoon. The kind of bouquet that turns a regular dinner into the story you tell next year.",
      es: "Para quien cuenta los años y también los martes cualquiera — veinticuatro rosas rojas de jardín, atadas a mano con eucalipto y un lazo que guardarán. Pídelo antes de las 2pm y llegará a Long Island esta misma tarde. El ramo que convierte una cena cualquiera en la historia que contarán el año entrante.",
    },
    images: [
      { src: "/products/all-my-love.jpg", alt: { en: "All My Love red rose bouquet", es: "Ramo Todo Mi Amor de rosas rojas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Clásico" }, priceCents: 12000, subtitle: { en: "Lower stem count, same care", es: "Menos tallos, mismo cuidado" } },
      { id: "lush", label: { en: "Lush", es: "Generoso" }, priceCents: 15000 },
      { id: "opulent", label: { en: "Opulent", es: "Opulento" }, priceCents: 19600, subtitle: { en: "+35% more stems, larger vase", es: "+35% más tallos, jarrón más grande" } },
    ],
    addOns: [
      { id: "champagne", label: { en: "Add Veuve Clicquot", es: "Añadir Veuve Clicquot" }, priceCents: 8900 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["birthday", "anniversary", "romance", "congrats", "just-because", "mothers-day", "thinking-of-you"],
    colorFamily: ["red"],
    active: true,
    seo: {
      title: { en: "All My Love — Diva Flowers", es: "Todo Mi Amor — Diva Flowers" },
      description: {
        en: "Red garden rose anniversary bouquet. Same-day delivery on Long Island.",
        es: "Ramo aniversario de rosas rojas de jardín. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b1-02",
    slug: "aloha-aura",
    addedAt: "2026-05-01",
    title: { en: "Aloha Aura", es: "Aura Aloha" },
    category: "arrangements",
    blurb: {
      en: "Tropical brights that turn a Tuesday into a postcard.",
      es: "Tropicales encendidos que convierten un martes en postal.",
    },
    description: {
      en: "For the friend whose group chat is mostly screenshots of beaches — birds of paradise, anthurium, and monstera packed loud and warm. Send it on the gray Monday she didn't know she needed. Order before 2pm and we'll have it on her Long Island doorstep before dinner.",
      es: "Para la amiga cuyo chat son puras fotos de playas — aves del paraíso, anturios y monstera, todo intenso y cálido. Mándaselo el lunes gris que no sabía que necesitaba. Pídelo antes de las 2pm y estará en su puerta de Long Island antes de la cena.",
    },
    images: [
      { src: "/products/aloha-aura.jpg", alt: { en: "Aloha Aura tropical arrangement", es: "Arreglo tropical Aura Aloha" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 11000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 15000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 20000 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "congrats", "just-because", "mothers-day", "thinking-of-you"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Aloha Aura — Diva Flowers", es: "Aura Aloha — Diva Flowers" },
      description: {
        en: "Tropical birthday arrangement with birds of paradise. Same-day on Long Island.",
        es: "Arreglo tropical de cumpleaños con aves del paraíso. Mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b1-03",
    slug: "amethyst-snowdrop",
    addedAt: "2026-05-01",
    title: { en: "Amethyst Snowdrop", es: "Amatista Nevada" },
    category: "arrangements",
    blurb: {
      en: "Lavender and white blooms with a quiet, jeweled hush.",
      es: "Lavandas y blancos con un silencio enjoyado.",
    },
    description: {
      en: "For the friend who wears layered linen and means it — purple lisianthus, white anemones, and silver dusty miller, set in a soft cluster. Send it for the promotion she's downplaying. Order before 2pm for same-day delivery across Long Island, and let the flowers do the cheering she won't.",
      es: "Para la amiga del lino en capas que sí lo lleva bien — lisianthus morado, anémonas blancas y dusty miller plateado, en un grupo suave. Mándaselo por el ascenso que está restando importancia. Pídelo antes de las 2pm para entrega el mismo día en Long Island, y deja que las flores celebren lo que ella no.",
    },
    images: [
      { src: "/products/amethyst-snowdrop.jpg", alt: { en: "Amethyst Snowdrop lavender and white arrangement", es: "Arreglo Amatista Nevada lavanda y blanco" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 10000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 15000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 18000 },
    ],
    tags: ["same-day"],
    occasions: ["congrats", "mothers-day", "get-well", "thinking-of-you", "sympathy"],
    colorFamily: ["pastel", "white"],
    active: true,
    seo: {
      title: { en: "Amethyst Snowdrop — Diva Flowers", es: "Amatista Nevada — Diva Flowers" },
      description: {
        en: "Lavender and white arrangement for quiet milestones. Same-day on Long Island.",
        es: "Arreglo lavanda y blanco para hitos discretos. Mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-sym-b1-01",
    slug: "angels-touch",
    addedAt: "2026-05-01",
    title: { en: "Angel's Touch", es: "Caricia de Ángel" },
    category: "arrangements",
    blurb: {
      en: "All-white blooms — quiet, abundant, and timeless.",
      es: "Flores blancas — discretas, abundantes y atemporales.",
    },
    description: {
      en: "White roses, lilies, and hydrangea, kept calm and full. The arrangement that reads as elegance without trying — for Mother's Day, for an anniversary, for the gentle thank-you that words don't quite reach. Hand-delivered across Long Island the same day. Order before 2pm and we'll have it at her door before evening.",
      es: "Rosas blancas, lirios y hortensia, en calma y llenas. El arreglo que se lee como elegancia sin intentarlo — para el Día de la Madre, para un aniversario, para el gracias al que las palabras no terminan de llegar. Entregamos en Long Island el mismo día. Pide antes de las 2pm y estará en su puerta antes de la noche.",
    },
    images: [
      { src: "/products/angels-touch.jpg", alt: { en: "Angel's Touch all-white floral arrangement", es: "Arreglo floral en blancos Caricia de Ángel" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 9500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 12500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 15500 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "congrats", "just-because", "mothers-day", "get-well", "thank-you", "thinking-of-you"],
    colorFamily: ["white"],
    active: true,
    seo: {
      title: { en: "Angel's Touch — All-White Arrangement | Diva Flowers", es: "Caricia de Ángel — Arreglo en Blanco | Diva Flowers" },
      description: {
        en: "All-white arrangement of roses, lilies, and hydrangea. Same-day delivery on Long Island.",
        es: "Arreglo en blancos: rosas, lirios y hortensia. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b1-04",
    slug: "autumn-orchard",
    addedAt: "2026-05-01",
    title: { en: "Autumn Orchard", es: "Huerto de Otoño" },
    category: "arrangements",
    blurb: {
      en: "Russet roses and copper leaves, cut from late October light.",
      es: "Rosas color óxido y hojas de cobre, cortadas de la luz de octubre.",
    },
    description: {
      en: "For the cousin who hosts the Friendsgiving every year and pretends it's no big deal — terracotta roses, dahlias, and oak in a low ceramic. Set it on her table the morning of and let her exhale. Order before 2pm for same-day delivery across Long Island.",
      es: "Para la prima que arma el Friendsgiving cada año fingiendo que no es nada — rosas terracota, dalias y roble en cerámica baja. Déjalo en su mesa la mañana del evento y deja que respire. Pídelo antes de las 2pm para entrega el mismo día en Long Island.",
    },
    images: [
      { src: "/products/autumn-orchard.jpg", alt: { en: "Autumn Orchard fall-toned arrangement", es: "Arreglo otoñal Huerto de Otoño" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 10000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 15000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 20000 },
    ],
    tags: ["same-day", "seasonal"],
    occasions: ["thank-you"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Autumn Orchard — Diva Flowers", es: "Huerto de Otoño — Diva Flowers" },
      description: {
        en: "Fall-toned centerpiece with terracotta roses. Same-day on Long Island.",
        es: "Centro de mesa otoñal con rosas terracota. Mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b1-05",
    slug: "autumns-cornucopia",
    addedAt: "2026-05-01",
    title: { en: "Autumn's Cornucopia", es: "Cornucopia de Otoño" },
    category: "arrangements",
    blurb: {
      en: "A spilled-over harvest piece for the head of the table.",
      es: "Una cosecha que se desborda, para la cabecera de la mesa.",
    },
    description: {
      en: "For the grandmother who plates the turkey and somehow remembers everyone's allergies — a horn-of-plenty packed with bronze mums, mini pumpkins, and wheat. Send it the day before the holiday so she sees it before the rush. Order before 2pm for same-day delivery on Long Island.",
      es: "Para la abuela que sirve el pavo y se acuerda de las alergias de todos — cornucopia con crisantemos bronce, calabacitas y trigo. Mándalo la víspera para que lo vea antes del ajetreo. Pídelo antes de las 2pm para entrega el mismo día en Long Island.",
    },
    images: [
      { src: "/products/autumns-cornucopia.jpg", alt: { en: "Autumn's Cornucopia harvest arrangement", es: "Arreglo de cosecha Cornucopia de Otoño" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 10000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 13500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 20000 },
    ],
    tags: ["seasonal"],
    occasions: ["thank-you"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Autumn's Cornucopia — Diva Flowers", es: "Cornucopia de Otoño — Diva Flowers" },
      description: {
        en: "Harvest cornucopia centerpiece for fall holidays. Same-day on Long Island.",
        es: "Cornucopia de cosecha para fiestas de otoño. Mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-gif-b1-01",
    slug: "berry-bliss-basket",
    addedAt: "2026-05-01",
    title: { en: "Berry Bliss Basket", es: "Canasta Frutos Rojos" },
    category: "gifts",
    blurb: {
      en: "Raspberry and plum blooms tucked into a market basket.",
      es: "Frambuesas y ciruelas en flor dentro de una canasta de mercado.",
    },
    description: {
      en: "For the friend recovering at home who keeps insisting she's fine — burgundy dahlias, raspberry roses, and blackberry vine in a woven basket she'll reuse. Send it instead of a text. Order before 2pm and it's at her Long Island door this afternoon — the gift from someone who actually shows up.",
      es: "Para la amiga en reposo que jura estar bien — dalias borgoña, rosas frambuesa y rama de mora en canasta tejida que reutilizará. Mándaselo en vez de un texto. Pídelo antes de las 2pm y estará en su puerta de Long Island esta tarde — el detalle de quien sí aparece.",
    },
    images: [
      { src: "/products/berry-bliss-basket.jpg", alt: { en: "Berry Bliss Basket with burgundy blooms", es: "Canasta Frutos Rojos con flores borgoña" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 7500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 9500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 13500 },
    ],
    addOns: [
      { id: "chocolates", label: { en: "Add dark chocolate truffles", es: "Añadir trufas de chocolate" }, priceCents: 2500 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "anniversary", "romance", "congrats", "just-because", "mothers-day", "get-well", "thinking-of-you"],
    colorFamily: ["red", "mixed"],
    active: true,
    seo: {
      title: { en: "Berry Bliss Basket — Diva Flowers", es: "Canasta Frutos Rojos — Diva Flowers" },
      description: {
        en: "Burgundy and raspberry basket gift. Same-day delivery on Long Island.",
        es: "Canasta en borgoña y frambuesa. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b1-02",
    slug: "blush-enchantment",
    addedAt: "2026-05-01",
    title: { en: "Blush Enchantment", es: "Encanto Rubor" },
    category: "bouquets",
    blurb: {
      en: "Blush roses and ranunculus for the slow yes.",
      es: "Rosas rubor y ranúnculos para el sí que toma su tiempo.",
    },
    description: {
      en: "For the date that's becoming something — soft pink garden roses, ranunculus, and astilbe wrapped in kraft and tied loose. Send it the morning of dinner so she's already smiling when you knock. Order before 2pm and we'll have it at her Long Island door before you finish parking.",
      es: "Para la cita que se está convirtiendo en algo — rosas de jardín rosa pálido, ranúnculos y astilbe en papel kraft, atados sin apretar. Mándalo la mañana de la cena para que ya esté sonriendo cuando llegues. Pídelo antes de las 2pm y estará en su puerta de Long Island antes de que termines de estacionarte.",
    },
    images: [
      { src: "/products/blush-enchantment.jpg", alt: { en: "Blush Enchantment pink rose bouquet", es: "Ramo Encanto Rubor de rosas rosadas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Clásico" }, priceCents: 15000, subtitle: { en: "Lower stem count, same care", es: "Menos tallos, mismo cuidado" } },
      { id: "lush", label: { en: "Lush", es: "Generoso" }, priceCents: 20000 },
      { id: "opulent", label: { en: "Opulent", es: "Opulento" }, priceCents: 22500, subtitle: { en: "+35% more stems, larger vase", es: "+35% más tallos, jarrón más grande" } },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["birthday", "romance", "mothers-day", "get-well"],
    colorFamily: ["pink", "pastel"],
    active: true,
    seo: {
      title: { en: "Blush Enchantment — Diva Flowers", es: "Encanto Rubor — Diva Flowers" },
      description: {
        en: "Blush pink garden rose bouquet. Same-day delivery on Long Island.",
        es: "Ramo rosa pálido de rosas de jardín. Mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b1-06",
    slug: "botanic-fireworks",
    addedAt: "2026-05-01",
    title: { en: "Botanic Fireworks", es: "Fuegos Botánicos" },
    category: "arrangements",
    blurb: {
      en: "Spider mums and alliums bursting like a Fourth of July sky.",
      es: "Crisantemos araña y allium estallando como un cielo de feria.",
    },
    description: {
      en: "For the friend whose energy doesn't match the weather — purple alliums, lime spider mums, and craspedia firing in every direction. Send it on the day she lands the new role. Order before 2pm for same-day delivery on Long Island and let the bouquet match her decibel level.",
      es: "Para la amiga cuya energía no le pide permiso al clima — alliums morados, crisantemos araña verdes y craspedia disparando en todas direcciones. Mándalo el día que firme el nuevo puesto. Pídelo antes de las 2pm para entrega el mismo día en Long Island y que el ramo le iguale los decibeles.",
    },
    images: [
      { src: "/products/botanic-fireworks.jpg", alt: { en: "Botanic Fireworks burst arrangement", es: "Arreglo Fuegos Botánicos" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 10000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 15000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 20000 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "congrats", "just-because", "mothers-day", "get-well"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Botanic Fireworks — Diva Flowers", es: "Fuegos Botánicos — Diva Flowers" },
      description: {
        en: "Loud, celebratory arrangement for promotions and wins. Same-day on Long Island.",
        es: "Arreglo eufórico para ascensos y triunfos. Mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-gif-b1-02",
    slug: "botanical-basket",
    addedAt: "2026-05-01",
    title: { en: "Botanical Basket", es: "Canasta Botánica" },
    category: "gifts",
    blurb: {
      en: "A garden gathered into a basket, foraged-feeling and full.",
      es: "Un jardín recogido en canasta, con aire de paseo entre setos.",
    },
    description: {
      en: "For the neighbor who borrows pruning shears and returns them sharper — wildflowers, herbs, and trailing ivy in a market basket she'll plant up later. Send it on a regular Wednesday. Order before 2pm and we'll have it on her Long Island porch the same afternoon — the small gesture that lands big.",
      es: "Para la vecina que pide tijeras prestadas y las devuelve afiladas — flores de campo, hierbas y hiedra en canasta de mercado que después usará para sembrar. Mándalo un miércoles cualquiera. Pídelo antes de las 2pm y estará en su porche de Long Island esta tarde — el detalle pequeño que cae fuerte.",
    },
    images: [
      { src: "/products/botanical-basket.jpg", alt: { en: "Botanical Basket of wildflowers and herbs", es: "Canasta Botánica de flores silvestres y hierbas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 7500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 10000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 13500 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "anniversary", "romance", "congrats", "just-because", "mothers-day", "get-well"],
    colorFamily: ["mixed", "green"],
    active: true,
    seo: {
      title: { en: "Botanical Basket — Diva Flowers", es: "Canasta Botánica — Diva Flowers" },
      description: {
        en: "Foraged-style wildflower basket gift. Same-day delivery on Long Island.",
        es: "Canasta de flores silvestres estilo paseo. Mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b1-03",
    slug: "butterfly-kiss",
    addedAt: "2026-05-01",
    title: { en: "Butterfly Kiss", es: "Beso de Mariposa" },
    category: "bouquets",
    blurb: {
      en: "Sweet pea, ranunculus, and a flutter of soft yellows.",
      es: "Guisante de olor, ranúnculos y un aleteo de amarillos suaves.",
    },
    description: {
      en: "For the goddaughter turning seven and the mother turning fifty — butter-yellow ranunculus, sweet pea, and white astilbe, light enough to carry one-handed. Send it for the small Saturday that deserves more than a card. Order before 2pm for same-day delivery across Long Island.",
      es: "Para la ahijada que cumple siete y la madre que cumple cincuenta — ranúnculos amarillo mantequilla, guisante de olor y astilbe blanco, ligero para cargarlo con una mano. Mándalo por el sábado chico que merece más que una tarjeta. Pídelo antes de las 2pm para entrega el mismo día en Long Island.",
    },
    images: [
      { src: "/products/butterfly-kiss.jpg", alt: { en: "Butterfly Kiss soft yellow bouquet", es: "Ramo Beso de Mariposa amarillo suave" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 10000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 12500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 17500 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "romance", "mothers-day", "get-well"],
    colorFamily: ["pastel"],
    active: true,
    seo: {
      title: { en: "Butterfly Kiss — Diva Flowers", es: "Beso de Mariposa — Diva Flowers" },
      description: {
        en: "Soft-yellow birthday bouquet with sweet pea. Same-day on Long Island.",
        es: "Ramo de cumpleaños amarillo suave con guisante. Mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-pla-b1-01",
    slug: "cattleya-orchid",
    addedAt: "2026-05-01",
    title: { en: "Cattleya Orchid", es: "Orquídea Cattleya" },
    category: "plants",
    blurb: {
      en: "A lavender cattleya that blooms again if you let it.",
      es: "Una cattleya lavanda que vuelve a florecer si la dejas.",
    },
    description: {
      en: "For the friend who keeps every plant alive on benign neglect — a single ruffled cattleya in a stoneware pot, packed with care notes she won't need. Send it for the housewarming or the long apology. Order before 2pm for same-day delivery on Long Island; it'll be on her counter by evening.",
      es: "Para la amiga que mantiene plantas vivas con cariñoso descuido — una cattleya ondulada en maceta de gres, con notas de cuidado que no le harán falta. Mándalo por la inauguración o por la disculpa larga. Pídelo antes de las 2pm para entrega el mismo día en Long Island; estará en su barra antes del anochecer.",
    },
    images: [
      { src: "/products/cattleya-orchid.jpg", alt: { en: "Lavender Cattleya orchid in stoneware pot", es: "Orquídea Cattleya lavanda en maceta de gres" }, aspect: "4/5" },
    ],
    variants: [
      { id: "petite", label: { en: "Petite (single stem)", es: "Petite (un tallo)" }, priceCents: 11000 },
      { id: "standard", label: { en: "Standard (double stem)", es: "Estándar (dos tallos)" }, priceCents: 15000 },
      { id: "grand", label: { en: "Grand (triple stem)", es: "Grande (tres tallos)" }, priceCents: 17500 },
    ],
    tags: ["staff-pick"],
    occasions: ["birthday", "anniversary", "romance", "congrats", "mothers-day"],
    colorFamily: ["pastel"],
    // Retired 2026-08-18: the copy claims a Cattleya orchid but the photo is a
    // tropical arrangement and the prices were never real. Superseded by
    // `phalaenopsis-orchid`. Kept inactive rather than deleted so historical
    // orders that reference this id still resolve.
    active: false,
    seo: {
      title: { en: "Cattleya Orchid — Diva Flowers", es: "Orquídea Cattleya — Diva Flowers" },
      description: {
        en: "Lavender Cattleya orchid in stoneware. Same-day delivery on Long Island.",
        es: "Cattleya lavanda en maceta de gres. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b1-04",
    slug: "celeste-bloom",
    addedAt: "2026-05-01",
    title: { en: "Celeste Bloom", es: "Celeste en Flor" },
    category: "bouquets",
    blurb: {
      en: "Sky-blue delphinium and white roses, light as a clear morning.",
      es: "Delphinium azul cielo y rosas blancas, livianos como mañana clara.",
    },
    description: {
      en: "For the friend who notices the weather before her phone — pale blue delphinium, white roses, and silver brunia gathered loose. Send it on her first day at the new firm. Order before 2pm for same-day delivery on Long Island and let her walk in already steadied.",
      es: "Para la amiga que mira el cielo antes que el teléfono — delphinium azul pálido, rosas blancas y brunia plateada, atados sin apretar. Mándalo el primer día en la firma nueva. Pídelo antes de las 2pm para entrega el mismo día en Long Island y que entre ya con piso firme.",
    },
    images: [
      { src: "/products/celeste-bloom.jpg", alt: { en: "Celeste Bloom blue and white bouquet", es: "Ramo Celeste en Flor azul y blanco" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 8500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 12500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 17500 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "romance", "mothers-day", "get-well"],
    colorFamily: ["white", "mixed"],
    active: true,
    seo: {
      title: { en: "Celeste Bloom — Diva Flowers", es: "Celeste en Flor — Diva Flowers" },
      description: {
        en: "Sky-blue and white delphinium bouquet. Same-day on Long Island.",
        es: "Ramo azul cielo y blanco con delphinium. Mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-sym-b1-02",
    slug: "celestial-peace",
    addedAt: "2026-05-01",
    title: { en: "Celestial Peace", es: "Paz Celestial" },
    category: "sympathy",
    blurb: {
      en: "White lilies and stock for the silence that follows.",
      es: "Lirios blancos y alhelí para el silencio que sigue.",
    },
    description: {
      en: "For the colleague burying a parent this week — white casa blanca lilies, stock, and dendrobium in a tall, dignified arrangement. Send it to the funeral home in his name; we'll deliver across Long Island the same day if you order before 2pm. The kind of presence that doesn't ask anything of him.",
      es: "Para el colega que esta semana entierra a un padre — lirios casa blanca, alhelí y dendrobium en arreglo alto y digno. Mándalo a la funeraria a su nombre; entregamos en Long Island el mismo día si pides antes de las 2pm. Una presencia que no le pide nada a cambio.",
    },
    images: [
      { src: "/products/celestial-peace.jpg", alt: { en: "Celestial Peace white lily sympathy arrangement", es: "Arreglo de condolencia Paz Celestial con lirios blancos" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 18000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 22000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 28000 },
    ],
    tags: ["same-day"],
    occasions: ["sympathy"],
    colorFamily: ["white"],
    active: true,
    seo: {
      title: { en: "Celestial Peace — Diva Flowers", es: "Paz Celestial — Diva Flowers" },
      description: {
        en: "Tall white lily sympathy arrangement. Same-day delivery on Long Island.",
        es: "Arreglo alto de condolencia con lirios blancos. Mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b1-05",
    slug: "cloud-nine",
    addedAt: "2026-05-01",
    title: { en: "Cloud Nine", es: "Nube Nueve" },
    category: "bouquets",
    blurb: {
      en: "Pillowy white hydrangea and roses for the news that lifts.",
      es: "Hortensias y rosas blancas, mullidas para la noticia que eleva.",
    },
    description: {
      en: "For the friend whose voicemail just said \"call me back\" in the good way — white hydrangea, garden roses, and lisianthus, soft and full enough to hide behind. Send it before she has to repeat the news. Order before 2pm for same-day delivery on Long Island.",
      es: "Para la amiga cuyo mensaje dijo \"llámame\" del bueno — hortensias blancas, rosas de jardín y lisianthus, suaves y llenos como para esconderse atrás. Mándalo antes de que tenga que repetir la noticia. Pídelo antes de las 2pm para entrega el mismo día en Long Island.",
    },
    images: [
      { src: "/products/cloud-nine.jpg", alt: { en: "Cloud Nine white hydrangea bouquet", es: "Ramo Nube Nueve de hortensia blanca" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 9500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 13500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 18500 },
    ],
    addOns: [
      { id: "champagne", label: { en: "Add Veuve Clicquot", es: "Añadir Veuve Clicquot" }, priceCents: 8900 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["thank-you"],
    colorFamily: ["white"],
    active: true,
    seo: {
      title: { en: "Cloud Nine — Diva Flowers", es: "Nube Nueve — Diva Flowers" },
      description: {
        en: "White hydrangea and rose bouquet for big news. Same-day on Long Island.",
        es: "Ramo de hortensia y rosa blanca para la buena noticia. Mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b1-07",
    slug: "cottage-garden-charm",
    addedAt: "2026-05-01",
    title: { en: "Cottage Garden Charm", es: "Encanto de Jardín de Cabaña" },
    category: "bouquets",
    blurb: {
      en: "Snapdragons, foxglove, and roses like an English back gate.",
      es: "Boca de dragón, dedalera y rosas como portón inglés.",
    },
    description: {
      en: "For the friend who reads gardening books in winter — pink snapdragons, foxglove spires, and English roses tumbled in a footed bowl. Send it the week she finally lists the house. Order before 2pm and it's at her Long Island door this afternoon, looking like she grew it herself.",
      es: "Para la amiga que lee libros de jardinería en invierno — boca de dragón rosas, dedaleras y rosas inglesas, derramadas en un cuenco con pie. Mándalo la semana que por fin pone la casa en venta. Pídelo antes de las 2pm y estará en su puerta de Long Island esta tarde, como si lo hubiera cultivado ella.",
    },
    images: [
      { src: "/products/cottage-garden-charm.jpg", alt: { en: "Cottage Garden Charm English-style arrangement", es: "Arreglo estilo inglés Encanto de Jardín" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Clásico" }, priceCents: 9400, subtitle: { en: "Lower stem count, same care", es: "Menos tallos, mismo cuidado" } },
      { id: "lush", label: { en: "Lush", es: "Generoso" }, priceCents: 12500 },
      { id: "opulent", label: { en: "Opulent", es: "Opulento" }, priceCents: 16900, subtitle: { en: "+35% more stems, larger vase", es: "+35% más tallos, jarrón más grande" } },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["birthday", "anniversary", "congrats", "just-because", "mothers-day", "graduation"],
    colorFamily: ["pink", "mixed"],
    active: true,
    seo: {
      title: { en: "Cottage Garden Charm — Diva Flowers", es: "Encanto de Jardín de Cabaña — Diva Flowers" },
      description: {
        en: "English-cottage style arrangement with foxglove. Same-day on Long Island.",
        es: "Arreglo estilo cottage inglés con dedalera. Mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b1-06",
    slug: "darling-lucy",
    addedAt: "2026-05-01",
    title: { en: "Darling Lucy", es: "Querida Lucy" },
    category: "bouquets",
    blurb: {
      en: "Pink peonies and ranunculus for the one named after her grandmother.",
      es: "Peonías rosadas y ranúnculos para la que lleva el nombre de su abuela.",
    },
    description: {
      en: "For the friend everyone calls by the same childhood nickname — pink peonies, coral ranunculus, and silver dollar eucalyptus, hand-tied like she's worth fussing over. Send it the day before her birthday so the morning starts already lit. Order before 2pm for same-day delivery across Long Island.",
      es: "Para la amiga a la que todos siguen llamando por su apodo de niña — peonías rosadas, ranúnculos coral y eucalipto plateado, atados a mano como quien la cuida. Mándalo la víspera del cumpleaños para que la mañana arranque encendida. Pídelo antes de las 2pm para entrega el mismo día en Long Island.",
    },
    images: [
      { src: "/products/darling-lucy.jpg", alt: { en: "Darling Lucy pink peony bouquet", es: "Ramo Querida Lucy de peonías rosadas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 10000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 15000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 20000 },
    ],
    tags: ["same-day"],
    occasions: ["romance", "mothers-day", "thank-you"],
    colorFamily: ["pink"],
    active: true,
    seo: {
      title: { en: "Darling Lucy — Diva Flowers", es: "Querida Lucy — Diva Flowers" },
      description: {
        en: "Pink peony and ranunculus bouquet. Same-day delivery on Long Island.",
        es: "Ramo de peonías rosadas y ranúnculos. Mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-gif-b1-03",
    slug: "daydream-parcel",
    addedAt: "2026-05-01",
    title: { en: "Daydream Parcel", es: "Paquete de Ensueño" },
    category: "gifts",
    blurb: {
      en: "A wrapped bundle of pastels for the long lunch.",
      es: "Un paquete envuelto en pasteles para la comida larga.",
    },
    description: {
      en: "For the friend who books the Tuesday lunch and orders dessert first — a kraft-wrapped bundle of pale pink, peach, and butter blooms with a hand-tied ribbon. Send it ahead so it's waiting at the table. Order before 2pm and we'll have it on Long Island doorsteps the same afternoon.",
      es: "Para la amiga que reserva la comida del martes y pide el postre primero — un paquete en kraft con flores rosa pálido, durazno y mantequilla, atado a mano. Mándalo antes para que esté esperándola en la mesa. Pídelo antes de las 2pm y llegará a Long Island esta misma tarde.",
    },
    images: [
      { src: "/products/daydream-parcel.jpg", alt: { en: "Daydream Parcel pastel wrapped bouquet", es: "Paquete de Ensueño en pasteles" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 6500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 9500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 13500 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "congrats", "get-well", "new-baby"],
    colorFamily: ["pastel"],
    active: true,
    seo: {
      title: { en: "Daydream Parcel — Diva Flowers", es: "Paquete de Ensueño — Diva Flowers" },
      description: {
        en: "Kraft-wrapped pastel bouquet gift. Same-day delivery on Long Island.",
        es: "Ramo pastel envuelto en kraft. Mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b1-08",
    slug: "designers-choice-maky",
    addedAt: "2026-05-01",
    title: { en: "Designer's Choice — Maky", es: "Elección del Diseñador — Maky" },
    category: "arrangements",
    blurb: {
      en: "Trust Maky with the season's best stems and a free hand.",
      es: "Confía en Maky con lo mejor del mercado y mano libre.",
    },
    description: {
      en: "For the buyer who already knows our work and wants the room to surprise them — Maky pulls the morning's freshest stems and builds something we'll photograph before it leaves. Tell us a color, an occasion, or just \"go\". Order before 2pm for same-day delivery on Long Island; the gift from someone who trusts the florist.",
      es: "Para quien ya conoce nuestro trabajo y quiere espacio para sorprenderse — Maky escoge los tallos frescos de la mañana y arma algo que fotografiamos antes de que salga. Cuéntanos un color, una ocasión, o un \"tú decides\". Pídelo antes de las 2pm para entrega el mismo día en Long Island; el regalo de quien confía en el florista.",
    },
    images: [
      { src: "/products/designers-choice-maky.jpg", alt: { en: "Designer's Choice arrangement by Maky", es: "Arreglo Elección del Diseñador por Maky" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 5000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 10000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 20000 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["birthday", "anniversary", "romance", "congrats", "just-because", "mothers-day", "get-well", "graduation", "new-baby", "thank-you", "thinking-of-you", "sympathy"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Designer's Choice — Maky — Diva Flowers", es: "Elección del Diseñador — Maky — Diva Flowers" },
      description: {
        en: "Florist-designed arrangement using the day's best stems. Same-day on Long Island.",
        es: "Arreglo del diseñador con lo más fresco del día. Mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b1-07",
    slug: "dew-kissed",
    addedAt: "2026-05-01",
    title: { en: "Dew Kissed", es: "Rocío Fresco" },
    category: "bouquets",
    blurb: {
      en: "White and green stems gathered like a back-garden walk.",
      es: "Blancos y verdes recogidos como paseo de huerta.",
    },
    description: {
      en: "For the friend who runs at six and texts you the sunrise — white anemones, green hellebore, and seeded eucalyptus, hand-tied with twine. Send it on the morning of her first half marathon. Order before 2pm and we'll have it on her Long Island porch by the time she's stretching.",
      es: "Para la amiga que corre a las seis y te manda el amanecer — anémonas blancas, hellebore verde y eucalipto en semilla, atados con cordel. Mándalo la mañana de su primera media maratón. Pídelo antes de las 2pm y estará en su porche de Long Island antes de que termine de estirar.",
    },
    images: [
      { src: "/products/dew-kissed.jpg", alt: { en: "Dew Kissed white and green bouquet", es: "Ramo Rocío Fresco blanco y verde" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 7500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 11500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 15500 },
    ],
    tags: ["same-day"],
    occasions: ["mothers-day", "get-well"],
    colorFamily: ["white", "green"],
    active: true,
    seo: {
      title: { en: "Dew Kissed — Diva Flowers", es: "Rocío Fresco — Diva Flowers" },
      description: {
        en: "White and green hand-tied bouquet. Same-day delivery on Long Island.",
        es: "Ramo blanco y verde atado a mano. Mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b1-09",
    slug: "dona-rosita",
    addedAt: "2026-05-01",
    title: { en: "Doña Rosita", es: "Doña Rosita" },
    category: "arrangements",
    blurb: {
      en: "Old-school roses for the matriarch who runs the family.",
      es: "Rosas a la antigua para la matriarca que sostiene a todos.",
    },
    description: {
      en: "For the abuela who still sets the table for ten and calls everyone mijo — coral and cream roses, snapdragons, and stock in a footed compote, full and proud. Send it for her saint's day before anyone else remembers. Order before 2pm for same-day delivery on Long Island.",
      es: "Para la abuela que pone la mesa para diez y a todos llama mijo — rosas coral y crema, boca de dragón y alhelí en compotera con pie, llenos y con porte. Mándalo por el santo antes de que nadie más se acuerde. Pídelo antes de las 2pm para entrega el mismo día en Long Island.",
    },
    images: [
      { src: "/products/dona-rosita.jpg", alt: { en: "Doña Rosita coral and cream rose arrangement", es: "Arreglo Doña Rosita coral y crema" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 8500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 12500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 17500 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["birthday", "congrats", "mothers-day", "new-baby", "thinking-of-you"],
    colorFamily: ["pink", "mixed"],
    active: true,
    seo: {
      title: { en: "Doña Rosita — Diva Flowers", es: "Doña Rosita — Diva Flowers" },
      description: {
        en: "Coral and cream rose arrangement for matriarchs. Same-day on Long Island.",
        es: "Arreglo coral y crema para matriarcas. Mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b1-08",
    slug: "dozen-roses-in-multi-color",
    addedAt: "2026-05-01",
    title: { en: "Dozen Roses — Multi-Color", es: "Docena de Rosas — Multicolor" },
    category: "bouquets",
    blurb: {
      en: "Twelve roses, every color on the cart, hand-tied loud.",
      es: "Doce rosas, todos los colores del carro, atadas con bullicio.",
    },
    description: {
      en: "For the friend who can't pick a favorite anything — twelve roses in red, pink, yellow, peach, and white, hand-tied with eucalyptus. Send it for the birthday she keeps minimizing. Order before 2pm for same-day delivery on Long Island; the bouquet from someone who knows she contains multitudes.",
      es: "Para la amiga que no puede elegir un favorito de nada — doce rosas en rojo, rosado, amarillo, durazno y blanco, atadas a mano con eucalipto. Mándalo por el cumpleaños que sigue minimizando. Pídelo antes de las 2pm para entrega el mismo día en Long Island; el ramo de quien sabe que ella es muchas a la vez.",
    },
    images: [
      { src: "/products/dozen-roses-in-multi-color.jpg", alt: { en: "Dozen multi-color roses bouquet", es: "Docena de rosas multicolor" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard (12 roses)", es: "Estándar (12 rosas)" }, priceCents: 7500 },
      { id: "grand", label: { en: "Grand (24 roses)", es: "Grande (24 rosas)" }, priceCents: 15000 },
      { id: "diva", label: { en: "Diva (36 roses)", es: "Diva (36 rosas)" }, priceCents: 20000 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "anniversary", "romance", "congrats", "mothers-day", "thinking-of-you"],
    colorFamily: ["mixed"],
    active: false,
    seo: {
      title: { en: "Dozen Multi-Color Roses — Diva Flowers", es: "Docena Rosas Multicolor — Diva Flowers" },
      description: {
        en: "Twelve mixed-color roses, hand-tied. Same-day delivery on Long Island.",
        es: "Doce rosas mezcladas atadas a mano. Mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b1-09",
    slug: "dozen-roses-in-pink",
    addedAt: "2026-05-01",
    title: { en: "Dozen Roses — Pink", es: "Docena de Rosas — Rosa" },
    category: "bouquets",
    blurb: {
      en: "Twelve pink roses for the slow, definite I love you.",
      es: "Doce rosas rosadas para el te quiero pausado y firme.",
    },
    description: {
      en: "For the partner who reads the card before opening anything else — twelve pink roses, hand-tied with eucalyptus and a soft satin ribbon. Send it for the anniversary she's already counting down to. Order before 2pm and we'll have it on her Long Island doorstep this afternoon.",
      es: "Para quien lee la tarjeta antes de abrir cualquier otra cosa — doce rosas rosadas, atadas a mano con eucalipto y lazo de satén suave. Mándalo por el aniversario que ya está contando. Pídelo antes de las 2pm y estará en su puerta de Long Island esta tarde.",
    },
    images: [
      { src: "/products/dozen-roses-in-pink.png", alt: { en: "Dozen pink roses bouquet", es: "Docena de rosas rosadas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard (12 roses)", es: "Estándar (12 rosas)" }, priceCents: 7500 },
      { id: "grand", label: { en: "Grand (24 roses)", es: "Grande (24 rosas)" }, priceCents: 15000 },
      { id: "diva", label: { en: "Diva (36 roses)", es: "Diva (36 rosas)" }, priceCents: 20000 },
    ],
    addOns: [
      { id: "chocolates", label: { en: "Add chocolate truffles", es: "Añadir trufas de chocolate" }, priceCents: 2500 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["birthday", "anniversary", "romance", "congrats", "mothers-day", "thinking-of-you"],
    colorFamily: ["pink"],
    active: false,
    seo: {
      title: { en: "Dozen Pink Roses — Diva Flowers", es: "Docena Rosas Rosadas — Diva Flowers" },
      description: {
        en: "Twelve pink roses, hand-tied. Same-day delivery on Long Island.",
        es: "Doce rosas rosadas atadas a mano. Mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b1-10",
    slug: "dozen-roses-in-vase",
    addedAt: "2026-05-01",
    title: { en: "Dozen Roses in Vase", es: "Docena de Rosas en Florero" },
    category: "bouquets",
    blurb: {
      en: "Twelve red roses arranged in glass — no scrambling for a vase.",
      es: "Doce rosas rojas en florero — sin buscar dónde ponerlas.",
    },
    description: {
      en: "For the partner who's still at the office and won't have time to hunt for a vase — twelve red roses arranged in a clear glass cylinder, ready to set on the desk and breathe. Send it before her three o'clock meeting. Order before 2pm for same-day delivery across Long Island; the bouquet from someone who plans the small things.",
      es: "Para la pareja que sigue en la oficina y no va a tener tiempo de buscar florero — doce rosas rojas montadas en cilindro de vidrio, listas para poner en el escritorio y respirar. Mándalo antes de la reunión de las tres. Pídelo antes de las 2pm para entrega el mismo día en Long Island; el detalle de quien piensa lo chico.",
    },
    images: [
      { src: "/products/dozen-roses-in-vase.jpg", alt: { en: "Dozen red roses arranged in glass vase", es: "Docena de rosas rojas en florero de vidrio" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard (12 roses + vase)", es: "Estándar (12 rosas + florero)" }, priceCents: 9500 },
      { id: "grand", label: { en: "Grand (24 roses + vase)", es: "Grande (24 rosas + florero)" }, priceCents: 14500 },
      { id: "diva", label: { en: "Diva (36 roses + vase)", es: "Diva (36 rosas + florero)" }, priceCents: 20500 },
    ],
    addOns: [
      { id: "champagne", label: { en: "Add Veuve Clicquot", es: "Añadir Veuve Clicquot" }, priceCents: 8900 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["birthday", "anniversary", "romance", "congrats", "mothers-day", "thinking-of-you"],
    colorFamily: ["red"],
    active: false,
    seo: {
      title: { en: "Dozen Roses in Vase — Diva Flowers", es: "Docena Rosas en Florero — Diva Flowers" },
      description: {
        en: "Twelve red roses arranged in glass. Same-day delivery on Long Island.",
        es: "Doce rosas rojas en florero de vidrio. Mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b1-11",
    slug: "dozen-roses-in-white",
    addedAt: "2026-05-01",
    title: { en: "Dozen Roses — White", es: "Docena de Rosas — Blanca" },
    category: "bouquets",
    blurb: {
      en: "Twelve white roses for the moment that needs no color.",
      es: "Doce rosas blancas para el momento que no necesita color.",
    },
    description: {
      en: "For the friend who said yes, the colleague who graduated, the mother who stayed up late — twelve white roses, hand-tied with eucalyptus and a long ribbon. Send it for the milestone that doesn't need fanfare, just acknowledgement. Order before 2pm for same-day delivery on Long Island.",
      es: "Para la amiga que dijo que sí, la colega que se graduó, la madre que se desveló — doce rosas blancas, atadas a mano con eucalipto y un lazo largo. Mándalo por el hito que no quiere bombo, solo que lo nombren. Pídelo antes de las 2pm para entrega el mismo día en Long Island.",
    },
    images: [
      { src: "/products/dozen-roses-in-white.png", alt: { en: "Dozen white roses bouquet", es: "Docena de rosas blancas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard (12 roses)", es: "Estándar (12 rosas)" }, priceCents: 7500 },
      { id: "grand", label: { en: "Grand (24 roses)", es: "Grande (24 rosas)" }, priceCents: 15000 },
      { id: "diva", label: { en: "Diva (36 roses)", es: "Diva (36 rosas)" }, priceCents: 20000 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "anniversary", "romance", "congrats", "mothers-day", "thinking-of-you", "sympathy"],
    colorFamily: ["white"],
    active: false,
    seo: {
      title: { en: "Dozen White Roses — Diva Flowers", es: "Docena Rosas Blancas — Diva Flowers" },
      description: {
        en: "Twelve white roses, hand-tied. Same-day delivery on Long Island.",
        es: "Doce rosas blancas atadas a mano. Mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b1-12",
    slug: "dozen-roses-in-yellow",
    addedAt: "2026-05-01",
    title: { en: "Dozen Roses — Yellow", es: "Docena de Rosas — Amarilla" },
    category: "bouquets",
    blurb: {
      en: "Twelve yellow roses for old friendships that hold up.",
      es: "Doce rosas amarillas para amistades viejas que aguantan.",
    },
    description: {
      en: "For the best friend who answered the 11pm phone call last week — twelve yellow roses, hand-tied with eucalyptus, no occasion required. Send it on a Tuesday because Tuesdays don't usually get flowers. Order before 2pm and we'll have it at her Long Island door before dinner.",
      es: "Para la mejor amiga que contestó la llamada de las once la semana pasada — doce rosas amarillas, atadas a mano con eucalipto, sin pretexto. Mándalo un martes porque los martes no suelen tener flores. Pídelo antes de las 2pm y estará en su puerta de Long Island antes de la cena.",
    },
    images: [
      { src: "/products/dozen-roses-in-yellow.png", alt: { en: "Dozen yellow roses bouquet", es: "Docena de rosas amarillas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard (12 roses)", es: "Estándar (12 rosas)" }, priceCents: 7500 },
      { id: "grand", label: { en: "Grand (24 roses)", es: "Grande (24 rosas)" }, priceCents: 15000 },
      { id: "diva", label: { en: "Diva (36 roses)", es: "Diva (36 rosas)" }, priceCents: 20000 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "anniversary", "romance", "congrats", "mothers-day", "thinking-of-you"],
    colorFamily: ["mixed"],
    active: false,
    seo: {
      title: { en: "Dozen Yellow Roses — Diva Flowers", es: "Docena Rosas Amarillas — Diva Flowers" },
      description: {
        en: "Twelve yellow roses for friendship. Same-day delivery on Long Island.",
        es: "Doce rosas amarillas para la amistad. Mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b1-10",
    slug: "dulce-vida",
    addedAt: "2026-05-01",
    title: { en: "Dulce Vida", es: "Dulce Vida" },
    category: "arrangements",
    blurb: {
      en: "Coral, peach, and gold blooms with weekend energy.",
      es: "Coral, durazno y dorado con energía de fin de semana.",
    },
    description: {
      en: "For the friend who turns the patio into a dance floor by ten — coral roses, peach ranunculus, and golden craspedia in a low ceramic. Send it for the housewarming she keeps postponing. Order before 2pm for same-day delivery across Long Island and let the party start before the guests do.",
      es: "Para la amiga que convierte el patio en pista para las diez — rosas coral, ranúnculos durazno y craspedia dorada en cerámica baja. Mándalo por la inauguración que sigue posponiendo. Pídelo antes de las 2pm para entrega el mismo día en Long Island y que la fiesta empiece antes que los invitados.",
    },
    images: [
      { src: "/products/dulce-vida.jpg", alt: { en: "Dulce Vida coral and peach arrangement", es: "Arreglo Dulce Vida coral y durazno" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 10000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 15000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 20000 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "anniversary", "congrats", "mothers-day", "new-baby", "thinking-of-you"],
    colorFamily: ["mixed", "pink"],
    active: true,
    seo: {
      title: { en: "Dulce Vida — Diva Flowers", es: "Dulce Vida — Diva Flowers" },
      description: {
        en: "Coral and peach housewarming arrangement. Same-day on Long Island.",
        es: "Arreglo coral y durazno para inauguraciones. Mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b1-13",
    slug: "dusky-bloom",
    addedAt: "2026-05-01",
    title: { en: "Dusky Bloom", es: "Flor de Penumbra" },
    category: "bouquets",
    blurb: {
      en: "Mauve, plum, and smoke tones for the late-light hour.",
      es: "Malva, ciruela y humo para la hora de luz tardía.",
    },
    description: {
      en: "For the friend who orders the natural wine and means it — mauve roses, plum scabiosa, and smokebush, hand-tied moody and grown-up. Send it for the gallery opening she's pretending isn't a big deal. Order before 2pm for same-day delivery across Long Island; the bouquet from someone who knows her taste.",
      es: "Para la amiga que pide vino natural y de verdad le gusta — rosas malva, scabiosa ciruela y árbol del humo, atado a mano con aire de tarde y madurez. Mándalo por la apertura de la galería que está fingiendo que no le importa. Pídelo antes de las 2pm para entrega el mismo día en Long Island; el ramo de quien le conoce el gusto.",
    },
    images: [
      { src: "/products/dusky-bloom.jpg", alt: { en: "Dusky Bloom mauve and plum bouquet", es: "Ramo Flor de Penumbra malva y ciruela" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 8500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 12500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 17500 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["anniversary", "graduation", "new-baby"],
    colorFamily: ["mixed", "pink"],
    active: true,
    seo: {
      title: { en: "Dusky Bloom — Diva Flowers", es: "Flor de Penumbra — Diva Flowers" },
      description: {
        en: "Mauve and plum moody bouquet. Same-day delivery on Long Island.",
        es: "Ramo en malva y ciruela de tono profundo. Mismo día en Long Island.",
      },
    },
  },
  // ─── New catalog imports — Batch 2 (29) ─────────────────
  {
    id: "p-arr-b2-01",
    slug: "eclipse-garden",
    addedAt: "2026-05-01",
    title: { en: "Eclipse Garden", es: "Jardín Eclipse" },
    category: "arrangements",
    blurb: {
      en: "Deep burgundy and inky plum for the one who likes drama with their florals.",
      es: "Borgoña profundo y ciruela tinta para quien prefiere el drama en sus flores.",
    },
    description: {
      en: "For the friend who wears black on a Saturday and means it — calla lilies, plum dahlias, and burgundy roses arranged with the kind of restraint that reads like confidence. Order before 2pm and we'll have it on her Long Island doorstep tonight. A gesture for the one who notices the details everyone else misses.",
      es: "Para la amiga que viste de negro un sábado y lo dice en serio — calas, dalias ciruela y rosas borgoña dispuestas con la contención que se lee como confianza. Pídelo antes de las 2pm y estará en su puerta de Long Island esta noche. Un gesto para quien nota los detalles que el resto pasa por alto.",
    },
    images: [
      { src: "/products/eclipse-garden.jpg", alt: { en: "Eclipse Garden arrangement in burgundy and plum", es: "Arreglo Jardín Eclipse en borgoña y ciruela" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 8500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 12500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 17500 },
    ],
    tags: ["same-day"],
    occasions: ["congrats", "get-well"],
    colorFamily: ["mixed", "red"],
    active: true,
    seo: {
      title: { en: "Eclipse Garden — Diva Flowers", es: "Jardín Eclipse — Diva Flowers" },
      description: {
        en: "Burgundy and plum arrangement with calla lilies and dahlias. Same-day Long Island delivery.",
        es: "Arreglo borgoña y ciruela con calas y dalias. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b2-02",
    slug: "encanto-pastel",
    addedAt: "2026-05-01",
    title: { en: "Encanto Pastel", es: "Encanto Pastel" },
    category: "arrangements",
    blurb: {
      en: "Soft blush, butter yellow, and pale lavender for the abuela who still calls you mija.",
      es: "Rosa suave, mantequilla y lavanda pálida para la abuela que aún te llama mija.",
    },
    description: {
      en: "For the one who keeps the family stories in her kitchen — peonies, garden roses, and sweet pea in the kind of pastels that feel like a Sunday afternoon. Send it before 2pm and we'll have it at her Long Island door today. The arrangement that says you've been thinking about her all week.",
      es: "Para quien guarda las historias de la familia en su cocina — peonías, rosas de jardín y guisantes de olor en los pasteles que se sienten como una tarde de domingo. Envíalo antes de las 2pm y llega hoy a su puerta de Long Island. El arreglo que dice que has pensado en ella toda la semana.",
    },
    images: [
      { src: "/products/encanto-pastel.jpg", alt: { en: "Encanto Pastel arrangement in soft pastels", es: "Arreglo Encanto Pastel en pasteles suaves" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 7500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 11000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 15500 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "romance", "mothers-day"],
    colorFamily: ["pastel", "pink"],
    active: true,
    seo: {
      title: { en: "Encanto Pastel — Diva Flowers", es: "Encanto Pastel — Diva Flowers" },
      description: {
        en: "Pastel arrangement with peonies and garden roses. Same-day Long Island delivery.",
        es: "Arreglo pastel con peonías y rosas de jardín. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b2-01",
    slug: "ethereal-charm",
    addedAt: "2026-05-01",
    title: { en: "Ethereal Charm", es: "Encanto Etéreo" },
    category: "arrangements",
    blurb: {
      en: "Whisper-white blooms and trailing greens for the romantic who reads poetry on purpose.",
      es: "Flores blancas susurrantes y verdes que caen para la romántica que lee poesía a propósito.",
    },
    description: {
      en: "For the one who keeps a journal and means it — white anemones, lisianthus, and silvery dusty miller wrapped soft enough to feel like an afterthought she'll think about all week. Order before 2pm and we'll deliver it across Long Island this afternoon. A bouquet for the slow burner who notices everything.",
      es: "Para quien lleva un diario y lo dice en serio — anémonas blancas, lisianthus y dusty miller plateado envueltos con la suavidad que se lee como un detalle que pensará toda la semana. Pídelo antes de las 2pm y entregamos por Long Island esta tarde. Un ramo para la que va despacio y nota todo.",
    },
    images: [
      { src: "/products/ethereal-charm.jpg", alt: { en: "Ethereal Charm bouquet in white and silver", es: "Ramo Encanto Etéreo en blanco y plata" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 10000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 12500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 17500 },
    ],
    tags: ["same-day"],
    occasions: ["thank-you", "sympathy"],
    colorFamily: ["white", "green"],
    active: true,
    seo: {
      title: { en: "Ethereal Charm — Diva Flowers", es: "Encanto Etéreo — Diva Flowers" },
      description: {
        en: "White bouquet with anemones and lisianthus. Same-day Long Island delivery.",
        es: "Ramo blanco con anémonas y lisianthus. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-pla-b2-01",
    slug: "evergreen-horizon",
    addedAt: "2026-05-01",
    title: { en: "Evergreen Horizon", es: "Horizonte Verde" },
    category: "plants",
    blurb: {
      en: "A layered planter of trailing pothos and fern for the friend rebuilding her apartment.",
      es: "Un planter en capas de potos y helechos para la amiga que rearma su apartamento.",
    },
    description: {
      en: "For the one starting fresh — trailing pothos, Boston fern, and a velvety calathea potted together to feel like the corner of the living room she'll actually want to sit in. Send it before 2pm and we'll have it on her Long Island doorstep this afternoon. The housewarming that keeps growing after you leave.",
      es: "Para quien empieza de nuevo — potos colgante, helecho de Boston y una calathea aterciopelada plantadas juntas como el rincón de la sala donde de verdad querrá sentarse. Envíalo antes de las 2pm y llega esta tarde a su puerta de Long Island. El regalo de bienvenida que sigue creciendo cuando te vas.",
    },
    images: [
      { src: "/products/evergreen-horizon.jpg", alt: { en: "Evergreen Horizon layered plant arrangement", es: "Planter Horizonte Verde en capas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "petite", label: { en: "Petite", es: "Pequeño" }, priceCents: 10000 },
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 12500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 15500 },
    ],
    tags: ["same-day"],
    occasions: ["thank-you"],
    colorFamily: ["green"],
    active: true,
    seo: {
      title: { en: "Evergreen Horizon — Diva Flowers", es: "Horizonte Verde — Diva Flowers" },
      description: {
        en: "Layered planter with pothos, fern, and calathea. Same-day Long Island delivery.",
        es: "Planter en capas con potos, helecho y calathea. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b2-03",
    slug: "eye-candy",
    addedAt: "2026-05-01",
    title: { en: "Eye Candy", es: "Eye Candy" },
    category: "arrangements",
    blurb: {
      en: "Hot pink, tangerine, and coral packed tight for the one who lives loud on purpose.",
      es: "Rosa intenso, mandarina y coral apretados para quien vive en alto a propósito.",
    },
    description: {
      en: "For the friend who texts in all caps and means it — gerbera, hot pink roses, and tangerine ranunculus packed dense enough to make her coffee table the loudest in the room. Order before 2pm and we'll have it across Long Island today. The arrangement for someone who already knows she's the main character.",
      es: "Para la amiga que escribe en mayúsculas y lo dice en serio — gerberas, rosas rosa intenso y ranúnculos mandarina apretados como para que su mesa sea la más ruidosa del cuarto. Pídelo antes de las 2pm y llega hoy por Long Island. El arreglo para quien ya sabe que es la protagonista.",
    },
    images: [
      { src: "/products/eye-candy.jpg", alt: { en: "Eye Candy arrangement in hot pink and tangerine", es: "Arreglo Eye Candy en rosa intenso y mandarina" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 10000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 12000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 16500 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["birthday", "congrats", "just-because"],
    colorFamily: ["pink", "mixed"],
    active: true,
    seo: {
      title: { en: "Eye Candy — Diva Flowers", es: "Eye Candy — Diva Flowers" },
      description: {
        en: "Hot pink and tangerine arrangement with gerbera and ranunculus. Same-day Long Island delivery.",
        es: "Arreglo rosa intenso y mandarina con gerberas y ranúnculos. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b2-04",
    slug: "falling-leaves",
    addedAt: "2026-05-01",
    title: { en: "Falling Leaves", es: "Hojas que Caen" },
    category: "arrangements",
    blurb: {
      en: "Rust roses and amber chrysanthemums for the host who already lit the candle.",
      es: "Rosas óxido y crisantemos ámbar para el anfitrión que ya prendió la vela.",
    },
    description: {
      en: "For the one who sets the table for everyone — rust garden roses, amber chrysanthemums, and copper foliage gathered like the last walk through the park before the cold settles in. Send it before 2pm and we'll deliver it across Long Island this afternoon. The centerpiece that makes Sunday dinner feel like a holiday.",
      es: "Para quien pone la mesa para todos — rosas de jardín óxido, crisantemos ámbar y follaje cobrizo reunidos como el último paseo por el parque antes del frío. Envíalo antes de las 2pm y entregamos por Long Island esta tarde. El centro de mesa que vuelve la cena del domingo en algo de fiesta.",
    },
    images: [
      { src: "/products/falling-leaves.jpg", alt: { en: "Falling Leaves autumn arrangement in rust and amber", es: "Arreglo otoñal Hojas que Caen en óxido y ámbar" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 10000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 12000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 16500 },
    ],
    tags: ["seasonal", "same-day"],
    occasions: ["thank-you"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Falling Leaves — Diva Flowers", es: "Hojas que Caen — Diva Flowers" },
      description: {
        en: "Autumn arrangement with rust roses and amber mums. Same-day Long Island delivery.",
        es: "Arreglo otoñal con rosas óxido y crisantemos ámbar. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b2-05",
    slug: "farmhouse-fresh",
    addedAt: "2026-05-01",
    title: { en: "Farmhouse Fresh", es: "Fresco de Granja" },
    category: "bouquets",
    blurb: {
      en: "White hydrangea and field greens in a stoneware crock for the one who keeps it grounded.",
      es: "Hortensia blanca y verdes de campo en jarra de gres para quien mantiene los pies en la tierra.",
    },
    description: {
      en: "For the one whose kitchen smells like coffee and lemon at the same time — cream hydrangea, white stock, and herby greens settled into stoneware like they grew there. Order before 2pm and we'll have it on her Long Island doorstep today. A gesture for the friend who makes everyone feel at home.",
      es: "Para quien tiene la cocina con olor a café y limón a la vez — hortensia crema, alelí blanco y verdes con notas herbales acomodados en gres como si hubieran crecido ahí. Pídelo antes de las 2pm y llega hoy a su puerta de Long Island. Un gesto para la amiga que hace que todos se sientan en casa.",
    },
    images: [
      { src: "/products/farmhouse-fresh.jpg", alt: { en: "Farmhouse Fresh arrangement with hydrangea in stoneware", es: "Arreglo Fresco de Granja con hortensia en gres" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 9000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 11000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 15500 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "congrats", "graduation", "thank-you"],
    colorFamily: ["white", "green"],
    active: true,
    seo: {
      title: { en: "Farmhouse Fresh — Diva Flowers", es: "Fresco de Granja — Diva Flowers" },
      description: {
        en: "White hydrangea arrangement in stoneware. Same-day Long Island delivery.",
        es: "Arreglo de hortensia blanca en gres. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b2-06",
    slug: "flamingo-garden",
    addedAt: "2026-05-01",
    title: { en: "Flamingo Garden", es: "Jardín Flamenco" },
    category: "arrangements",
    blurb: {
      en: "Coral roses and pink ginger for the one who keeps a beach bag in her trunk year-round.",
      es: "Rosas coral y jengibre rosa para la que tiene la bolsa de playa en el carro todo el año.",
    },
    description: {
      en: "For the friend who plans the trip before anyone else commits — coral roses, pink ginger, and protea arranged with the heat of an afternoon you didn't want to end. Send it before 2pm and we'll have it across Long Island today. The arrangement for the one who knows where the good light is.",
      es: "Para la amiga que planea el viaje antes de que nadie se anime — rosas coral, jengibre rosa y protea con el calor de una tarde que no querías que terminara. Envíalo antes de las 2pm y llega hoy por Long Island. El arreglo para quien ya sabe dónde queda la mejor luz.",
    },
    images: [
      { src: "/products/flamingo-garden.jpg", alt: { en: "Flamingo Garden tropical arrangement in coral and pink", es: "Arreglo tropical Jardín Flamenco en coral y rosa" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 15000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 20000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 25000 },
    ],
    tags: ["same-day"],
    occasions: ["anniversary", "romance", "mothers-day"],
    colorFamily: ["pink", "mixed"],
    active: true,
    seo: {
      title: { en: "Flamingo Garden — Diva Flowers", es: "Jardín Flamenco — Diva Flowers" },
      description: {
        en: "Tropical arrangement with coral roses and pink ginger. Same-day Long Island delivery.",
        es: "Arreglo tropical con rosas coral y jengibre rosa. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b2-07",
    slug: "floral-fiesta",
    addedAt: "2026-05-01",
    title: { en: "Floral Fiesta", es: "Fiesta Floral" },
    category: "arrangements",
    blurb: {
      en: "Magenta, marigold, and lime — for the friend whose playlist runs the party.",
      es: "Magenta, cempasúchil y lima — para la amiga cuya playlist manda en la fiesta.",
    },
    description: {
      en: "For the one who turns a Wednesday into something the group still talks about — fuchsia roses, marigold, and lime cymbidium gathered loud and on purpose. Order before 2pm and we'll have it on her Long Island doorstep this afternoon. The bouquet for the friend who makes the room before she walks in.",
      es: "Para la que vuelve un miércoles en algo que el grupo sigue contando — rosas fucsia, cempasúchil y cymbidium lima reunidos a todo volumen y a propósito. Pídelo antes de las 2pm y llega esta tarde a su puerta de Long Island. El ramo para la amiga que arma el cuarto antes de entrar.",
    },
    images: [
      { src: "/products/floral-fiesta.jpg", alt: { en: "Floral Fiesta arrangement in magenta and marigold", es: "Arreglo Fiesta Floral en magenta y cempasúchil" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 11000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 14000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 18000 },
    ],
    tags: ["same-day"],
    occasions: ["romance", "mothers-day", "thank-you"],
    colorFamily: ["mixed", "pink"],
    active: true,
    seo: {
      title: { en: "Floral Fiesta — Diva Flowers", es: "Fiesta Floral — Diva Flowers" },
      description: {
        en: "Bold arrangement with fuchsia roses and marigold. Same-day Long Island delivery.",
        es: "Arreglo intenso con rosas fucsia y cempasúchil. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b2-02",
    slug: "flores-dulces",
    addedAt: "2026-05-01",
    title: { en: "Flores Dulces", es: "Flores Dulces" },
    category: "arrangements",
    blurb: {
      en: "Cotton candy roses and sweet pea for the one who still gets giddy about flowers.",
      es: "Rosas algodón de azúcar y guisantes de olor para la que aún se emociona con las flores.",
    },
    description: {
      en: "For the friend who saves the wrapping paper — pink garden roses, sweet pea, and lavender stock wrapped soft like a Saturday morning that wasn't going anywhere fast. Send it before 2pm and we'll have it at her Long Island door today. The bouquet for the one who reminds you joy doesn't have to be earned.",
      es: "Para la amiga que guarda el papel de envolver — rosas de jardín rosadas, guisantes de olor y alelí lavanda envueltos suave como un sábado en la mañana que no tenía prisa. Envíalo antes de las 2pm y llega hoy a su puerta de Long Island. El ramo para quien te recuerda que la alegría no se gana, se recibe.",
    },
    images: [
      { src: "/products/flores-dulces.jpg", alt: { en: "Flores Dulces bouquet in pink and lavender", es: "Ramo Flores Dulces en rosa y lavanda" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 10000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 12500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 17500 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "get-well"],
    colorFamily: ["pink", "pastel"],
    active: true,
    seo: {
      title: { en: "Flores Dulces — Diva Flowers", es: "Flores Dulces — Diva Flowers" },
      description: {
        en: "Soft pink bouquet with garden roses and sweet pea. Same-day Long Island delivery.",
        es: "Ramo rosa suave con rosas de jardín y guisantes de olor. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b2-03",
    slug: "flower-pop",
    addedAt: "2026-05-01",
    title: { en: "Flower Pop", es: "Flower Pop" },
    category: "bouquets",
    blurb: {
      en: "Candy-bright daisies and gerbera for the friend who answers texts in seconds.",
      es: "Margaritas y gerberas brillantes para la amiga que responde mensajes en segundos.",
    },
    description: {
      en: "For the one who shows up first and stays last — yellow gerbera, hot pink daisies, and orange mini roses bunched like the best part of someone's day. Order before 2pm and we'll have it on her Long Island doorstep this afternoon. A bouquet for the friend who deserves the kind of mail that isn't a bill.",
      es: "Para quien llega primero y se queda hasta el final — gerberas amarillas, margaritas rosa intenso y mini rosas naranjas reunidas como la mejor parte del día. Pídelo antes de las 2pm y llega esta tarde a su puerta de Long Island. Un ramo para la amiga que merece correspondencia que no sea una factura.",
    },
    images: [
      { src: "/products/flower-pop.jpg", alt: { en: "Flower Pop colorful bouquet with gerbera and daisies", es: "Ramo Flower Pop colorido con gerberas y margaritas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 6500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 10000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 14500 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "graduation"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Flower Pop — Diva Flowers", es: "Flower Pop — Diva Flowers" },
      description: {
        en: "Bright bouquet with gerbera and daisies. Same-day Long Island delivery.",
        es: "Ramo brillante con gerberas y margaritas. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-gif-b2-01",
    slug: "gather-give",
    addedAt: "2026-05-01",
    title: { en: "Gather & Give", es: "Reunir y Regalar" },
    category: "gifts",
    blurb: {
      en: "A market basket of blooms, honey, and sweets for the host who feeds everyone.",
      es: "Una canasta de mercado con flores, miel y dulces para la anfitriona que alimenta a todos.",
    },
    description: {
      en: "For the one who never lets you leave hungry — a woven basket layered with seasonal blooms, local honey, sea salt chocolate, and shortbread, ready to set down and unpack together. Send it before 2pm and we'll have it across Long Island today. The thank-you that doubles as the next thing to share.",
      es: "Para quien nunca te deja salir con hambre — una canasta de mimbre con flores de temporada, miel local, chocolate con sal de mar y shortbread, lista para abrir y compartir. Envíalo antes de las 2pm y llega hoy por Long Island. El gracias que también es lo próximo que se comparte.",
    },
    images: [
      { src: "/products/gather-give.jpg", alt: { en: "Gather & Give market basket with blooms and treats", es: "Canasta Reunir y Regalar con flores y golosinas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 15000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 18000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 22000 },
    ],
    addOns: [
      { id: "card", label: { en: "Handwritten card", es: "Tarjeta escrita a mano" }, priceCents: 500 },
    ],
    tags: ["same-day"],
    occasions: ["thank-you"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Gather & Give — Diva Flowers", es: "Reunir y Regalar — Diva Flowers" },
      description: {
        en: "Market basket with seasonal blooms and local treats. Same-day Long Island delivery.",
        es: "Canasta con flores de temporada y golosinas locales. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b2-04",
    slug: "golden-hour",
    addedAt: "2026-05-01",
    title: { en: "Golden Hour", es: "Hora Dorada" },
    category: "arrangements",
    blurb: {
      en: "Sunset-tone roses and ranunculus for the friend who deserves a Tuesday surprise.",
      es: "Rosas y ranúnculos en tonos de atardecer para la amiga que merece la sorpresa de un martes.",
    },
    description: {
      en: "For the one who turns ordinary days into stories worth retelling — peach roses, copper ranunculus, and butterscotch tulips wrapped to feel like the last warm light before evening. Send it before 2pm and we'll have it at her Long Island door this afternoon. A small gesture that lands bigger than expected.",
      es: "Para quien convierte días corrientes en historias dignas de contar — rosas durazno, ranúnculos cobrizos y tulipanes caramelo, envueltos como la última luz tibia antes de la noche. Envíalo antes de las 2pm y estará en su puerta de Long Island esta tarde. El gesto pequeño que llega más lejos de lo esperado.",
    },
    images: [
      { src: "/products/golden-hour.jpg", alt: { en: "Golden Hour bouquet in sunset tones", es: "Ramo Hora Dorada en tonos de atardecer" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 8500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 11500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 16500 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "get-well"],
    colorFamily: ["mixed", "pastel"],
    active: true,
    seo: {
      title: { en: "Golden Hour — Diva Flowers", es: "Hora Dorada — Diva Flowers" },
      description: {
        en: "Sunset-tone bouquet with peach roses and copper ranunculus. Same-day Long Island delivery.",
        es: "Ramo en tonos de atardecer con rosas durazno y ranúnculos cobrizos. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b2-08",
    slug: "hundred-roses-basket",
    addedAt: "2026-05-01",
    title: { en: "Hundred Roses Basket", es: "Canasta de Cien Rosas" },
    category: "arrangements",
    blurb: {
      en: "One hundred roses in a low woven basket — for the anniversary that earns a number.",
      es: "Cien rosas en una canasta baja — para el aniversario que ya tiene número.",
    },
    description: {
      en: "For the one who's been counting the years and isn't done — a hundred long-stem roses arranged dense and low in a hand-woven basket, the kind of gesture that makes the whole house quiet for a second. Book the anniversary they'll remember and we'll deliver it across Long Island today if you order before 2pm. The flowers for the milestone you don't undersell.",
      es: "Para quien lleva los años contados y no termina — cien rosas de tallo largo dispuestas densas y bajas en canasta tejida a mano, el gesto que vuelve la casa silenciosa por un segundo. Reserva el aniversario que recordarán y entregamos hoy por Long Island si pides antes de las 2pm. Las flores para el hito que no se queda corto.",
    },
    images: [
      { src: "/products/hundred-roses-basket.png", alt: { en: "Hundred Roses Basket with long-stem red roses", es: "Canasta de Cien Rosas con rosas rojas de tallo largo" }, aspect: "4/5" },
    ],
    variants: [
      { id: "red", label: { en: "Red", es: "Rojas" }, priceCents: 50000 },
      { id: "blush", label: { en: "Blush", es: "Rosadas" }, priceCents: 50000 },
      { id: "mixed", label: { en: "Mixed", es: "Mixtas" }, priceCents: 50000 },
    ],
    addOns: [
      { id: "card", label: { en: "Handwritten card", es: "Tarjeta escrita a mano" }, priceCents: 500 },
      { id: "champagne", label: { en: "Champagne pairing", es: "Maridaje de champaña" }, priceCents: 6500 },
    ],
    tags: ["staff-pick", "same-day"],
    occasions: ["anniversary", "romance", "mothers-day"],
    colorFamily: ["red", "pink", "mixed"],
    active: true,
    seo: {
      title: { en: "Hundred Roses Basket — Diva Flowers", es: "Canasta de Cien Rosas — Diva Flowers" },
      description: {
        en: "One hundred long-stem roses in a hand-woven basket. Same-day Long Island delivery.",
        es: "Cien rosas de tallo largo en canasta tejida a mano. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b2-09",
    slug: "jade-lavender",
    addedAt: "2026-05-01",
    title: { en: "Jade & Lavender", es: "Jade y Lavanda" },
    category: "arrangements",
    blurb: {
      en: "Pale jade hydrangea and lavender stock for the friend who collects calm on purpose.",
      es: "Hortensia jade y alelí lavanda para la amiga que colecciona calma a propósito.",
    },
    description: {
      en: "For the one who lights the candle before she sits down — pale jade hydrangea, lavender stock, and silver eucalyptus arranged with the kind of quiet that makes a room exhale. Order before 2pm and we'll have it on her Long Island doorstep today. The arrangement for the friend who's teaching you to slow down.",
      es: "Para quien prende la vela antes de sentarse — hortensia jade, alelí lavanda y eucalipto plateado dispuestos con la calma que hace exhalar a un cuarto. Pídelo antes de las 2pm y llega hoy a su puerta de Long Island. El arreglo para la amiga que te enseña a ir más lento.",
    },
    images: [
      { src: "/products/jade-lavender.jpg", alt: { en: "Jade & Lavender arrangement in pale green and lavender", es: "Arreglo Jade y Lavanda en verde pálido y lavanda" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 8000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 11500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 16000 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "romance", "mothers-day"],
    colorFamily: ["green", "pastel"],
    active: true,
    seo: {
      title: { en: "Jade & Lavender — Diva Flowers", es: "Jade y Lavanda — Diva Flowers" },
      description: {
        en: "Calming arrangement with jade hydrangea and lavender stock. Same-day Long Island delivery.",
        es: "Arreglo sereno con hortensia jade y alelí lavanda. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b2-10",
    slug: "jungle-jewels",
    addedAt: "2026-05-01",
    title: { en: "Jungle Jewels", es: "Joyas de la Selva" },
    category: "arrangements",
    blurb: {
      en: "Emerald foliage and jewel-tone orchids for the friend with a passport always packed.",
      es: "Follaje esmeralda y orquídeas joya para la amiga con el pasaporte siempre listo.",
    },
    description: {
      en: "For the one who books the flight first and explains later — cymbidium orchids, anthurium, and monstera leaf staged like the kind of room you'd want to sit in until the rain stops. Send it before 2pm and we'll have it across Long Island today. The arrangement for someone who treats every Tuesday like a small expedition.",
      es: "Para quien reserva el vuelo primero y explica después — orquídeas cymbidium, anturio y hoja de monstera dispuestas como el cuarto donde te quedarías hasta que pare la lluvia. Envíalo antes de las 2pm y llega hoy por Long Island. El arreglo para quien convierte cada martes en pequeña expedición.",
    },
    images: [
      { src: "/products/jungle-jewels.jpg", alt: { en: "Jungle Jewels tropical arrangement with orchids and monstera", es: "Arreglo tropical Joyas de la Selva con orquídeas y monstera" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 15000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 18000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 20000 },
    ],
    tags: ["staff-pick"],
    occasions: ["birthday", "mothers-day"],
    colorFamily: ["green", "mixed"],
    active: true,
    seo: {
      title: { en: "Jungle Jewels — Diva Flowers", es: "Joyas de la Selva — Diva Flowers" },
      description: {
        en: "Tropical arrangement with cymbidium orchids and monstera. Same-day Long Island delivery.",
        es: "Arreglo tropical con orquídeas cymbidium y monstera. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b2-11",
    slug: "jungle-whirl",
    addedAt: "2026-05-01",
    title: { en: "Jungle Whirl", es: "Remolino de Selva" },
    category: "arrangements",
    blurb: {
      en: "Spiraled tropical foliage and bright heliconia for the one who lives in motion.",
      es: "Follaje tropical en espiral y heliconia brillante para quien vive en movimiento.",
    },
    description: {
      en: "For the friend who never finishes the same coffee twice — heliconia, ginger, and spiraling tropical leaves arranged with the energy of a song you can't sit still through. Order before 2pm and we'll have it on her Long Island doorstep today. The arrangement for the one always halfway out the door, and grateful for it.",
      es: "Para la amiga que nunca termina el mismo café dos veces — heliconia, jengibre y hojas tropicales en espiral con la energía de una canción que no te deja quieto. Pídelo antes de las 2pm y llega hoy a su puerta de Long Island. El arreglo para la que siempre va saliendo, y se alegra de eso.",
    },
    images: [
      { src: "/products/jungle-whirl.jpg", alt: { en: "Jungle Whirl tropical arrangement with heliconia", es: "Arreglo tropical Remolino de Selva con heliconia" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 10000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 16000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 17500 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "anniversary", "congrats", "thank-you", "thinking-of-you"],
    colorFamily: ["mixed", "green"],
    active: true,
    seo: {
      title: { en: "Jungle Whirl — Diva Flowers", es: "Remolino de Selva — Diva Flowers" },
      description: {
        en: "Tropical arrangement with heliconia and ginger. Same-day Long Island delivery.",
        es: "Arreglo tropical con heliconia y jengibre. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-gif-b2-02",
    slug: "lilac-breeze-basket",
    addedAt: "2026-05-01",
    title: { en: "Lilac Breeze Basket", es: "Canasta Brisa de Lila" },
    category: "gifts",
    blurb: {
      en: "Lilac-toned blooms in a soft basket for the one who just needs a soft afternoon.",
      es: "Flores lavanda en canasta suave para quien necesita una tarde tranquila.",
    },
    description: {
      en: "For the friend who's been holding everyone up — lilac stock, lavender roses, and white sweet pea tucked into a soft-handled basket like a quiet permission to rest. Send it before 2pm and we'll have it on her Long Island doorstep today. The arrangement for the one who deserves to be on the receiving end this week.",
      es: "Para la amiga que ha sostenido a todos — alelí lila, rosas lavanda y guisantes de olor blancos en canasta de asas suaves, como un permiso silencioso de descansar. Envíalo antes de las 2pm y llega hoy a su puerta de Long Island. El arreglo para quien esta semana merece estar del lado que recibe.",
    },
    images: [
      { src: "/products/lilac-breeze-basket.jpg", alt: { en: "Lilac Breeze Basket with lilac and lavender blooms", es: "Canasta Brisa de Lila con flores lila y lavanda" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 7500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 11000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 15500 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "congrats", "mothers-day", "thinking-of-you"],
    colorFamily: ["pastel", "white"],
    active: true,
    seo: {
      title: { en: "Lilac Breeze Basket — Diva Flowers", es: "Canasta Brisa de Lila — Diva Flowers" },
      description: {
        en: "Lilac-toned basket with stock and lavender roses. Same-day Long Island delivery.",
        es: "Canasta lila con alelí y rosas lavanda. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-sym-b2-01",
    slug: "lilies-for-lottie",
    addedAt: "2026-05-01",
    title: { en: "Lilies for Lottie", es: "Lirios para Lottie" },
    category: "bouquets",
    blurb: {
      en: "White lilies and soft greens — the quiet presence a hard week needs.",
      es: "Lirios blancos y verdes suaves — la presencia callada que pide una semana dura.",
    },
    description: {
      en: "For the family holding each other up — white oriental lilies, ivory roses, and soft eucalyptus arranged with the kind of dignity that doesn't try to fill the silence. We deliver across Long Island the same day when you order before 2pm, and we know how to leave it gently. The flowers that say I'm here without asking anyone to perform.",
      es: "Para la familia que se sostiene mutuamente — lirios orientales blancos, rosas marfil y eucalipto suave dispuestos con una dignidad que no intenta llenar el silencio. Entregamos por Long Island el mismo día si pides antes de las 2pm, y sabemos cómo dejarlo con cuidado. Las flores que dicen estoy aquí sin pedirle a nadie que actúe.",
    },
    images: [
      { src: "/products/lilies-for-lottie.jpg", alt: { en: "Lilies for Lottie sympathy arrangement in white", es: "Arreglo de condolencias Lirios para Lottie en blanco" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 10500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 13500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 16500 },
    ],
    tags: ["same-day"],
    occasions: ["graduation"],
    colorFamily: ["white", "green"],
    active: true,
    seo: {
      title: { en: "Lilies for Lottie — Diva Flowers", es: "Lirios para Lottie — Diva Flowers" },
      description: {
        en: "Sympathy arrangement with white oriental lilies. Same-day Long Island delivery.",
        es: "Arreglo de condolencias con lirios orientales blancos. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b2-12",
    slug: "lush-horizons",
    addedAt: "2026-05-01",
    title: { en: "Lush Horizons", es: "Horizontes Frondosos" },
    category: "arrangements",
    blurb: {
      en: "Garden-style abundance in greens and creams for the one who hosts on a Sunday.",
      es: "Abundancia estilo jardín en verdes y crema para quien recibe los domingos.",
    },
    description: {
      en: "For the host who already moved the furniture — cream garden roses, green hydrangea, and trailing eucalyptus arranged loose enough to feel like it grew on the table. Order before 2pm and we'll have it across Long Island today. The centerpiece for the friend who makes a Sunday afternoon feel like the place to be.",
      es: "Para la anfitriona que ya movió los muebles — rosas de jardín crema, hortensia verde y eucalipto colgante dispuestos sueltos como si hubieran crecido sobre la mesa. Pídelo antes de las 2pm y llega hoy por Long Island. El centro de mesa para la amiga que vuelve un domingo en tarde el plan a seguir.",
    },
    images: [
      { src: "/products/lush-horizons.jpg", alt: { en: "Lush Horizons garden-style arrangement in green and cream", es: "Arreglo estilo jardín Horizontes Frondosos en verde y crema" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 20000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 27500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 35000 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "anniversary", "romance", "congrats", "just-because", "mothers-day"],
    colorFamily: ["green", "white"],
    active: true,
    seo: {
      title: { en: "Lush Horizons — Diva Flowers", es: "Horizontes Frondosos — Diva Flowers" },
      description: {
        en: "Garden-style arrangement with green hydrangea and cream roses. Same-day Long Island delivery.",
        es: "Arreglo estilo jardín con hortensia verde y rosas crema. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b2-13",
    slug: "luz-del-caribe",
    addedAt: "2026-05-01",
    title: { en: "Luz del Caribe", es: "Luz del Caribe" },
    category: "arrangements",
    blurb: {
      en: "Tropical brights and palm fronds for the one who turned the kitchen into salsa night.",
      es: "Brillantes tropicales y palmas para quien convirtió la cocina en noche de salsa.",
    },
    description: {
      en: "For the friend whose laugh you can pick out of a crowd — heliconia, yellow ginger, and orange birds-of-paradise arranged loud, warm, and a little proud of itself. Send it before 2pm and we'll have it across Long Island today. The arrangement for the one who reminds you the music's better when you turn it up.",
      es: "Para la amiga cuya risa reconoces entre todos — heliconia, jengibre amarillo y aves del paraíso naranjas dispuestas a todo volumen, cálidas y un poco orgullosas. Envíalo antes de las 2pm y llega hoy por Long Island. El arreglo para quien te recuerda que la música suena mejor más alta.",
    },
    images: [
      { src: "/products/luz-del-caribe.jpg", alt: { en: "Luz del Caribe tropical arrangement in bright Caribbean tones", es: "Arreglo tropical Luz del Caribe en tonos caribeños" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 8500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 12500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 17500 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["birthday", "get-well"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Luz del Caribe — Diva Flowers", es: "Luz del Caribe — Diva Flowers" },
      description: {
        en: "Tropical arrangement with heliconia and birds-of-paradise. Same-day Long Island delivery.",
        es: "Arreglo tropical con heliconia y aves del paraíso. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b2-14",
    slug: "magenta-majesty",
    addedAt: "2026-05-01",
    title: { en: "Magenta Majesty", es: "Majestad Magenta" },
    category: "arrangements",
    blurb: {
      en: "Deep magenta peonies and orchids for the one who walks in and changes the temperature.",
      es: "Peonías magenta profundo y orquídeas para quien entra y cambia la temperatura del cuarto.",
    },
    description: {
      en: "For the woman who already knows the answer — magenta peonies, fuchsia phalaenopsis, and burgundy calla lilies arranged with the kind of confidence that doesn't ask permission. Order before 2pm and we'll have it on her Long Island doorstep today. The arrangement for the one who treats her own birthday like a holiday for everyone else.",
      es: "Para la mujer que ya sabe la respuesta — peonías magenta, phalaenopsis fucsia y calas borgoña dispuestas con la confianza que no pide permiso. Pídelo antes de las 2pm y llega hoy a su puerta de Long Island. El arreglo para la que vuelve su cumpleaños en feriado para los demás.",
    },
    images: [
      { src: "/products/magenta-majesty.jpg", alt: { en: "Magenta Majesty arrangement with magenta peonies and orchids", es: "Arreglo Majestad Magenta con peonías magenta y orquídeas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 15000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 20000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 25000 },
    ],
    tags: ["staff-pick"],
    occasions: ["anniversary", "romance", "mothers-day"],
    colorFamily: ["pink", "mixed"],
    active: true,
    seo: {
      title: { en: "Magenta Majesty — Diva Flowers", es: "Majestad Magenta — Diva Flowers" },
      description: {
        en: "Bold magenta arrangement with peonies and orchids. Same-day Long Island delivery.",
        es: "Arreglo magenta intenso con peonías y orquídeas. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b2-15",
    slug: "maison-de-diva",
    addedAt: "2026-05-01",
    title: { en: "Maison de Diva", es: "Maison de Diva" },
    category: "bouquets",
    blurb: {
      en: "Our signature couture arrangement — for the recipient who already has the rest.",
      es: "Nuestro arreglo couture insignia — para quien ya tiene todo lo demás.",
    },
    description: {
      en: "For the one who decorates the room and remembers the names — phalaenopsis orchids, French roses, ranunculus, and trailing jasmine staged with the precision of a Madison Avenue window. Book the arrangement they'll talk about and we'll deliver across Long Island today if you order before 2pm. The piece for the recipient who notices what no one else points out.",
      es: "Para quien decora el cuarto y recuerda los nombres — orquídeas phalaenopsis, rosas francesas, ranúnculos y jazmín colgante dispuestos con la precisión de una vitrina de Madison Avenue. Reserva el arreglo del que hablarán y entregamos hoy por Long Island si pides antes de las 2pm. La pieza para quien nota lo que nadie más señala.",
    },
    images: [
      { src: "/products/maison-de-diva.jpg", alt: { en: "Maison de Diva signature couture arrangement", es: "Arreglo couture insignia Maison de Diva" }, aspect: "4/5" },
    ],
    variants: [
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 12500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 15000 },
      { id: "couture", label: { en: "Couture", es: "Couture" }, priceCents: 17500 },
    ],
    addOns: [
      { id: "card", label: { en: "Handwritten card", es: "Tarjeta escrita a mano" }, priceCents: 500 },
      { id: "champagne", label: { en: "Champagne pairing", es: "Maridaje de champaña" }, priceCents: 8500 },
    ],
    tags: ["staff-pick", "same-day"],
    occasions: ["birthday", "graduation"],
    colorFamily: ["white", "pink", "mixed"],
    active: true,
    seo: {
      title: { en: "Maison de Diva — Diva Flowers", es: "Maison de Diva — Diva Flowers" },
      description: {
        en: "Signature couture arrangement with phalaenopsis and French roses. Same-day Long Island delivery.",
        es: "Arreglo couture insignia con phalaenopsis y rosas francesas. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b2-16",
    slug: "mango-tango",
    addedAt: "2026-05-01",
    title: { en: "Mango Tango", es: "Mango Tango" },
    category: "arrangements",
    blurb: {
      en: "Mango orange and watermelon pink for the friend who's already dancing in the kitchen.",
      es: "Naranja mango y rosa sandía para la amiga que ya baila en la cocina.",
    },
    description: {
      en: "For the one who turns up the music before pouring the coffee — mango roses, watermelon ranunculus, and sunshine craspedia gathered with the kind of nerve a Friday night earns. Send it before 2pm and we'll have it across Long Island today. The arrangement for the friend who treats Wednesdays like weekends.",
      es: "Para quien sube la música antes de servir el café — rosas mango, ranúnculos sandía y craspedia sol reunidos con el atrevimiento que se gana un viernes en la noche. Envíalo antes de las 2pm y llega hoy por Long Island. El arreglo para la amiga que trata los miércoles como fin de semana.",
    },
    images: [
      { src: "/products/mango-tango.jpg", alt: { en: "Mango Tango arrangement in mango orange and watermelon pink", es: "Arreglo Mango Tango en naranja mango y rosa sandía" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 8000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 12000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 16500 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "mothers-day"],
    colorFamily: ["mixed", "pink"],
    active: true,
    seo: {
      title: { en: "Mango Tango — Diva Flowers", es: "Mango Tango — Diva Flowers" },
      description: {
        en: "Bright arrangement with mango roses and watermelon ranunculus. Same-day Long Island delivery.",
        es: "Arreglo brillante con rosas mango y ranúnculos sandía. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b2-17",
    slug: "midsomar",
    addedAt: "2026-05-01",
    title: { en: "Midsomar", es: "Midsomar" },
    category: "arrangements",
    blurb: {
      en: "Garden daisies, chamomile, and white lupine for the one who lives near a window.",
      es: "Margaritas, manzanilla y lupinos blancos para quien vive cerca de una ventana.",
    },
    description: {
      en: "For the friend who keeps the windows open in June — Shasta daisies, chamomile, white lupine, and trailing grasses arranged like a meadow at the brightest hour of the longest day. Order before 2pm and we'll have it on her Long Island doorstep this afternoon. A summer gesture for the one who already knows where the sun lands at four.",
      es: "Para la amiga que deja las ventanas abiertas en junio — margaritas Shasta, manzanilla, lupinos blancos y pastos colgantes dispuestos como un prado en la hora más clara del día más largo. Pídelo antes de las 2pm y llega esta tarde a su puerta de Long Island. Un gesto de verano para quien ya sabe dónde cae el sol a las cuatro.",
    },
    images: [
      { src: "/products/midsomar.jpg", alt: { en: "Midsomar meadow-style arrangement in white", es: "Arreglo estilo prado Midsomar en blanco" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 9000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 13000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 16500 },
    ],
    tags: ["seasonal", "same-day"],
    occasions: ["thank-you"],
    colorFamily: ["white", "green"],
    active: true,
    seo: {
      title: { en: "Midsomar — Diva Flowers", es: "Midsomar — Diva Flowers" },
      description: {
        en: "Meadow-style arrangement with Shasta daisies and chamomile. Same-day Long Island delivery.",
        es: "Arreglo estilo prado con margaritas Shasta y manzanilla. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-pla-b2-02",
    slug: "monstera-mood",
    addedAt: "2026-05-01",
    title: { en: "Monstera Mood", es: "Estado Monstera" },
    category: "sympathy",
    blurb: {
      en: "A statement monstera in a hand-thrown pot for the friend rebuilding the corner.",
      es: "Una monstera de presencia en maceta artesanal para la amiga que rearma el rincón.",
    },
    description: {
      en: "For the one finally making the apartment hers — a sculptural monstera in a hand-thrown matte pot, ready to anchor the corner she's been staring at all month. Send it before 2pm and we'll have it on her Long Island doorstep today. The kind of plant gift that becomes part of how she remembers this season.",
      es: "Para quien por fin hace suyo el apartamento — una monstera escultural en maceta mate hecha a mano, lista para anclar el rincón que lleva un mes mirando. Envíalo antes de las 2pm y llega hoy a su puerta de Long Island. La planta que se convierte en parte de cómo recordará esta temporada.",
    },
    images: [
      { src: "/products/monstera-mood.jpg", alt: { en: "Monstera Mood sculptural plant in matte pot", es: "Planta Estado Monstera escultural en maceta mate" }, aspect: "4/5" },
    ],
    variants: [
      { id: "petite", label: { en: "Petite", es: "Pequeña" }, priceCents: 20000 },
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 25000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 27500 },
    ],
    tags: ["same-day"],
    occasions: ["sympathy"],
    colorFamily: ["green"],
    active: true,
    seo: {
      title: { en: "Monstera Mood — Diva Flowers", es: "Estado Monstera — Diva Flowers" },
      description: {
        en: "Sculptural monstera plant in a hand-thrown pot. Same-day Long Island delivery.",
        es: "Monstera escultural en maceta artesanal. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-sym-b2-02",
    slug: "natures-cornucopia",
    addedAt: "2026-05-01",
    title: { en: "Nature's Cornucopia", es: "Cornucopia de la Naturaleza" },
    category: "arrangements",
    blurb: {
      en: "Earth-toned blooms and gathered branches for the family that's been holding it together.",
      es: "Flores en tonos tierra y ramas reunidas para la familia que ha estado sosteniéndolo todo.",
    },
    description: {
      en: "For the home where everyone gathers — bronze chrysanthemums, ivory roses, and seasonal branches arranged generous and grounded, the kind of gesture that says we know this week has been long. We deliver across Long Island the same day when you order before 2pm. The arrangement for relatives who don't need words, just presence.",
      es: "Para la casa donde todos se reúnen — crisantemos bronce, rosas marfil y ramas de temporada dispuestas generosas y firmes, el gesto que dice sabemos que la semana ha sido larga. Entregamos por Long Island el mismo día si pides antes de las 2pm. El arreglo para los familiares que no necesitan palabras, solo presencia.",
    },
    images: [
      { src: "/products/natures-cornucopia.jpg", alt: { en: "Nature's Cornucopia sympathy arrangement in earth tones", es: "Arreglo de condolencias Cornucopia de la Naturaleza en tonos tierra" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 11500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 14500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 17500 },
    ],
    tags: ["same-day", "seasonal"],
    occasions: ["thank-you"],
    colorFamily: ["mixed", "white"],
    active: true,
    seasonMonths: [9, 10, 11],
    seo: {
      title: { en: "Nature's Cornucopia — Diva Flowers", es: "Cornucopia de la Naturaleza — Diva Flowers" },
      description: {
        en: "Sympathy arrangement in earth tones with bronze mums. Same-day Long Island delivery.",
        es: "Arreglo de condolencias en tonos tierra con crisantemos bronce. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b2-18",
    slug: "neon-tropic",
    addedAt: "2026-05-01",
    title: { en: "Neon Tropic", es: "Neón Tropical" },
    category: "arrangements",
    blurb: {
      en: "Electric pinks and acid greens for the one who throws the after-party.",
      es: "Rosas eléctricos y verdes ácidos para quien arma la afterparty.",
    },
    description: {
      en: "For the friend who makes the playlist and the rules — neon pink anthurium, lime cymbidium, and electric ginger arranged with the brightness of a club door opening at midnight. Order before 2pm and we'll have it across Long Island today. The arrangement for the one whose group chat is louder than the actual party.",
      es: "Para la amiga que arma la playlist y las reglas — anturio rosa neón, cymbidium lima y jengibre eléctrico dispuestos con el brillo de la puerta de un club abriendo a medianoche. Pídelo antes de las 2pm y llega hoy por Long Island. El arreglo para quien tiene el grupo de chat más ruidoso que la propia fiesta.",
    },
    images: [
      { src: "/products/neon-tropic.jpg", alt: { en: "Neon Tropic arrangement in electric pink and lime", es: "Arreglo Neón Tropical en rosa eléctrico y lima" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 10000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 15000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 20000 },
    ],
    tags: ["staff-pick"],
    occasions: ["thank-you"],
    colorFamily: ["pink", "green", "mixed"],
    active: true,
    seo: {
      title: { en: "Neon Tropic — Diva Flowers", es: "Neón Tropical — Diva Flowers" },
      description: {
        en: "Electric tropical arrangement with neon anthurium and cymbidium. Same-day Long Island delivery.",
        es: "Arreglo tropical eléctrico con anturio neón y cymbidium. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-pla-b2-03",
    slug: "opal-orchid",
    addedAt: "2026-05-01",
    title: { en: "Opal Orchid", es: "Orquídea Ópalo" },
    category: "plants",
    blurb: {
      en: "A double-stem phalaenopsis in opal-tone ceramic for the one who keeps things calm.",
      es: "Phalaenopsis de doble tallo en cerámica ópalo para quien mantiene la calma.",
    },
    description: {
      en: "For the friend whose apartment always feels like the right temperature — a double-stem phalaenopsis orchid in a hand-glazed opal ceramic, the kind of plant that quietly outlasts a season. Send it before 2pm and we'll have it on her Long Island doorstep today. A long, slow gesture for the recipient who plays the long game.",
      es: "Para la amiga cuyo apartamento siempre tiene la temperatura justa — una orquídea phalaenopsis de doble tallo en cerámica ópalo esmaltada a mano, la planta que sobrevive temporadas en silencio. Envíalo antes de las 2pm y llega hoy a su puerta de Long Island. Un gesto largo y pausado para quien juega a largo plazo.",
    },
    images: [
      { src: "/products/opal-orchid.jpg", alt: { en: "Opal Orchid double-stem phalaenopsis in ceramic", es: "Orquídea Ópalo phalaenopsis de doble tallo en cerámica" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 11500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 14500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 18500 },
    ],
    tags: ["staff-pick"],
    occasions: ["birthday", "anniversary", "romance", "congrats", "just-because", "mothers-day", "thinking-of-you"],
    colorFamily: ["white", "pastel"],
    // Retired 2026-08-18: the copy claims a double-stem phalaenopsis but the
    // photo is a mixed rose arrangement and the prices were never real.
    // Superseded by `phalaenopsis-orchid`.
    active: false,
    seo: {
      title: { en: "Opal Orchid — Diva Flowers", es: "Orquídea Ópalo — Diva Flowers" },
      description: {
        en: "Double-stem phalaenopsis orchid in opal ceramic. Same-day Long Island delivery.",
        es: "Orquídea phalaenopsis de doble tallo en cerámica ópalo. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-pla-orc-01",
    slug: "phalaenopsis-orchid",
    addedAt: "2026-08-18",
    title: { en: "Phalaenopsis Orchid", es: "Orquídea Phalaenopsis" },
    category: "plants",
    blurb: {
      en: "A living orchid that blooms for two to three months, not two to three days.",
      es: "Una orquídea viva que florece dos o tres meses, no dos o tres días.",
    },
    description: {
      en: "A phalaenopsis in a white ceramic pot or a moss-topped glass cube, chosen from what's blooming best that morning. Cut flowers give you a week; this gives you eight to twelve weeks of bloom, and then it comes back next year if you let it. Choose one stem or two — the double is the one people notice from the doorway. Colors rotate with what's in: white, soft pink, fuchsia. Order before 2:00 pm for same-day delivery on Long Island. Care card included, and honestly the whole card comes down to: water once a week, never leave it sitting in a saucer.",
      es: "Una phalaenopsis en maceta de cerámica blanca o en cubo de cristal con musgo, elegida entre las que mejor están floreciendo esa mañana. Las flores cortadas te dan una semana; esta te da de ocho a doce semanas de floración, y vuelve el año siguiente si la dejas. Elige un tallo o dos — la doble es la que se nota desde la puerta. Los colores rotan según lo que haya: blanca, rosa suave, fucsia. Pide antes de las 2:00 pm para entrega el mismo día en Long Island. Incluye tarjeta de cuidado, y la tarjeta entera se resume en: riega una vez por semana y nunca la dejes parada en el plato.",
    },
    images: [
      {
        src: "/products/phalaenopsis-white-single.webp",
        alt: {
          en: "White phalaenopsis orchid, single stem, in a square white ceramic pot",
          es: "Orquídea phalaenopsis blanca de un tallo en maceta cuadrada de cerámica blanca",
        },
        aspect: "4/5",
      },
      {
        src: "/products/phalaenopsis-pink-single.webp",
        alt: {
          en: "Soft pink phalaenopsis orchid, single stem, in a fluted white pot",
          es: "Orquídea phalaenopsis rosa suave de un tallo en maceta blanca acanalada",
        },
        aspect: "4/5",
      },
      {
        src: "/products/phalaenopsis-pink-double-glass.webp",
        alt: {
          en: "Soft pink phalaenopsis orchid with two stems in a glass cube topped with moss",
          es: "Orquídea phalaenopsis rosa suave de dos tallos en cubo de cristal con musgo",
        },
        aspect: "4/5",
      },
      {
        src: "/products/phalaenopsis-fuchsia-double.webp",
        alt: {
          en: "Fuchsia phalaenopsis orchid with two stems in a white cylinder pot",
          es: "Orquídea phalaenopsis fucsia de dos tallos en maceta cilíndrica blanca",
        },
        aspect: "4/5",
      },
    ],
    variants: [
      {
        id: "single",
        label: { en: "One stem", es: "Un tallo" },
        priceCents: 6500,
        subtitle: { en: "About 18–24 inches tall", es: "Unas 18–24 pulgadas de alto" },
      },
      {
        id: "double",
        label: { en: "Two stems", es: "Dos tallos" },
        priceCents: 8500,
        subtitle: { en: "Twice the blooms, same care", es: "El doble de flores, el mismo cuidado" },
      },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["birthday", "congrats", "sympathy"],
    colorFamily: ["white", "pink"],
    active: true,
    seo: {
      title: {
        en: "Phalaenopsis Orchid — Same-Day Delivery on Long Island | Diva Flowers",
        es: "Orquídea Phalaenopsis — Entrega el Mismo Día en Long Island | Diva Flowers",
      },
      description: {
        en: "A live phalaenopsis orchid in a white ceramic pot, $65 single stem or $85 double. Blooms for two to three months. Same-day delivery on Long Island.",
        es: "Orquídea phalaenopsis viva en maceta de cerámica blanca, $65 de un tallo u $85 de dos. Florece dos o tres meses. Entrega el mismo día en Long Island.",
      },
    },
  },
  // ─── New catalog imports — Batch 3 (29) ─────────────────
  {
    id: "p-arr-b3-01",
    slug: "paradise-found",
    addedAt: "2026-05-01",
    title: { en: "Paradise Found", es: "Paraíso Encontrado" },
    category: "arrangements",
    blurb: {
      en: "Birds of paradise and orchids for the friend who finally booked the trip.",
      es: "Aves del paraíso y orquídeas para la amiga que por fin reservó el viaje.",
    },
    description: {
      en: "For the one who built the corner of the room they actually want to live in — birds of paradise, cymbidium orchids, and monstera leaves arranged with island weight. The kind of arrangement that says congratulations without needing the word. Order before 2pm and it lands on their Long Island doorstep the same afternoon.",
      es: "Para quien armó el rincón de la casa donde de verdad quiere vivir — aves del paraíso, orquídeas cymbidium y hojas de monstera con peso de isla. El tipo de arreglo que dice felicidades sin tener que decirlo. Pídelo antes de las 2pm y llega a su puerta de Long Island esa misma tarde.",
    },
    images: [
      { src: "/products/paradise-found.jpg", alt: { en: "Paradise Found tropical arrangement with birds of paradise", es: "Arreglo tropical Paraíso Encontrado con aves del paraíso" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 11000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 15000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 20000 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "romance", "mothers-day", "thank-you"],
    colorFamily: ["mixed", "green"],
    active: true,
    seo: {
      title: { en: "Paradise Found — Diva Flowers", es: "Paraíso Encontrado — Diva Flowers" },
      description: {
        en: "Tropical birds of paradise and orchid arrangement. Same-day delivery on Long Island.",
        es: "Arreglo tropical de aves del paraíso y orquídeas. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b3-02",
    slug: "pastel-poetry",
    addedAt: "2026-05-01",
    title: { en: "Pastel Poetry", es: "Poesía en Pastel" },
    category: "bouquets",
    blurb: {
      en: "Soft pastels for the friend who answers your texts at 2am.",
      es: "Pasteles suaves para la amiga que contesta tus mensajes a las 2am.",
    },
    description: {
      en: "For the one who keeps the group chat alive — peach roses, lisianthus, and butter ranunculus tied with linen ribbon. A small gesture that lands bigger than expected, because she's the kind of person who notices. Reserve before 2pm and we'll get it across Long Island before sundown.",
      es: "Para quien mantiene viva la conversación del grupo — rosas durazno, lisianthus y ranúnculos mantequilla atados con cinta de lino. Un gesto pequeño que llega más grande de lo previsto, porque ella es de las que se da cuenta. Reserva antes de las 2pm y lo cruzamos Long Island antes del atardecer.",
    },
    images: [
      { src: "/products/pastel-poetry.jpg", alt: { en: "Pastel Poetry soft pastel bouquet of peach roses and ranunculus", es: "Ramo Poesía en Pastel con rosas durazno y ranúnculos" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 7500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 11000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 15500 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "graduation"],
    colorFamily: ["pastel", "pink"],
    active: true,
    seo: {
      title: { en: "Pastel Poetry — Diva Flowers", es: "Poesía en Pastel — Diva Flowers" },
      description: {
        en: "Soft pastel bouquet with peach roses and ranunculus. Same-day delivery on Long Island.",
        es: "Ramo pastel con rosas durazno y ranúnculos. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b3-03",
    slug: "peach-sunshine",
    addedAt: "2026-05-01",
    title: { en: "Peach Sunshine", es: "Durazno y Sol" },
    category: "bouquets",
    blurb: {
      en: "Peach roses and sunflowers for the birthday that needs no excuse.",
      es: "Rosas durazno y girasoles para el cumpleaños que no necesita excusa.",
    },
    description: {
      en: "For the friend whose laugh you hear before you see her — peach roses, mini sunflowers, and a halo of solidago tied loose so it falls open like the day did. The kind of bouquet that turns the kitchen counter into the party. Order before 2pm for same-day delivery anywhere on Long Island.",
      es: "Para la amiga cuya risa escuchas antes de verla — rosas durazno, mini girasoles y un halo de solidago atado suelto para que se abra como se abrió el día. El ramo que vuelve la cocina la fiesta. Pídelo antes de las 2pm para entrega el mismo día en Long Island.",
    },
    images: [
      { src: "/products/peach-sunshine.jpg", alt: { en: "Peach Sunshine bouquet of peach roses and mini sunflowers", es: "Ramo Durazno y Sol con rosas durazno y mini girasoles" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 7000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 10500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 14500 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "get-well"],
    colorFamily: ["pastel", "mixed"],
    active: true,
    seo: {
      title: { en: "Peach Sunshine — Diva Flowers", es: "Durazno y Sol — Diva Flowers" },
      description: {
        en: "Peach rose and sunflower birthday bouquet. Same-day delivery on Long Island.",
        es: "Ramo de cumpleaños con rosas durazno y girasoles. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b3-04",
    slug: "petal-party",
    addedAt: "2026-05-01",
    title: { en: "Petal Party", es: "Fiesta de Pétalos" },
    category: "bouquets",
    blurb: {
      en: "A loud, bright arrangement for the birthday that earned the cake.",
      es: "Un arreglo fuerte y brillante para el cumple que se ganó el pastel.",
    },
    description: {
      en: "For the one who shows up early and stays late — hot pink roses, gerberas, and ranunculus packed tight in a clear cube vase. No subtlety, all celebration. Reserve before 2pm and we'll set it on her Long Island table before the candles come out.",
      es: "Para quien llega temprano y se queda hasta tarde — rosas fucsia, gerberas y ranúnculos apretados en un cubo de vidrio. Nada de sutileza, todo celebración. Reserva antes de las 2pm y la dejamos en su mesa de Long Island antes de que salgan las velas.",
    },
    images: [
      { src: "/products/petal-party.jpg", alt: { en: "Petal Party bright pink arrangement of roses and gerberas", es: "Arreglo Fiesta de Pétalos con rosas fucsia y gerberas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 7500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 11500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 16000 },
    ],
    addOns: [
      { id: "balloons", label: { en: "Add birthday balloons", es: "Añadir globos de cumpleaños" }, priceCents: 1500 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "new-baby"],
    colorFamily: ["pink", "mixed"],
    active: true,
    seo: {
      title: { en: "Petal Party — Diva Flowers", es: "Fiesta de Pétalos — Diva Flowers" },
      description: {
        en: "Hot pink birthday arrangement with roses and gerberas. Same-day delivery on Long Island.",
        es: "Arreglo de cumpleaños en fucsia con rosas y gerberas. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b3-05",
    slug: "pink-opus",
    addedAt: "2026-05-01",
    title: { en: "Pink Opus", es: "Opus Rosa" },
    category: "arrangements",
    blurb: {
      en: "A monochrome pink composition for the recipient who curates everything.",
      es: "Una composición rosa monocromática para quien todo lo cura con criterio.",
    },
    description: {
      en: "For the one whose home looks like a magazine spread on a Tuesday — pink garden roses, peonies, and sweet pea layered tonally in a footed bowl. Studied, not stiff. Order before 2pm for Long Island same-day delivery and let the room rearrange itself around it.",
      es: "Para quien tiene la casa de revista un martes cualquiera — rosas de jardín, peonías y guisantes de olor en capas tonales sobre un cuenco con base. Estudiado, no rígido. Pídelo antes de las 2pm para entrega el mismo día en Long Island y deja que la sala se reordene a su alrededor.",
    },
    images: [
      { src: "/products/pink-opus.jpg", alt: { en: "Pink Opus monochrome pink arrangement of garden roses and peonies", es: "Arreglo Opus Rosa monocromático con rosas de jardín y peonías" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 15000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 20000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 25000 },
    ],
    tags: ["staff-pick"],
    occasions: ["anniversary", "romance", "mothers-day", "new-baby"],
    colorFamily: ["pink"],
    active: true,
    seo: {
      title: { en: "Pink Opus — Diva Flowers", es: "Opus Rosa — Diva Flowers" },
      description: {
        en: "Monochrome pink arrangement with garden roses and peonies. Same-day delivery on Long Island.",
        es: "Arreglo monocromático rosa con rosas de jardín y peonías. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b3-06",
    slug: "purple-haze",
    addedAt: "2026-05-01",
    title: { en: "Purple Haze", es: "Bruma Púrpura" },
    category: "arrangements",
    blurb: {
      en: "Lavender, lisianthus, and dark dahlia for the friend with the playlist.",
      es: "Lavanda, lisianthus y dalia oscura para la amiga con la playlist.",
    },
    description: {
      en: "For the one who texts you a song instead of a how-are-you — purple lisianthus, dahlias, and trailing lavender wrapped in kraft. A little moody, a lot warm. Reserve before 2pm for same-day Long Island delivery and let it land like a song she didn't know she needed.",
      es: "Para quien te manda una canción en vez de un cómo-estás — lisianthus morado, dalias y lavanda colgante envueltos en kraft. Un poco oscuro, muy cálido. Reserva antes de las 2pm para entrega el mismo día en Long Island y déjalo caer como una canción que no sabía que le hacía falta.",
    },
    images: [
      { src: "/products/purple-haze.jpg", alt: { en: "Purple Haze bouquet with lisianthus dahlia and lavender", es: "Ramo Bruma Púrpura con lisianthus, dalia y lavanda" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 9500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 11000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 15500 },
    ],
    tags: ["same-day"],
    occasions: ["mothers-day"],
    colorFamily: ["mixed", "pink"],
    active: true,
    seo: {
      title: { en: "Purple Haze — Diva Flowers", es: "Bruma Púrpura — Diva Flowers" },
      description: {
        en: "Purple lisianthus dahlia and lavender bouquet. Same-day delivery on Long Island.",
        es: "Ramo morado con lisianthus, dalia y lavanda. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b3-07",
    slug: "rainbow-reverie",
    addedAt: "2026-05-01",
    title: { en: "Rainbow Reverie", es: "Ensueño Arcoíris" },
    category: "arrangements",
    blurb: {
      en: "Every color, on purpose — for the friend who deserves the whole spectrum.",
      es: "Todos los colores, a propósito — para la amiga que merece el espectro entero.",
    },
    description: {
      en: "For the one who refuses to pick a favorite — roses, ranunculus, and snapdragons in every color we cut this morning, gathered loose. The bouquet of someone who lives big. Order before 2pm for same-day delivery anywhere on Long Island.",
      es: "Para quien se niega a tener favorito — rosas, ranúnculos y dragoncillos en todos los colores que cortamos esta mañana, atados sueltos. El ramo de alguien que vive en grande. Pídelo antes de las 2pm para entrega el mismo día en Long Island.",
    },
    images: [
      { src: "/products/rainbow-reverie.jpg", alt: { en: "Rainbow Reverie multicolor bouquet of roses and ranunculus", es: "Ramo Ensueño Arcoíris multicolor con rosas y ranúnculos" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 11000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 15000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 20000 },
    ],
    tags: ["same-day"],
    occasions: ["thank-you"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Rainbow Reverie — Diva Flowers", es: "Ensueño Arcoíris — Diva Flowers" },
      description: {
        en: "Multicolor bouquet of roses ranunculus and snapdragons. Same-day delivery on Long Island.",
        es: "Ramo multicolor con rosas, ranúnculos y dragoncillos. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b3-08",
    slug: "santas-garden",
    addedAt: "2026-05-01",
    title: { en: "Santa's Garden", es: "El Jardín de Santa" },
    category: "arrangements",
    blurb: {
      en: "Red, white, and evergreen for the host who lights up the block.",
      es: "Rojo, blanco y siempreverde para quien enciende la cuadra entera.",
    },
    description: {
      en: "For the one who hangs the wreath the morning after Thanksgiving — red roses, white amaryllis, cedar, and pine cones in a footed vase. Christmas without the cliché. Reserve before 2pm and we'll have it on the Long Island mantle before guests arrive.",
      es: "Para quien cuelga la corona la mañana después de Acción de Gracias — rosas rojas, amaryllis blanco, cedro y piñas sobre un florero con base. Navidad sin lo cliché. Reserva antes de las 2pm y la dejamos en la chimenea de Long Island antes de que lleguen los invitados.",
    },
    images: [
      { src: "/products/santas-garden.jpg", alt: { en: "Santa's Garden Christmas arrangement with red roses and amaryllis", es: "Arreglo navideño El Jardín de Santa con rosas rojas y amaryllis" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 8500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 12500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 17500 },
    ],
    tags: ["seasonal"],
    occasions: [],
    seasonMonths: [11, 12],
    colorFamily: ["red", "green", "white"],
    active: true,
    seo: {
      title: { en: "Santa's Garden — Diva Flowers", es: "El Jardín de Santa — Diva Flowers" },
      description: {
        en: "Christmas arrangement with red roses, amaryllis, and cedar. Same-day delivery on Long Island.",
        es: "Arreglo navideño con rosas rojas, amaryllis y cedro. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b3-09",
    slug: "springbling",
    addedAt: "2026-05-01",
    title: { en: "Springbling", es: "Brillo de Primavera" },
    category: "bouquets",
    blurb: {
      en: "Tulips, ranunculus, and anemones for the first warm day of the year.",
      es: "Tulipanes, ranúnculos y anémonas para el primer día tibio del año.",
    },
    description: {
      en: "For the one who opens every window the moment the sun returns — French tulips, ranunculus, and anemones cut this morning at the farm. The bouquet that announces the season. Order before 2pm for same-day delivery on Long Island and let her kitchen catch up to April.",
      es: "Para quien abre todas las ventanas en cuanto vuelve el sol — tulipanes franceses, ranúnculos y anémonas cortados esta mañana en la finca. El ramo que anuncia la temporada. Pídelo antes de las 2pm para entrega el mismo día en Long Island y deja que su cocina se ponga al día con abril.",
    },
    images: [
      { src: "/products/springbling.jpg", alt: { en: "Springbling spring bouquet with French tulips and anemones", es: "Ramo primaveral Brillo de Primavera con tulipanes y anémonas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 7500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 11000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 15000 },
    ],
    tags: ["seasonal", "same-day"],
    occasions: ["birthday", "graduation"],
    colorFamily: ["pastel", "mixed"],
    active: true,
    seo: {
      title: { en: "Springbling — Diva Flowers", es: "Brillo de Primavera — Diva Flowers" },
      description: {
        en: "Spring bouquet with French tulips, ranunculus, and anemones. Same-day delivery on Long Island.",
        es: "Ramo primaveral con tulipanes franceses, ranúnculos y anémonas. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b3-10",
    slug: "stem-theory",
    addedAt: "2026-05-01",
    title: { en: "Stem Theory", es: "Teoría del Tallo" },
    category: "arrangements",
    blurb: {
      en: "An architectural bouquet for the one who edits everything.",
      es: "Un ramo arquitectónico para quien todo lo edita.",
    },
    description: {
      en: "For the friend whose taste makes you second-guess your own — long-stem calla lilies, white roses, and bear grass tied tall. Restraint as gesture. Reserve before 2pm and we'll get it across Long Island before the dinner she's hosting tonight.",
      es: "Para la amiga cuyo gusto te hace dudar del tuyo — calas de tallo largo, rosas blancas y pasto oso atado alto. La contención como gesto. Reserva antes de las 2pm y lo cruzamos Long Island antes de la cena que está organizando esta noche.",
    },
    images: [
      { src: "/products/stem-theory.jpg", alt: { en: "Stem Theory architectural bouquet of calla lilies and white roses", es: "Ramo arquitectónico Teoría del Tallo con calas y rosas blancas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 9000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 13500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 18500 },
    ],
    tags: ["staff-pick"],
    occasions: ["birthday", "congrats", "get-well"],
    colorFamily: ["white", "green"],
    active: true,
    seo: {
      title: { en: "Stem Theory — Diva Flowers", es: "Teoría del Tallo — Diva Flowers" },
      description: {
        en: "Architectural bouquet of calla lilies and white roses. Same-day delivery on Long Island.",
        es: "Ramo arquitectónico con calas y rosas blancas. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b3-11",
    slug: "sugarplum",
    addedAt: "2026-05-01",
    title: { en: "Sugarplum", es: "Ciruela Dulce" },
    category: "arrangements",
    blurb: {
      en: "Lavender, purple, and a touch of yellow for the hostess who runs the room.",
      es: "Lavanda, morado y un toque de amarillo para la anfitriona que mueve la sala.",
    },
    description: {
      en: "For the one whose table has assigned seating and a soundtrack — lavender roses, blue hyacinth, magenta freesia, yellow roses, and lavender hydrangea in a low, rounded design. Party color, dinner-party scale. Order before 2pm and we'll set it on her Long Island table before the first knock at the door.",
      es: "Para quien tiene la mesa con lugares asignados y banda sonora — rosas lavanda, jacintos azules, fresias magenta, rosas amarillas y hortensia lavanda en un diseño bajo y redondo. Color de fiesta, escala de cena. Pídelo antes de las 2pm y lo dejamos en su mesa de Long Island antes del primer toque en la puerta.",
    },
    images: [
      { src: "/products/sugarplum.jpg", alt: { en: "Sugarplum arrangement with lavender roses, blue hyacinth, magenta freesia and yellow roses", es: "Arreglo Ciruela Dulce con rosas lavanda, jacintos azules, fresias magenta y rosas amarillas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 10000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 15000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 18500 },
    ],
    tags: ["seasonal"],
    occasions: ["birthday", "mothers-day"],
    colorFamily: ["pastel", "mixed"],
    active: true,
    seo: {
      title: { en: "Sugarplum — Diva Flowers", es: "Ciruela Dulce — Diva Flowers" },
      description: {
        en: "Low arrangement in lavender, purple, and yellow. Same-day delivery on Long Island.",
        es: "Arreglo bajo en lavanda, morado y amarillo. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b3-12",
    slug: "sunlit-tropics",
    addedAt: "2026-05-01",
    title: { en: "Sunlit Tropics", es: "Trópico Iluminado" },
    category: "arrangements",
    blurb: {
      en: "Yellow ginger, anthurium, and palm for the friend who holds summer year-round.",
      es: "Jengibre amarillo, anturio y palma para quien lleva el verano todo el año.",
    },
    description: {
      en: "For the one who never quite came back from that trip — yellow ginger, peach anthurium, and fan palm in a tall ceramic. The arrangement that turns a weekday into an island morning. Reserve before 2pm for same-day Long Island delivery and let the kitchen smell warmer than it is.",
      es: "Para quien nunca volvió del todo de aquel viaje — jengibre amarillo, anturio durazno y palma abanico en cerámica alta. El arreglo que convierte un martes en una mañana de isla. Reserva antes de las 2pm para entrega el mismo día en Long Island y deja que la cocina huela más cálida de lo que está.",
    },
    images: [
      { src: "/products/sunlit-tropics.jpg", alt: { en: "Sunlit Tropics arrangement with yellow ginger, anthurium, and palm", es: "Arreglo Trópico Iluminado con jengibre amarillo, anturio y palma" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 10000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 15000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 17500 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "thank-you"],
    colorFamily: ["mixed", "pastel"],
    active: true,
    seo: {
      title: { en: "Sunlit Tropics — Diva Flowers", es: "Trópico Iluminado — Diva Flowers" },
      description: {
        en: "Tropical arrangement with ginger, anthurium, and palm. Same-day delivery on Long Island.",
        es: "Arreglo tropical con jengibre, anturio y palma. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b3-13",
    slug: "sunset-estate",
    addedAt: "2026-05-01",
    title: { en: "Sunset Estate", es: "Hacienda al Atardecer" },
    category: "bouquets",
    blurb: {
      en: "Coral, amber, and cream roses for the anniversary worth the long drive.",
      es: "Coral, ámbar y crema para el aniversario que vale el viaje largo.",
    },
    description: {
      en: "For the couple who learned to slow down on the back porch — coral roses, amber lisianthus, and cream garden roses in a wide footed bowl. Anniversary weight without the obvious red. Reserve before 2pm and it'll be on their Long Island table before the porch lights come on.",
      es: "Para la pareja que aprendió a bajar el ritmo en el porche — rosas coral, lisianthus ámbar y rosas de jardín crema en un cuenco amplio con base. Peso de aniversario sin el rojo obvio. Reserva antes de las 2pm y estará en su mesa de Long Island antes de que se enciendan las luces del porche.",
    },
    images: [
      { src: "/products/sunset-estate.jpg", alt: { en: "Sunset Estate arrangement with coral, amber, and cream roses", es: "Arreglo Hacienda al Atardecer con rosas coral, ámbar y crema" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 10500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 14500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 19500 },
    ],
    addOns: [
      { id: "wine", label: { en: "Add bottle of red wine", es: "Añadir botella de vino tinto" }, priceCents: 4500 },
    ],
    tags: ["staff-pick"],
    occasions: ["get-well", "graduation"],
    colorFamily: ["mixed", "pink"],
    active: true,
    seo: {
      title: { en: "Sunset Estate — Diva Flowers", es: "Hacienda al Atardecer — Diva Flowers" },
      description: {
        en: "Anniversary arrangement in coral, amber, and cream. Same-day delivery on Long Island.",
        es: "Arreglo de aniversario en coral, ámbar y crema. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-gif-b3-14",
    slug: "sunshine-basket",
    addedAt: "2026-05-01",
    title: { en: "Sunshine Basket", es: "Canasta de Sol" },
    category: "gifts",
    blurb: {
      en: "Sunflowers, daisies, and yellow roses for the friend who walked through it.",
      es: "Girasoles, margaritas y rosas amarillas para la amiga que lo cruzó.",
    },
    description: {
      en: "For the one who finally answered the phone laughing again — sunflowers, white daisies, and yellow roses in a woven basket she'll keep using. A get-well, a thank-you, a thinking-of-you, all at once. Order before 2pm for same-day delivery on Long Island.",
      es: "Para quien por fin contestó el teléfono riéndose otra vez — girasoles, margaritas blancas y rosas amarillas en una canasta tejida que va a seguir usando. Un que-te-mejores, un gracias, un pensando-en-ti, todo a la vez. Pídela antes de las 2pm para entrega el mismo día en Long Island.",
    },
    images: [
      { src: "/products/sunshine-basket.jpg", alt: { en: "Sunshine Basket of sunflowers, daisies, and yellow roses", es: "Canasta de Sol con girasoles, margaritas y rosas amarillas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 7500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 10500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 14000 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "congrats", "get-well"],
    colorFamily: ["mixed", "white"],
    active: true,
    seo: {
      title: { en: "Sunshine Basket — Diva Flowers", es: "Canasta de Sol — Diva Flowers" },
      description: {
        en: "Sunflower and yellow rose basket. Same-day delivery on Long Island.",
        es: "Canasta con girasoles y rosas amarillas. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b3-15",
    slug: "talitas-bouquet",
    addedAt: "2026-05-01",
    title: { en: "Talita's Bouquet", es: "El Ramo de Talita" },
    category: "bouquets",
    blurb: {
      en: "Blush roses and white peonies for the small gesture that lands big.",
      es: "Rosas rubor y peonías blancas para el gesto pequeño que llega grande.",
    },
    description: {
      en: "For the one who never asks for anything and quietly does everything — blush roses, white peonies, and trailing eucalyptus tied in soft linen. The bouquet of someone who pays attention. Reserve before 2pm and we'll have it at her Long Island door before she finishes her coffee.",
      es: "Para quien nunca pide nada y hace todo en silencio — rosas rubor, peonías blancas y eucalipto colgante atado en lino suave. El ramo de quien presta atención. Reserva antes de las 2pm y llega a su puerta de Long Island antes de que termine el café.",
    },
    images: [
      { src: "/products/talitas-bouquet.jpg", alt: { en: "Talita's Bouquet with blush roses and white peonies", es: "Ramo de Talita con rosas rubor y peonías blancas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 11000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 15000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 20000 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["romance", "sympathy"],
    colorFamily: ["pink", "white"],
    active: true,
    seo: {
      title: { en: "Talita's Bouquet — Diva Flowers", es: "El Ramo de Talita — Diva Flowers" },
      description: {
        en: "Blush rose and white peony bouquet. Same-day delivery on Long Island.",
        es: "Ramo de rosas rubor y peonías blancas. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b3-16",
    slug: "the-heart-you-hold",
    addedAt: "2026-05-01",
    title: { en: "The Heart You Hold", es: "El Corazón que Llevas" },
    category: "bouquets",
    blurb: {
      en: "Red and burgundy roses for the love that didn't need an occasion.",
      es: "Rosas rojas y borgoña para el amor que no necesitó ocasión.",
    },
    description: {
      en: "For the one you'd send flowers to on a Wednesday — red garden roses, burgundy dahlias, and dark ranunculus tied in velvet. The bouquet for the love that surprises itself. Order before 2pm for same-day delivery on Long Island and let the kitchen counter say what you keep meaning to.",
      es: "Para quien le mandarías flores un miércoles — rosas de jardín rojas, dalias borgoña y ranúnculos oscuros atados en terciopelo. El ramo del amor que se sorprende a sí mismo. Pídelo antes de las 2pm para entrega el mismo día en Long Island y deja que la encimera diga lo que vienes queriendo decir.",
    },
    images: [
      { src: "/products/the-heart-you-hold.jpg", alt: { en: "The Heart You Hold red and burgundy rose bouquet", es: "Ramo El Corazón que Llevas con rosas rojas y borgoña" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 9500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 14000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 19500 },
    ],
    addOns: [
      { id: "chocolates", label: { en: "Add dark chocolate truffles", es: "Añadir trufas de chocolate oscuro" }, priceCents: 3500 },
    ],
    tags: ["staff-pick", "same-day"],
    occasions: ["anniversary", "romance", "just-because", "thinking-of-you"],
    colorFamily: ["red"],
    active: true,
    seo: {
      title: { en: "The Heart You Hold — Diva Flowers", es: "El Corazón que Llevas — Diva Flowers" },
      description: {
        en: "Red and burgundy rose bouquet for romance. Same-day delivery on Long Island.",
        es: "Ramo de rosas rojas y borgoña para el romance. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-sym-b3-17",
    slug: "thorn-grace",
    addedAt: "2026-05-01",
    title: { en: "Thorn & Grace", es: "Espina y Gracia" },
    category: "arrangements",
    blurb: {
      en: "White roses and olive branches for the quiet presence that matters most.",
      es: "Rosas blancas y ramas de olivo para la presencia callada que más importa.",
    },
    description: {
      en: "For the family who needs the room held without words — white garden roses, olive branches, and white lisianthus arranged low in a neutral compote. Sent the way condolence should arrive — early, steady, without performance. Order before 2pm and we'll deliver it across Long Island the same afternoon.",
      es: "Para la familia que necesita que se sostenga el cuarto sin palabras — rosas blancas de jardín, ramas de olivo y lisianthus blanco en compota baja y neutra. Enviado como debe llegar el pésame — temprano, firme, sin teatro. Pídelo antes de las 2pm y lo llevamos por Long Island esa misma tarde.",
    },
    images: [
      { src: "/products/thorn-grace.jpg", alt: { en: "Thorn and Grace sympathy arrangement with white roses and olive branches", es: "Arreglo de pésame Espina y Gracia con rosas blancas y ramas de olivo" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 13000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 18000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 20000 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "mothers-day"],
    colorFamily: ["white", "green"],
    active: true,
    seo: {
      title: { en: "Thorn & Grace — Diva Flowers", es: "Espina y Gracia — Diva Flowers" },
      description: {
        en: "Sympathy arrangement with white roses and olive branches. Same-day delivery on Long Island.",
        es: "Arreglo de pésame con rosas blancas y ramas de olivo. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b3-18",
    slug: "three-dozen-roses-in-vase",
    addedAt: "2026-05-01",
    title: { en: "Three Dozen Roses in Vase", es: "Tres Docenas de Rosas en Florero" },
    category: "bouquets",
    blurb: {
      en: "Thirty-six long-stem roses for the anniversary they'll talk about for years.",
      es: "Treinta y seis rosas de tallo largo para el aniversario del que hablarán por años.",
    },
    description: {
      en: "For the one who knows that some moments deserve a number — thirty-six long-stem red roses, hand-cut, hand-conditioned, set in a tall clear vase. The arrangement of someone who refuses to play it small. Reserve before 2pm and we'll carry it to their Long Island door before they get home.",
      es: "Para quien sabe que ciertos momentos merecen un número — treinta y seis rosas rojas de tallo largo, cortadas y acondicionadas a mano, en un florero alto y transparente. El arreglo de quien se niega a jugar en pequeño. Reserva antes de las 2pm y lo llevamos a su puerta de Long Island antes de que llegue a casa.",
    },
    images: [
      { src: "/products/three-dozen-roses-in-vase.png", alt: { en: "Three dozen long-stem red roses in tall clear vase", es: "Tres docenas de rosas rojas de tallo largo en florero alto" }, aspect: "4/5" },
    ],
    variants: [
      { id: "red", label: { en: "Classic Red", es: "Rojo Clásico" }, priceCents: 27500 },
      { id: "mixed", label: { en: "Mixed Color", es: "Multicolor" }, priceCents: 29500 },
      { id: "premium", label: { en: "Premium Ecuadorian", es: "Premium Ecuatoriana" }, priceCents: 34500 },
    ],
    addOns: [
      { id: "champagne", label: { en: "Add Veuve Clicquot", es: "Añadir Veuve Clicquot" }, priceCents: 8900 },
      { id: "chocolates", label: { en: "Add dark chocolate truffles", es: "Añadir trufas de chocolate oscuro" }, priceCents: 1500 },
    ],
    tags: ["staff-pick"],
    occasions: ["anniversary", "romance", "just-because", "mothers-day", "thinking-of-you"],
    colorFamily: ["red"],
    active: true,
    seo: {
      title: { en: "Three Dozen Roses in Vase — Diva Flowers", es: "Tres Docenas de Rosas en Florero — Diva Flowers" },
      description: {
        en: "36 long-stem red roses in a tall vase. Same-day delivery on Long Island.",
        es: "36 rosas rojas de tallo largo en florero alto. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b3-19",
    slug: "timeless-romance",
    addedAt: "2026-05-01",
    title: { en: "Timeless Romance", es: "Romance Atemporal" },
    category: "bouquets",
    blurb: {
      en: "Cream and blush roses for the anniversary that earned its quiet.",
      es: "Rosas crema y rubor para el aniversario que se ganó su silencio.",
    },
    description: {
      en: "For the couple who learned that love is a long conversation — twenty-four cream and blush roses with garden-cut stems, gathered the way they were on the first one. Reserve before 2pm and we'll have it at their Long Island door before dinner. The flowers for the years they'll keep telling.",
      es: "Para la pareja que aprendió que el amor es una conversación larga — veinticuatro rosas crema y rubor de tallo cortado en jardín, atadas como las del primer aniversario. Reserva antes de las 2pm y llegará a su puerta de Long Island antes de la cena. Las flores de los años que seguirán contando.",
    },
    images: [
      { src: "/products/timeless-romance.jpg", alt: { en: "Timeless Romance cream and blush rose bouquet", es: "Ramo Romance Atemporal de rosas crema y rubor" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 9500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 14500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 21500 },
    ],
    addOns: [
      { id: "champagne", label: { en: "Add Veuve Clicquot", es: "Añadir Veuve Clicquot" }, priceCents: 8900 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["anniversary", "romance", "just-because", "mothers-day", "thinking-of-you"],
    colorFamily: ["pink", "white"],
    active: true,
    seo: {
      title: { en: "Timeless Romance — Diva Flowers", es: "Romance Atemporal — Diva Flowers" },
      description: {
        en: "Cream and blush rose anniversary bouquet. Same-day delivery on Long Island.",
        es: "Ramo aniversario de rosas crema y rubor. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b3-20",
    slug: "tropic-thunder",
    addedAt: "2026-05-01",
    title: { en: "Tropic Thunder", es: "Trueno Tropical" },
    category: "arrangements",
    blurb: {
      en: "Hot pink ginger and red anthurium for the friend who arrives loud.",
      es: "Jengibre fucsia y anturio rojo para la amiga que llega con ruido.",
    },
    description: {
      en: "For the one whose entrance you hear from the parking lot — hot pink ginger, red anthurium, and dark monstera in a footed ceramic. Tropical with volume turned up. Order before 2pm for same-day delivery on Long Island and watch the room reorient.",
      es: "Para quien le escuchas la entrada desde el parking — jengibre fucsia, anturio rojo y monstera oscura en cerámica con base. Tropical con el volumen arriba. Pídelo antes de las 2pm para entrega el mismo día en Long Island y mira cómo se reorienta la sala.",
    },
    images: [
      { src: "/products/tropic-thunder.jpg", alt: { en: "Tropic Thunder bold tropical arrangement with pink ginger and anthurium", es: "Arreglo tropical Trueno Tropical con jengibre fucsia y anturio" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 15000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 20000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 25000 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "mothers-day", "thank-you"],
    colorFamily: ["pink", "red", "mixed"],
    active: true,
    seo: {
      title: { en: "Tropic Thunder — Diva Flowers", es: "Trueno Tropical — Diva Flowers" },
      description: {
        en: "Bold tropical arrangement with ginger and anthurium. Same-day delivery on Long Island.",
        es: "Arreglo tropical intenso con jengibre y anturio. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b3-21",
    slug: "tropical-paradise",
    addedAt: "2026-05-01",
    title: { en: "Tropical Paradise", es: "Paraíso Tropical" },
    category: "arrangements",
    blurb: {
      en: "Orchids, anthurium, and palm for the housewarming that finally feels like home.",
      es: "Orquídeas, anturio y palma para la inauguración que por fin se siente casa.",
    },
    description: {
      en: "For the friend who finally hung the art and bought the rug — white phalaenopsis, peach anthurium, and travelers palm in a ceramic urn. Congratulations in tropical syntax. Reserve before 2pm and we'll set it in the new Long Island living room before the first guest knocks.",
      es: "Para la amiga que por fin colgó los cuadros y compró la alfombra — phalaenopsis blanca, anturio durazno y palma del viajero en urna cerámica. Felicidades en sintaxis tropical. Reserva antes de las 2pm y lo dejamos en la nueva sala de Long Island antes del primer invitado.",
    },
    images: [
      { src: "/products/tropical-paradise.jpg", alt: { en: "Tropical Paradise arrangement with phalaenopsis orchids and anthurium", es: "Arreglo Paraíso Tropical con orquídeas phalaenopsis y anturio" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 15000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 20000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 25000 },
    ],
    tags: ["staff-pick"],
    occasions: ["birthday", "mothers-day", "thank-you"],
    colorFamily: ["white", "pastel", "green"],
    active: true,
    seo: {
      title: { en: "Tropical Paradise — Diva Flowers", es: "Paraíso Tropical — Diva Flowers" },
      description: {
        en: "Tropical arrangement with phalaenopsis and anthurium. Same-day delivery on Long Island.",
        es: "Arreglo tropical con phalaenopsis y anturio. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b3-22",
    slug: "two-dozen-roses-in-vase",
    addedAt: "2026-05-01",
    title: { en: "Two Dozen Roses in Vase", es: "Dos Docenas de Rosas en Florero" },
    category: "bouquets",
    blurb: {
      en: "Twenty-four long-stem red roses for the anniversary that doesn't need explaining.",
      es: "Veinticuatro rosas rojas de tallo largo para el aniversario que no se explica.",
    },
    description: {
      en: "For the one who knows the gesture is the message — twenty-four long-stem red roses, conditioned overnight, set in a clear cylinder. The classic, done right. Order before 2pm for same-day delivery on Long Island and let the front door do the talking.",
      es: "Para quien sabe que el gesto es el mensaje — veinticuatro rosas rojas de tallo largo, acondicionadas la noche anterior, en cilindro transparente. El clásico, bien hecho. Pídelas antes de las 2pm para entrega el mismo día en Long Island y deja que la puerta hable por ti.",
    },
    images: [
      { src: "/products/two-dozen-roses-in-vase.png", alt: { en: "Two dozen long-stem red roses in clear cylinder vase", es: "Dos docenas de rosas rojas de tallo largo en florero cilíndrico" }, aspect: "4/5" },
    ],
    variants: [
      { id: "red", label: { en: "Classic Red", es: "Rojo Clásico" }, priceCents: 18500 },
      { id: "mixed", label: { en: "Mixed Color", es: "Multicolor" }, priceCents: 19500 },
      { id: "premium", label: { en: "Premium Ecuadorian", es: "Premium Ecuatoriana" }, priceCents: 24500 },
    ],
    addOns: [
      { id: "champagne", label: { en: "Add Veuve Clicquot", es: "Añadir Veuve Clicquot" }, priceCents: 8900 },
      { id: "chocolates", label: { en: "Add dark chocolate truffles", es: "Añadir trufas de chocolate oscuro" }, priceCents: 1500 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["anniversary", "romance", "just-because", "mothers-day", "thinking-of-you"],
    colorFamily: ["red"],
    active: true,
    seo: {
      title: { en: "Two Dozen Roses in Vase — Diva Flowers", es: "Dos Docenas de Rosas en Florero — Diva Flowers" },
      description: {
        en: "24 long-stem red roses in a clear vase. Same-day delivery on Long Island.",
        es: "24 rosas rojas de tallo largo en florero transparente. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b3-23",
    slug: "under-the-mistletoe",
    addedAt: "2026-05-01",
    title: { en: "Under the Mistletoe", es: "Bajo el Muérdago" },
    category: "arrangements",
    blurb: {
      en: "Red roses, cedar, and mistletoe for the kiss the holidays earned.",
      es: "Rosas rojas, cedro y muérdago para el beso que se ganó la temporada.",
    },
    description: {
      en: "For the couple who turn the kitchen island into a slow dance floor in December — red roses, cedar, eucalyptus, and a sprig of real mistletoe in a ceramic bowl. The arrangement that makes the doorway worth pausing under. Reserve before 2pm for same-day Long Island delivery.",
      es: "Para la pareja que convierte la isla de la cocina en pista de baile lento en diciembre — rosas rojas, cedro, eucalipto y una rama de muérdago real en cuenco de cerámica. El arreglo que hace que valga la pena detenerse en la puerta. Reserva antes de las 2pm para entrega el mismo día en Long Island.",
    },
    images: [
      { src: "/products/under-the-mistletoe.jpg", alt: { en: "Under the Mistletoe holiday arrangement with red roses and cedar", es: "Arreglo navideño Bajo el Muérdago con rosas rojas y cedro" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 10000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 12500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 17500 },
    ],
    tags: ["seasonal", "same-day"],
    occasions: [],
    seasonMonths: [11, 12],
    colorFamily: ["red", "green"],
    active: true,
    seo: {
      title: { en: "Under the Mistletoe — Diva Flowers", es: "Bajo el Muérdago — Diva Flowers" },
      description: {
        en: "Holiday arrangement with red roses, cedar, and mistletoe. Same-day delivery on Long Island.",
        es: "Arreglo navideño con rosas rojas, cedro y muérdago. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b3-24",
    slug: "velvet-garden",
    addedAt: "2026-05-01",
    title: { en: "Velvet Garden", es: "Jardín de Terciopelo" },
    category: "arrangements",
    blurb: {
      en: "Burgundy dahlias and dark roses for the romance that runs deep.",
      es: "Dalias borgoña y rosas oscuras para el romance que corre hondo.",
    },
    description: {
      en: "For the one who reads in the dark and means it — burgundy dahlias, black baccara roses, and plum lisianthus arranged low in a footed bronze. Romance with weight. Order before 2pm and we'll have it on their Long Island bedside before evening.",
      es: "Para quien lee en la penumbra y lo dice de verdad — dalias borgoña, rosas black baccara y lisianthus ciruela en compota baja de bronce. Romance con peso. Pídelo antes de las 2pm y estará en su mesa de noche de Long Island antes del anochecer.",
    },
    images: [
      { src: "/products/velvet-garden.jpg", alt: { en: "Velvet Garden arrangement with burgundy dahlias and dark roses", es: "Arreglo Jardín de Terciopelo con dalias borgoña y rosas oscuras" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 9500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 14000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 19000 },
    ],
    tags: ["staff-pick"],
    occasions: ["birthday", "mothers-day"],
    colorFamily: ["red", "mixed"],
    active: true,
    seo: {
      title: { en: "Velvet Garden — Diva Flowers", es: "Jardín de Terciopelo — Diva Flowers" },
      description: {
        en: "Romantic arrangement with burgundy dahlias and dark roses. Same-day delivery on Long Island.",
        es: "Arreglo romántico con dalias borgoña y rosas oscuras. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b3-25",
    slug: "vibrant-vibes",
    addedAt: "2026-05-01",
    title: { en: "Vibrant Vibes", es: "Vibras Vibrantes" },
    category: "arrangements",
    blurb: {
      en: "Hot color, no apology — for the friend who took the leap.",
      es: "Color fuerte, sin disculpa — para la amiga que se lanzó.",
    },
    description: {
      en: "For the one who quit the job, signed the lease, said the thing — fuchsia roses, orange ranunculus, and yellow craspedia tied loud. Congratulations as a color story. Reserve before 2pm and we'll get it across Long Island before the celebration drinks.",
      es: "Para quien renunció, firmó el contrato, dijo lo que tenía que decir — rosas fucsia, ranúnculos naranja y craspedia amarilla atados fuerte. Felicidades como historia de color. Reserva antes de las 2pm y lo cruzamos Long Island antes de los tragos de celebración.",
    },
    images: [
      { src: "/products/vibrant-vibes.jpg", alt: { en: "Vibrant Vibes bold bouquet with fuchsia roses and orange ranunculus", es: "Ramo Vibras Vibrantes con rosas fucsia y ranúnculos naranja" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 9500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 11000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 15500 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "congrats", "get-well"],
    colorFamily: ["pink", "mixed"],
    active: true,
    seo: {
      title: { en: "Vibrant Vibes — Diva Flowers", es: "Vibras Vibrantes — Diva Flowers" },
      description: {
        en: "Bold bouquet with fuchsia roses and orange ranunculus. Same-day delivery on Long Island.",
        es: "Ramo intenso con rosas fucsia y ranúnculos naranja. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b3-26",
    slug: "viva-maky",
    addedAt: "2026-05-01",
    title: { en: "Viva Maky", es: "Viva Maky" },
    category: "arrangements",
    blurb: {
      en: "The designer's bold statement piece — color, scale, and signature.",
      es: "La pieza firma de la diseñadora — color, escala y carácter.",
    },
    description: {
      en: "For the one who wants the room to know — Maky's signature mix of garden roses, dahlias, and seasonal accents in a footed compote, designed wide and unrepeated. The arrangement that turns the entryway into the headline. Reserve before 2pm and we'll deliver it across Long Island before guests arrive.",
      es: "Para quien quiere que la sala se entere — la mezcla firma de Maky con rosas de jardín, dalias y acentos de temporada en compota con base, diseñada ancha y sin repetirse. El arreglo que vuelve el recibidor el titular. Reserva antes de las 2pm y lo entregamos por Long Island antes de que lleguen los invitados.",
    },
    images: [
      { src: "/products/viva-maky.jpg", alt: { en: "Viva Maky designer signature arrangement with garden roses and dahlias", es: "Arreglo firma de diseñadora Viva Maky con rosas de jardín y dalias" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Designer Standard", es: "Diseñadora Estándar" }, priceCents: 12500 },
      { id: "grand", label: { en: "Designer Grand", es: "Diseñadora Grande" }, priceCents: 17500 },
      { id: "diva", label: { en: "Designer Diva", es: "Diseñadora Diva" }, priceCents: 24500 },
    ],
    tags: ["staff-pick"],
    occasions: ["birthday", "mothers-day"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Viva Maky — Diva Flowers", es: "Viva Maky — Diva Flowers" },
      description: {
        en: "Designer's choice arrangement by Maky. Same-day delivery on Long Island.",
        es: "Arreglo de la elección de la diseñadora Maky. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b3-27",
    slug: "whispers-of-spring",
    addedAt: "2026-05-01",
    title: { en: "Whispers of Spring", es: "Susurros de Primavera" },
    category: "arrangements",
    blurb: {
      en: "Hyacinth, tulips, and lily of the valley for the first warm Saturday.",
      es: "Jacintos, tulipanes y lirios del valle para el primer sábado tibio.",
    },
    description: {
      en: "For the one who keeps the windows cracked through March — pale hyacinth, French tulips, and lily of the valley tied in raffia. The bouquet of someone who notices the season turning before anyone else. Order before 2pm for same-day delivery on Long Island.",
      es: "Para quien mantiene las ventanas entreabiertas hasta marzo — jacintos pálidos, tulipanes franceses y lirios del valle atados con rafia. El ramo de quien nota el cambio de estación antes que nadie. Pídelo antes de las 2pm para entrega el mismo día en Long Island.",
    },
    images: [
      { src: "/products/whispers-of-spring.jpg", alt: { en: "Whispers of Spring bouquet with hyacinth and French tulips", es: "Ramo Susurros de Primavera con jacintos y tulipanes franceses" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 7500 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 11000 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 15000 },
    ],
    tags: ["seasonal", "same-day"],
    occasions: ["get-well", "new-baby"],
    colorFamily: ["pastel", "white"],
    active: true,
    seo: {
      title: { en: "Whispers of Spring — Diva Flowers", es: "Susurros de Primavera — Diva Flowers" },
      description: {
        en: "Spring bouquet with hyacinth and French tulips. Same-day delivery on Long Island.",
        es: "Ramo primaveral con jacintos y tulipanes franceses. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-b3-28",
    slug: "wildflower-meadow",
    addedAt: "2026-05-01",
    title: { en: "Wildflower Meadow", es: "Pradera Silvestre" },
    category: "bouquets",
    blurb: {
      en: "Loose meadow stems for the friend who walks the long way home.",
      es: "Tallos sueltos de pradera para la amiga que toma el camino largo a casa.",
    },
    description: {
      en: "For the one who pulls over for the side-of-the-road blooms — cosmos, queen anne's lace, daisies, and seasonal field stems gathered loose like you cut them yourself. A small gesture that lands like a Sunday morning. Order before 2pm for same-day delivery on Long Island.",
      es: "Para quien se para a recoger las flores del borde del camino — cosmos, encaje de la reina, margaritas y tallos de campo de temporada atados sueltos como si los cortara ella. Un gesto pequeño que llega como una mañana de domingo. Pídelo antes de las 2pm para entrega el mismo día en Long Island.",
    },
    images: [
      { src: "/products/wildflower-meadow.jpg", alt: { en: "Wildflower Meadow loose bouquet with cosmos and queen anne's lace", es: "Ramo Pradera Silvestre suelto con cosmos y encaje de la reina" }, aspect: "4/5" },
    ],
    variants: [
      { id: "petite", label: { en: "Petite", es: "Pequeño" }, priceCents: 8500 },
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 10000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 13500 },
    ],
    tags: ["same-day", "seasonal"],
    occasions: ["birthday", "mothers-day", "thinking-of-you"],
    colorFamily: ["mixed", "pastel"],
    active: true,
    seo: {
      title: { en: "Wildflower Meadow — Diva Flowers", es: "Pradera Silvestre — Diva Flowers" },
      description: {
        en: "Loose meadow bouquet with cosmos and daisies. Same-day delivery on Long Island.",
        es: "Ramo suelto de pradera con cosmos y margaritas. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b3-29",
    slug: "winter-moss",
    addedAt: "2026-05-01",
    title: { en: "Winter Moss", es: "Musgo de Invierno" },
    category: "arrangements",
    blurb: {
      en: "Cedar, moss, and white amaryllis for the host who keeps it quiet.",
      es: "Cedro, musgo y amaryllis blanco para el anfitrión que va sin ruido.",
    },
    description: {
      en: "For the one whose holiday is cashmere and a fire, not tinsel — cedar, reindeer moss, white amaryllis, and seeded eucalyptus in a stoneware bowl. Seasonal without the sparkle. Reserve before 2pm and we'll set it on their Long Island table before the fire is lit.",
      es: "Para quien la temporada es cachemir y chimenea, no oropel — cedro, musgo de reno, amaryllis blanco y eucalipto con semilla en cuenco de gres. De temporada sin el brillo. Reserva antes de las 2pm y lo dejamos en su mesa de Long Island antes de que se encienda el fuego.",
    },
    images: [
      { src: "/products/winter-moss.jpg", alt: { en: "Winter Moss arrangement with cedar, moss, and white amaryllis", es: "Arreglo Musgo de Invierno con cedro, musgo y amaryllis blanco" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 10000 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 13500 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 18000 },
    ],
    tags: ["seasonal", "staff-pick"],
    occasions: ["thank-you"],
    colorFamily: ["green", "white"],
    active: true,
    seo: {
      title: { en: "Winter Moss — Diva Flowers", es: "Musgo de Invierno — Diva Flowers" },
      description: {
        en: "Quiet winter arrangement with cedar, moss, and amaryllis. Same-day delivery on Long Island.",
        es: "Arreglo invernal sereno con cedro, musgo y amaryllis. Entrega el mismo día en Long Island.",
      },
    },
  },
  // ─── Shot in the studio 2026-09-03 ─────────────────
  {
    id: "p-arr-b4-01",
    slug: "soft-landing",
    addedAt: "2026-09-03",
    title: { en: "Soft Landing", es: "Aterrizaje Suave" },
    category: "arrangements",
    blurb: {
      en: "White hydrangea, blush roses, and cymbidium orchids, built low and round for a table people sit around.",
      es: "Hortensias blancas, rosas blush y orquídeas cymbidium, bajo y redondo para una mesa donde la gente se sienta.",
    },
    description: {
      en: "For the friend who has had a long week and would never say so — white hydrangea packed close, blush roses, pink cymbidium orchids, lavender lisianthus, and green viburnum, built low and round in a clear glass bowl so it clears a coffee table and never blocks a conversation. Pastel without turning sweet: the white hydrangea carries the light, the lavender lisianthus keeps it from reading like a nursery, and the cymbidium orchids are the detail people lean in for. It lands at the door and reads again from across the room, which is the whole point of sending flowers instead of a text. Order before 2:00 pm and it goes out today across Long Island, built to the photo in the same palette with whatever came in freshest that morning.",
      es: "Para la amiga que tuvo una semana larga y jamás lo diría — hortensias blancas bien juntas, rosas blush, orquídeas cymbidium rosadas, lisianthus lavanda y viburnum verde, armado bajo y redondo en un cuenco de vidrio transparente para que quepa en una mesa de centro y no tape la conversación. Pastel sin volverse dulzón: la hortensia blanca lleva la luz, el lisianthus lavanda evita que parezca cuarto de bebé, y las orquídeas cymbidium son el detalle por el que la gente se acerca. Llega en la puerta y se vuelve a leer desde el otro lado del cuarto, que es justamente para lo que uno manda flores en vez de un mensaje. Pídelo antes de las 2:00 pm y sale hoy mismo por Long Island, armado como la foto en la misma paleta con lo que haya entrado más fresco esa mañana.",
    },
    images: [
      {
        src: "/products/soft-landing.jpg",
        alt: {
          en: "Low round arrangement of white hydrangea, blush roses, pink cymbidium orchids, and lavender lisianthus in a clear glass bowl",
          es: "Arreglo bajo y redondo de hortensias blancas, rosas blush, orquídeas cymbidium rosadas y lisianthus lavanda en cuenco de vidrio transparente",
        },
        aspect: "4/5",
      },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 9000 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["anniversary", "congrats", "just-because", "get-well", "new-baby", "thinking-of-you"],
    colorFamily: ["white", "pink", "pastel"],
    active: true,
    seo: {
      title: { en: "Soft Landing — Diva Flowers", es: "Aterrizaje Suave — Diva Flowers" },
      description: {
        en: "Low round arrangement of white hydrangea, blush roses, and cymbidium orchids in clear glass. Same-day delivery on Long Island.",
        es: "Arreglo bajo y redondo de hortensias blancas, rosas blush y orquídeas cymbidium en vidrio transparente. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b4-02",
    slug: "chantilly-cream",
    addedAt: "2026-09-03",
    title: { en: "Chantilly Cream", es: "Crema Chantilly" },
    category: "arrangements",
    blurb: {
      en: "Butter-cream garden roses and cymbidium orchids, packed close with green hydrangea.",
      es: "Rosas de jardín color mantequilla y orquídeas cymbidium, bien juntas con hortensia verde.",
    },
    description: {
      en: "For the one who sets the table properly even on a Wednesday — cream and butter garden roses opened wide, blush cymbidium orchids, white spray roses, green hydrangea, pink stock, and lisianthus, gathered close in a low glass bowl with eucalyptus spilling over one side. It is the arrangement that reads expensive without announcing it: no bright color, nothing spiky, just layers of cream and green that hold their shape for the better part of a week. Send it for the promotion, the dinner party, the apology that deserves more than a text. Order before 2:00 pm and it goes out today across Long Island, built to the photo in the same palette with whatever came in freshest that morning.",
      es: "Para quien pone bien la mesa hasta un miércoles — rosas de jardín crema y mantequilla abiertas de par en par, orquídeas cymbidium blush, mini-rosas blancas, hortensia verde, alhelí rosado y lisianthus, reunidas en un cuenco bajo de vidrio con eucalipto cayendo por un costado. Es el arreglo que se ve caro sin anunciarlo: nada de color estridente, nada puntiagudo, solo capas de crema y verde que aguantan la forma casi una semana. Mándalo por el ascenso, por la cena, por la disculpa que merece más que un mensaje. Pídelo antes de las 2:00 pm y sale hoy mismo por Long Island, armado como la foto en la misma paleta con lo que haya entrado más fresco esa mañana.",
    },
    images: [
      {
        src: "/products/chantilly-cream.jpg",
        alt: {
          en: "Low arrangement of cream garden roses, blush cymbidium orchids, and green hydrangea in a glass bowl",
          es: "Arreglo bajo de rosas de jardín crema, orquídeas cymbidium blush y hortensia verde en cuenco de vidrio",
        },
        aspect: "4/5",
      },
      {
        src: "/products/chantilly-cream-2.jpg",
        alt: {
          en: "Chantilly Cream arrangement seen from above, cream garden roses and cymbidium orchids",
          es: "Arreglo Crema Chantilly visto desde arriba, rosas de jardín crema y orquídeas cymbidium",
        },
        aspect: "4/5",
      },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 12000 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["birthday", "anniversary", "congrats", "just-because", "get-well", "new-baby", "thinking-of-you"],
    colorFamily: ["white", "green", "pastel"],
    active: true,
    seo: {
      title: { en: "Chantilly Cream — Diva Flowers", es: "Crema Chantilly — Diva Flowers" },
      description: {
        en: "Cream garden roses, cymbidium orchids, and green hydrangea in a low glass bowl. Same-day delivery on Long Island.",
        es: "Rosas de jardín crema, orquídeas cymbidium y hortensia verde en cuenco bajo de vidrio. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b4-03",
    slug: "rose-quartz",
    addedAt: "2026-09-03",
    title: { en: "Rose Quartz", es: "Cuarzo Rosa" },
    category: "arrangements",
    blurb: {
      en: "White lilies and mauve roses over antique-pink hydrangea — the quiet one that still fills a room.",
      es: "Lirios blancos y rosas malva sobre hortensia rosa antiguo — el discreto que igual llena el cuarto.",
    },
    description: {
      en: "For the one who reads the room before speaking — white lilies opening over mauve and cream garden roses, antique-pink hydrangea, white stock, calla lilies, and lavender lisianthus, with lily grass arching above the whole thing. Half the lilies arrive closed on purpose: they open across the week, so the arrangement is still becoming something on day five. The mauve keeps it out of nursery territory and the white stock brings the scent. Send it for the birthday that matters, the thank-you that has weight, the get-well that should not look cheerful. Order before 2:00 pm and it goes out today across Long Island, built to the photo in the same palette with whatever came in freshest that morning.",
      es: "Para quien lee el cuarto antes de hablar — lirios blancos abriéndose sobre rosas de jardín malva y crema, hortensia rosa antiguo, alhelí blanco, callas y lisianthus lavanda, con lily grass arqueada por encima de todo. La mitad de los lirios llegan cerrados a propósito: abren a lo largo de la semana, así que al quinto día el arreglo todavía se está convirtiendo en algo. El malva lo saca del terreno de cuarto de bebé y el alhelí pone el aroma. Mándalo por el cumpleaños que importa, el gracias que pesa, el mejórate que no debería verse alegre. Pídelo antes de las 2:00 pm y sale hoy mismo por Long Island, armado como la foto en la misma paleta con lo que haya entrado más fresco esa mañana.",
    },
    images: [
      {
        src: "/products/rose-quartz.jpg",
        alt: {
          en: "Arrangement of white lilies, mauve roses, and antique-pink hydrangea in a clear glass bowl",
          es: "Arreglo de lirios blancos, rosas malva y hortensia rosa antiguo en cuenco de vidrio transparente",
        },
        aspect: "4/5",
      },
      {
        src: "/products/rose-quartz-2.jpg",
        alt: {
          en: "Rose Quartz arrangement from above, white lily open over pink hydrangea and mauve roses",
          es: "Arreglo Cuarzo Rosa desde arriba, lirio blanco abierto sobre hortensia rosada y rosas malva",
        },
        aspect: "4/5",
      },
      {
        src: "/products/rose-quartz-3.jpg",
        alt: {
          en: "Rose Quartz arrangement in a green ceramic cylinder with lilies, garden roses, and pink hydrangea",
          es: "Arreglo Cuarzo Rosa en cilindro de cerámica verde con lirios, rosas de jardín y hortensia rosada",
        },
        aspect: "4/5",
      },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 12500 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["birthday", "anniversary", "get-well", "thank-you", "thinking-of-you", "just-because"],
    colorFamily: ["pink", "white", "pastel"],
    active: true,
    seo: {
      title: { en: "Rose Quartz — Diva Flowers", es: "Cuarzo Rosa — Diva Flowers" },
      description: {
        en: "White lilies, mauve garden roses, and antique-pink hydrangea, built low in glass. Same-day delivery on Long Island.",
        es: "Lirios blancos, rosas de jardín malva y hortensia rosa antiguo, armado bajo en vidrio. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b4-04",
    slug: "pink-persuasion",
    addedAt: "2026-09-03",
    title: { en: "Pink Persuasion", es: "Persuasión Rosa" },
    category: "arrangements",
    blurb: {
      en: "Hot pink roses against green hydrangea in a deep green cylinder — colour with a spine.",
      es: "Rosas fucsia contra hortensia verde en cilindro verde profundo — color con carácter.",
    },
    description: {
      en: "For the friend who never needed the volume turned down — hot pink roses at full open, blush and cream spray roses, pink lisianthus, and green hydrangea packed tight in a deep green ceramic cylinder. The green is doing the work here: it keeps the fuchsia from going sweet and gives the whole thing a hedge-clipped, deliberate edge. Compact enough for a desk or a nightstand, loud enough that nobody has to ask who sent it. Send it for the birthday, the new job, the Tuesday that needed rescuing. Order before 2:00 pm and it goes out today across Long Island, built to the photo in the same palette with whatever came in freshest that morning.",
      es: "Para la amiga que nunca necesitó que le bajaran el volumen — rosas fucsia bien abiertas, mini-rosas blush y crema, lisianthus rosado y hortensia verde apretadas en un cilindro de cerámica verde profundo. El verde es el que hace el trabajo: evita que el fucsia se vuelva dulzón y le da al conjunto un filo recortado, deliberado. Compacto para un escritorio o una mesa de noche, y lo bastante fuerte para que nadie tenga que preguntar quién lo mandó. Mándalo por el cumpleaños, por el trabajo nuevo, por el martes que había que rescatar. Pídelo antes de las 2:00 pm y sale hoy mismo por Long Island, armado como la foto en la misma paleta con lo que haya entrado más fresco esa mañana.",
    },
    images: [
      {
        src: "/products/pink-persuasion.jpg",
        alt: {
          en: "Hot pink roses and green hydrangea in a deep green ceramic cylinder",
          es: "Rosas fucsia y hortensia verde en cilindro de cerámica verde profundo",
        },
        aspect: "4/5",
      },
      {
        src: "/products/pink-persuasion-2.jpg",
        alt: {
          en: "Pink Persuasion arrangement seen at a distance on a studio surface",
          es: "Arreglo Persuasión Rosa visto a distancia sobre una superficie de estudio",
        },
        aspect: "4/5",
      },
      {
        src: "/products/pink-persuasion-3.jpg",
        alt: {
          en: "Pink Persuasion from above, hot pink roses ringed with spray roses and lisianthus",
          es: "Persuasión Rosa desde arriba, rosas fucsia rodeadas de mini-rosas y lisianthus",
        },
        aspect: "4/5",
      },
      {
        src: "/products/pink-persuasion-4.jpg",
        alt: {
          en: "Overhead view of the Pink Persuasion dome of pink roses and green hydrangea",
          es: "Vista cenital de la cúpula de rosas rosadas y hortensia verde de Persuasión Rosa",
        },
        aspect: "4/5",
      },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 11000 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["birthday", "just-because", "thinking-of-you"],
    colorFamily: ["pink", "green", "mixed"],
    active: true,
    seo: {
      title: { en: "Pink Persuasion — Diva Flowers", es: "Persuasión Rosa — Diva Flowers" },
      description: {
        en: "Hot pink roses with green hydrangea in a deep green ceramic cylinder. Same-day delivery on Long Island.",
        es: "Rosas fucsia con hortensia verde en cilindro de cerámica verde profundo. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-b4-05",
    slug: "cotton-candy",
    addedAt: "2026-09-03",
    title: { en: "Cotton Candy", es: "Algodón de Azúcar" },
    category: "arrangements",
    blurb: {
      en: "Fuchsia and peach roses in a cloud of baby's breath and blush lisianthus.",
      es: "Rosas fucsia y durazno en una nube de paniculata y lisianthus blush.",
    },
    description: {
      en: "For the one who still gets excited about her own birthday — fuchsia roses, peach and cream roses, blush lisianthus, and a cymbidium orchid tucked at the back, all of it drifting in baby's breath and variegated pittosporum. It is the sweetest thing we build and it is unapologetic about it: pink on pink on pink, held low and round so it sits on a kitchen island without anyone moving it. Send it for the birthday, the new baby, the friend who is having a week. Order before 2:00 pm and it goes out today across Long Island, built to the photo in the same palette with whatever came in freshest that morning.",
      es: "Para la que todavía se emociona con su propio cumpleaños — rosas fucsia, rosas durazno y crema, lisianthus blush y una orquídea cymbidium metida al fondo, todo flotando en paniculata y pittosporum variegado. Es lo más dulce que armamos y no pide perdón por serlo: rosado sobre rosado sobre rosado, bajo y redondo para que se quede en la isla de la cocina sin que nadie lo mueva. Mándalo por el cumpleaños, por el bebé nuevo, por la amiga que está teniendo una semana. Pídelo antes de las 2:00 pm y sale hoy mismo por Long Island, armado como la foto en la misma paleta con lo que haya entrado más fresco esa mañana.",
    },
    images: [
      {
        src: "/products/cotton-candy.jpg",
        alt: {
          en: "Fuchsia and peach roses with baby's breath and blush lisianthus in a low bowl",
          es: "Rosas fucsia y durazno con paniculata y lisianthus blush en cuenco bajo",
        },
        aspect: "4/5",
      },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 11500 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["birthday", "congrats", "just-because", "get-well"],
    colorFamily: ["pink", "mixed", "pastel"],
    active: true,
    seo: {
      title: { en: "Cotton Candy — Diva Flowers", es: "Algodón de Azúcar — Diva Flowers" },
      description: {
        en: "Fuchsia and peach roses with baby's breath and blush lisianthus. Same-day delivery on Long Island.",
        es: "Rosas fucsia y durazno con paniculata y lisianthus blush. Entrega el mismo día en Long Island.",
      },
    },
  },
  // ─── Studio shoot 2026-09-06 ─────────────────
  {
    id: "p-bou-royal-01",
    slug: "birthday-queen",
    addedAt: "2026-09-06",
    title: { en: "Birthday Queen", es: "Reina de Cumpleaños" },
    category: "bouquets",
    blurb: {
      en: "Sixty roses in pink, fuchsia and lavender, hand-tied with a crown, gold butterflies and a Happy Birthday topper.",
      es: "Sesenta rosas en rosa, fucsia y lavanda, atadas a mano con corona, mariposas doradas y topper de Happy Birthday.",
    },
    description: {
      en: "For the birthday that deserves an entrance — sixty roses in every shade of pink, fuchsia, lavender and red, built into a full round dome and hand-wrapped in shimmering gold mesh and blush paper, finished in a pink keepsake box with a satin ribbon. We top it with gold filigree butterflies, a little crown, and a Happy Birthday pick, so it announces itself before the card is opened. This is the one you send when sixty roses is the message: the milestone birthday, the grand gesture, the person who is used to being celebrated properly. Made to order on Long Island; reserve at least a day ahead so we can source sixty roses at their peak and build it the morning it ships.",
      es: "Para el cumpleaños que merece una entrada — sesenta rosas en todos los tonos de rosa, fucsia, lavanda y rojo, armadas en un domo redondo y envueltas a mano en malla dorada brillante y papel blush, rematadas en una caja rosa de recuerdo con lazo de satén. Le ponemos mariposas doradas en filigrana, una corona y un pick de Happy Birthday, para que se anuncie solo antes de abrir la tarjeta. Este es el que mandas cuando el mensaje son sesenta rosas: el cumpleaños importante, el gesto en grande, la persona acostumbrada a que la celebren como se debe. Hecho por encargo en Long Island; reserva con al menos un día para conseguir las sesenta rosas en su punto y armarlo la mañana del envío.",
    },
    images: [
      { src: "/products/birthday-queen.jpg", alt: { en: "Sixty-rose birthday bouquet in pink and fuchsia with gold butterflies and a Happy Birthday topper in a pink box", es: "Ramo de sesenta rosas en rosa y fucsia con mariposas doradas y topper de Happy Birthday en caja rosa" }, aspect: "4/5" },
      { src: "/products/birthday-queen-2.jpg", alt: { en: "Overhead view of the sixty-rose dome with gold butterflies", es: "Vista cenital del domo de sesenta rosas con mariposas doradas" }, aspect: "4/5" },
      { src: "/products/birthday-queen-3.jpg", alt: { en: "Birthday Queen rose bouquet seen from above", es: "Ramo Reina de Cumpleaños visto desde arriba" }, aspect: "4/5" },
      { src: "/products/birthday-queen-4.jpg", alt: { en: "Birthday Queen bouquet in its pink box with red ribbon", es: "Ramo Reina de Cumpleaños en su caja rosa con lazo rojo" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Sixty roses", es: "Sesenta rosas" }, priceCents: 35000 },
    ],
    tags: ["staff-pick"],
    occasions: ["birthday", "romance", "anniversary", "congrats"],
    colorFamily: ["pink", "red", "mixed"],
    active: true,
    seo: {
      title: { en: "Birthday Queen — Diva Flowers", es: "Reina de Cumpleaños — Diva Flowers" },
      description: {
        en: "A sixty-rose birthday bouquet in pink and fuchsia with gold butterflies, a crown and a Happy Birthday topper. Made to order on Long Island.",
        es: "Ramo de sesenta rosas de cumpleaños en rosa y fucsia con mariposas doradas, corona y topper de Happy Birthday. Hecho por encargo en Long Island.",
      },
    },
  },
  {
    id: "p-arr-royal-01",
    slug: "peaches-and-cream",
    addedAt: "2026-09-06",
    title: { en: "Peaches & Cream", es: "Duraznos y Crema" },
    category: "arrangements",
    blurb: {
      en: "Peach cymbidium orchids, yellow and blush roses and cream hydrangea, low and round in clear glass.",
      es: "Orquídeas cymbidium durazno, rosas amarillas y blush y hortensia crema, bajo y redondo en vidrio transparente.",
    },
    description: {
      en: "For the morning that should feel like sunlight — peach and blush cymbidium orchids, buttercup-yellow and soft-pink roses, cream and green hydrangea, lisianthus, white stock and a pop of green dianthus, built low and round in a clear glass cube. It is warm without being loud: the peach orchids and yellow roses carry the sun, the cream hydrangea keeps it soft, and the green trick dianthus gives it a garden edge. Low enough for a breakfast table or a bedside, generous enough to read from across the room. Send it for the birthday, the new baby, the thank-you that wants to feel like spring. Order before 2:00 pm and it goes out today across Long Island, built to the photo in the same palette with whatever came in freshest that morning.",
      es: "Para la mañana que debería sentirse como luz de sol — orquídeas cymbidium durazno y blush, rosas amarillo mantequilla y rosa suave, hortensia crema y verde, lisianthus, alhelí blanco y un toque de dianthus verde, armado bajo y redondo en un cubo de vidrio transparente. Es cálido sin ser estridente: las orquídeas durazno y las rosas amarillas ponen el sol, la hortensia crema lo mantiene suave, y el dianthus verde le da filo de jardín. Bajo para una mesa de desayuno o una mesa de noche, y generoso para leerse desde el otro lado del cuarto. Mándalo por el cumpleaños, por el bebé nuevo, por el gracias que quiere sentirse a primavera. Pídelo antes de las 2:00 pm y sale hoy mismo por Long Island, armado como la foto en la misma paleta con lo que haya entrado más fresco esa mañana.",
    },
    images: [
      { src: "/products/peaches-and-cream.jpg", alt: { en: "Low pastel arrangement of peach cymbidium orchids, yellow and blush roses and cream hydrangea in a glass cube", es: "Arreglo pastel bajo de orquídeas cymbidium durazno, rosas amarillas y blush y hortensia crema en cubo de vidrio" }, aspect: "4/5" },
      { src: "/products/peaches-and-cream-2.jpg", alt: { en: "Peaches & Cream arrangement seen from above", es: "Arreglo Duraznos y Crema visto desde arriba" }, aspect: "4/5" },
      { src: "/products/peaches-and-cream-3.jpg", alt: { en: "Peaches & Cream arrangement with yellow roses and cream hydrangea", es: "Arreglo Duraznos y Crema con rosas amarillas y hortensia crema" }, aspect: "4/5" },
      { src: "/products/peaches-and-cream-4.jpg", alt: { en: "Peaches & Cream pastel arrangement in a clear glass cube with trailing foliage", es: "Arreglo pastel Duraznos y Crema en cubo de vidrio con follaje colgante" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 12000 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["birthday", "new-baby", "thank-you", "get-well", "just-because", "congrats"],
    colorFamily: ["pastel", "pink", "mixed"],
    active: true,
    seo: {
      title: { en: "Peaches & Cream — Diva Flowers", es: "Duraznos y Crema — Diva Flowers" },
      description: {
        en: "A low pastel arrangement of peach cymbidium orchids, yellow and blush roses and cream hydrangea in clear glass. Same-day delivery on Long Island.",
        es: "Arreglo pastel bajo de orquídeas cymbidium durazno, rosas amarillas y blush y hortensia crema en vidrio transparente. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-royal-02",
    slug: "island-sunrise",
    addedAt: "2026-09-11",
    title: { en: "Island Sunrise", es: "Amanecer Isleño" },
    category: "arrangements",
    blurb: {
      en: "Orange heliconia and red ginger over yellow roses, lavender hydrangea and purple dendrobium orchids, tall in a leaf-lined glass cube.",
      es: "Heliconia naranja y jengibre rojo sobre rosas amarillas, hortensia lavanda y orquídeas dendrobium moradas, alto en un cubo de vidrio forrado con hoja.",
    },
    description: {
      en: "For the day that needs colour before coffee — a tall, sun-struck arrangement of orange heliconia and red ginger rising over yellow and red roses, orange spray roses and lavender hydrangea, with a spray of purple dendrobium orchids spilling off the front and blue delphinium and white lilies coming up behind, framed by broad tropical leaves in a leaf-lined glass cube. It reads like a Caribbean morning: the heliconia and ginger give it height and heat, the roses and hydrangea keep it full and soft underneath, and the orchids get the last word. Tall enough for an entry table or a counter, wild enough that nobody mistakes it for the usual. Send it for the birthday that deserves some noise, the promotion, the welcome home, the thank-you that should feel like a holiday. Order before 2:00 pm and it goes out today across Long Island, built to the photo in the same palette with whatever came in freshest that morning.",
      es: "Para el día que necesita color antes del café — un arreglo alto y soleado de heliconia naranja y jengibre rojo elevándose sobre rosas amarillas y rojas, rosas spray naranja y hortensia lavanda, con una vara de orquídeas dendrobium moradas que cae al frente y delphinium azul y lirios blancos asomando detrás, enmarcado por anchas hojas tropicales en un cubo de vidrio forrado con hoja. Se lee como una mañana caribeña: la heliconia y el jengibre le dan altura y calor, las rosas y la hortensia lo mantienen lleno y suave por debajo, y las orquídeas dicen la última palabra. Alto para una mesa de entrada o un mostrador, y lo bastante salvaje para que nadie lo confunda con lo de siempre. Mándalo por el cumpleaños que merece ruido, el ascenso, la bienvenida a casa, el gracias que debería sentirse a vacaciones. Pídelo antes de las 2:00 pm y sale hoy mismo por Long Island, armado como la foto en la misma paleta con lo que haya entrado más fresco esa mañana.",
    },
    images: [
      { src: "/products/island-sunrise.jpg", alt: { en: "Tall tropical arrangement of orange heliconia, red ginger, yellow and red roses, lavender hydrangea and purple dendrobium orchids in a leaf-lined glass cube", es: "Arreglo tropical alto de heliconia naranja, jengibre rojo, rosas amarillas y rojas, hortensia lavanda y orquídeas dendrobium moradas en cubo de vidrio forrado con hoja" }, aspect: "4/5" },
      { src: "/products/island-sunrise-2.jpg", alt: { en: "Island Sunrise arrangement, closer view of the orchid spray, roses and hydrangea under the heliconia", es: "Arreglo Amanecer Isleño, vista cercana de la vara de orquídeas, rosas y hortensia bajo la heliconia" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 15000 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["birthday", "congrats", "thank-you", "get-well", "anniversary", "just-because"],
    colorFamily: ["mixed", "red"],
    active: true,
    seo: {
      title: { en: "Island Sunrise — Diva Flowers", es: "Amanecer Isleño — Diva Flowers" },
      description: {
        en: "A tall tropical arrangement of orange heliconia, red ginger, yellow roses, lavender hydrangea and purple dendrobium orchids in a leaf-lined glass cube. Same-day delivery on Long Island.",
        es: "Arreglo tropical alto de heliconia naranja, jengibre rojo, rosas amarillas, hortensia lavanda y orquídeas dendrobium moradas en cubo de vidrio forrado con hoja. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-royal-03",
    slug: "lavender-serenade",
    addedAt: "2026-09-11",
    title: { en: "Lavender Serenade", es: "Serenata Lavanda" },
    category: "arrangements",
    blurb: {
      en: "Lavender and red roses, purple dendrobium orchids, white lilies and blush hydrangea, tall in a leaf-lined glass vase.",
      es: "Rosas lavanda y rojas, orquídeas dendrobium moradas, lirios blancos y hortensia blush, alto en un jarrón de vidrio forrado con hoja.",
    },
    description: {
      en: "For the evening that should feel like a slow song — a tall, romantic arrangement of lavender and red roses, purple dendrobium orchids, open white lilies and blush hydrangea, with blue delphinium climbing behind and a loop of bear grass drawn through the middle, framed by broad tropical leaves and a palm frond in a leaf-lined glass vase. The lavender roses set the mood, the red ones raise the temperature, the lilies open wider every day, and the orchid sprays give it the movement of something still growing. Tall enough for an entry table or a dining room, soft enough for a bedside. Send it for the anniversary, the apology that has to land, the birthday of the person who loves purple, the thank-you that should feel like a gift and not a gesture. Order before 2:00 pm and it goes out today across Long Island, built to the photo in the same palette with whatever came in freshest that morning.",
      es: "Para la noche que debería sentirse como una canción lenta — un arreglo alto y romántico de rosas lavanda y rojas, orquídeas dendrobium moradas, lirios blancos abiertos y hortensia blush, con delphinium azul subiendo por detrás y un lazo de bear grass trazado por el medio, enmarcado por anchas hojas tropicales y una hoja de palma en un jarrón de vidrio forrado con hoja. Las rosas lavanda ponen el tono, las rojas suben la temperatura, los lirios se abren más cada día, y las varas de orquídea le dan el movimiento de algo que sigue creciendo. Alto para una mesa de entrada o un comedor, y suave para una mesa de noche. Mándalo por el aniversario, la disculpa que tiene que llegar, el cumpleaños de quien ama el morado, el gracias que debería sentirse a regalo y no a gesto. Pídelo antes de las 2:00 pm y sale hoy mismo por Long Island, armado como la foto en la misma paleta con lo que haya entrado más fresco esa mañana.",
    },
    images: [
      { src: "/products/lavender-serenade.jpg", alt: { en: "Tall arrangement of lavender and red roses, purple dendrobium orchids, white lilies and blush hydrangea with tropical leaves in a leaf-lined glass vase", es: "Arreglo alto de rosas lavanda y rojas, orquídeas dendrobium moradas, lirios blancos y hortensia blush con hojas tropicales en jarrón de vidrio forrado con hoja" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 16500 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["romance", "anniversary", "birthday", "thank-you", "get-well", "just-because"],
    colorFamily: ["pink", "red", "mixed"],
    active: true,
    seo: {
      title: { en: "Lavender Serenade — Diva Flowers", es: "Serenata Lavanda — Diva Flowers" },
      description: {
        en: "A tall romantic arrangement of lavender and red roses, purple dendrobium orchids, white lilies and blush hydrangea in a leaf-lined glass vase. Same-day delivery on Long Island.",
        es: "Arreglo alto y romántico de rosas lavanda y rojas, orquídeas dendrobium moradas, lirios blancos y hortensia blush en jarrón de vidrio forrado con hoja. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-royal-04",
    slug: "sunflower-parade",
    addedAt: "2026-09-11",
    title: { en: "Sunflower Parade", es: "Desfile de Girasoles" },
    category: "arrangements",
    blurb: {
      en: "A set of sunflower bowls for the table — three or five leaf-lined glass bubbles of sunflowers, eucalyptus and looped bear grass.",
      es: "Un set de bowls de girasoles para la mesa — tres o cinco esferas de vidrio forradas con hoja, con girasoles, eucalipto y bear grass en lazo.",
    },
    description: {
      en: "For the table that needs the sun in more than one place — a matching set of low glass bubble bowls, each lined with a folded green leaf and filled with three to four sunflowers, seeded eucalyptus, a curled aspidistra leaf and a loop of bear grass drawn over the top. One bowl is a cheerful arrangement; three down a dinner table, or five across a long one, and the whole room reads as a party before anyone sits down. That is what these are built for: the brunch, the shower, the graduation lunch, the office lobby, the family dinner that deserves a little more than a single vase. Choose the set of three or the set of five; every bowl is built to match the others in size, greenery and palette, so they read as one design when they are spread out. Order before 2:00 pm and it goes out today across Long Island, built to the photo with the freshest sunflowers of that morning.",
      es: "Para la mesa que necesita el sol en más de un lugar — un set a juego de esferas bajas de vidrio, cada una forrada con una hoja verde doblada y llena de tres o cuatro girasoles, eucalipto, una hoja de aspidistra enrollada y un lazo de bear grass trazado por encima. Un bowl es un arreglo alegre; tres a lo largo de un comedor, o cinco en una mesa larga, y el salón entero se lee como fiesta antes de que alguien se siente. Para eso están hechos: el brunch, el baby shower, el almuerzo de graduación, el lobby de la oficina, la cena familiar que merece algo más que un solo jarrón. Elige el set de tres o el de cinco; cada bowl se arma igual que los demás en tamaño, follaje y paleta, para que se lean como un solo diseño cuando se reparten. Pídelo antes de las 2:00 pm y sale hoy mismo por Long Island, armado como la foto con los girasoles más frescos de esa mañana.",
    },
    images: [
      { src: "/products/sunflower-parade.jpg", alt: { en: "Set of three leaf-lined glass bubble bowls of sunflowers with eucalyptus and looped bear grass", es: "Set de tres esferas de vidrio forradas con hoja con girasoles, eucalipto y bear grass en lazo" }, aspect: "4/5" },
      { src: "/products/sunflower-parade-2.jpg", alt: { en: "Set of five sunflower bubble bowls spread across a table", es: "Set de cinco bowls de girasoles repartidos sobre una mesa" }, aspect: "4/5" },
    ],
    variants: [
      { id: "set-3", label: { en: "Set of 3", es: "Set de 3" }, priceCents: 15000, subtitle: { en: "Three matching bowls", es: "Tres bowls a juego" } },
      { id: "set-5", label: { en: "Set of 5", es: "Set de 5" }, priceCents: 25000, subtitle: { en: "Five matching bowls", es: "Cinco bowls a juego" } },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["congrats", "birthday", "graduation", "thank-you", "get-well", "just-because"],
    colorFamily: ["mixed", "green"],
    active: true,
    seo: {
      title: { en: "Sunflower Parade — Diva Flowers", es: "Desfile de Girasoles — Diva Flowers" },
      description: {
        en: "A matching set of three or five leaf-lined glass bowls of sunflowers, eucalyptus and bear grass, built for the table. Same-day delivery on Long Island.",
        es: "Set a juego de tres o cinco esferas de vidrio forradas con hoja con girasoles, eucalipto y bear grass, hecho para la mesa. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-royal-05",
    slug: "white-linen",
    addedAt: "2026-09-11",
    title: { en: "White Linen", es: "Lino Blanco" },
    category: "arrangements",
    blurb: {
      en: "A long, low all-white centerpiece — roses, dendrobium orchids, hydrangea, stock, snapdragon and a football mum over glossy greens.",
      es: "Un centro de mesa largo, bajo y todo blanco — rosas, orquídeas dendrobium, hortensia, alhelí, boca de dragón y un crisantemo grande sobre verdes brillantes.",
    },
    description: {
      en: "For the table that has to look finished before the first guest sits down — a long, low centerpiece in white and green, built to run down the middle of a dining table without blocking a single conversation. White roses and spray roses sit in the center with a single football mum for weight, white dendrobium orchids and snapdragons stretch out to either end, white hydrangea, stock and lisianthus fill the body, and baby's breath softens the edges over folded aspidistra leaves, ruscus and fern. All white reads as calm from across the room and as detail up close, which is why this is the piece for the rehearsal dinner, the anniversary table, the memorial luncheon, the holiday dinner and the office reception. Order before 2:00 pm and it goes out today across Long Island, built to the photo in the same palette with whatever came in freshest that morning.",
      es: "Para la mesa que tiene que verse terminada antes de que se siente el primer invitado — un centro de mesa largo y bajo en blanco y verde, hecho para correr por el medio de un comedor sin bloquear una sola conversación. Rosas y rosas spray blancas en el centro con un crisantemo grande que le da peso, orquídeas dendrobium y bocas de dragón blancas estiradas hacia cada extremo, hortensia, alhelí y lisianthus blancos llenando el cuerpo, y paniculata suavizando los bordes sobre hojas de aspidistra dobladas, ruscus y helecho. Todo blanco se lee como calma desde el otro lado del salón y como detalle de cerca, y por eso es la pieza para la cena de ensayo, la mesa de aniversario, el almuerzo en memoria, la cena de fiestas y la recepción de la oficina. Pídelo antes de las 2:00 pm y sale hoy mismo por Long Island, armado como la foto en la misma paleta con lo que haya entrado más fresco esa mañana.",
    },
    images: [
      { src: "/products/white-linen.jpg", alt: { en: "Long low all-white centerpiece of roses, dendrobium orchids, hydrangea, stock, snapdragon and a football mum over aspidistra leaves and fern", es: "Centro de mesa largo y bajo todo blanco de rosas, orquídeas dendrobium, hortensia, alhelí, boca de dragón y crisantemo grande sobre hojas de aspidistra y helecho" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 15000 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["anniversary", "sympathy", "congrats", "thank-you", "thinking-of-you", "just-because"],
    colorFamily: ["white", "green"],
    active: true,
    seo: {
      title: { en: "White Linen — Diva Flowers", es: "Lino Blanco — Diva Flowers" },
      description: {
        en: "A long, low all-white centerpiece of roses, dendrobium orchids, hydrangea, stock and snapdragon over glossy greens, built for the dining table. Same-day delivery on Long Island.",
        es: "Centro de mesa largo y bajo todo blanco de rosas, orquídeas dendrobium, hortensia, alhelí y boca de dragón sobre verdes brillantes, hecho para el comedor. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-royal-06",
    slug: "sunday-morning",
    addedAt: "2026-09-11",
    title: { en: "Sunday Morning", es: "Mañana de Domingo" },
    category: "arrangements",
    blurb: {
      en: "Blue hydrangea, pink gerbera, white football mums, lisianthus and baby's breath, low and round in a leaf-lined glass cube.",
      es: "Hortensia azul, gerbera rosa, crisantemos blancos, lisianthus y paniculata, bajo y redondo en un cubo de vidrio forrado con hoja.",
    },
    description: {
      en: "For the morning that should start gently — a low, round arrangement of soft blue hydrangea, pink gerbera daisies, white football mums, pink and white lisianthus and a stem of white dendrobium orchid, with green trick dianthus for texture and a cloud of baby's breath over glossy leaves in a leaf-lined glass cube. It is the palette of a nursery, a breakfast table, a hospital windowsill that needs something kind to look at: the blue hydrangea keeps it cool, the gerbera and lisianthus warm it up, and the baby's breath makes it feel bigger than it is. Small enough for a desk or a bedside, generous enough to be the thing people notice when they walk in. Send it for the new baby, the get-well, the thank-you, the just-because that lands on a Tuesday. Order before 2:00 pm and it goes out today across Long Island, built to the photo in the same palette with whatever came in freshest that morning.",
      es: "Para la mañana que debería empezar suave — un arreglo bajo y redondo de hortensia azul, gerberas rosas, crisantemos blancos, lisianthus rosa y blanco y una vara de orquídea dendrobium blanca, con dianthus verde para dar textura y una nube de paniculata sobre hojas brillantes en un cubo de vidrio forrado con hoja. Es la paleta de un cuarto de bebé, una mesa de desayuno, la ventana de un hospital que necesita algo amable que mirar: la hortensia azul lo mantiene fresco, la gerbera y el lisianthus lo entibian, y la paniculata lo hace sentir más grande de lo que es. Pequeño para un escritorio o una mesa de noche, y generoso para ser lo que la gente nota al entrar. Mándalo por el bebé nuevo, la pronta mejoría, el gracias, el porque sí que cae un martes. Pídelo antes de las 2:00 pm y sale hoy mismo por Long Island, armado como la foto en la misma paleta con lo que haya entrado más fresco esa mañana.",
    },
    images: [
      { src: "/products/sunday-morning.jpg", alt: { en: "Low round arrangement of blue hydrangea, pink gerbera, white football mums, lisianthus and baby's breath in a leaf-lined glass cube", es: "Arreglo bajo y redondo de hortensia azul, gerbera rosa, crisantemos blancos, lisianthus y paniculata en cubo de vidrio forrado con hoja" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 7000 },
    ],
    tags: ["same-day"],
    occasions: ["new-baby", "get-well", "birthday", "thank-you", "thinking-of-you", "just-because"],
    colorFamily: ["pastel", "pink", "mixed"],
    active: true,
    seo: {
      title: { en: "Sunday Morning — Diva Flowers", es: "Mañana de Domingo — Diva Flowers" },
      description: {
        en: "A low, round pastel arrangement of blue hydrangea, pink gerbera, white football mums, lisianthus and baby's breath in a leaf-lined glass cube. Same-day delivery on Long Island.",
        es: "Arreglo pastel bajo y redondo de hortensia azul, gerbera rosa, crisantemos blancos, lisianthus y paniculata en cubo de vidrio forrado con hoja. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-royal-07",
    slug: "ballet-slipper",
    addedAt: "2026-09-11",
    title: { en: "Ballet Slipper", es: "Zapatilla de Ballet" },
    category: "arrangements",
    blurb: {
      en: "Blush hydrangea, cream roses and pink lisianthus with snowberry and eucalyptus, low in a glass cube — with or without pink dendrobium orchids.",
      es: "Hortensia blush, rosas crema y lisianthus rosa con snowberry y eucalipto, bajo en un cubo de vidrio — con o sin orquídeas dendrobium rosas.",
    },
    description: {
      en: "For the gift that should feel like a whisper — a low, soft arrangement in blush and cream: pale pink hydrangea and cream roses at the heart, blush spray roses and pink lisianthus tucked between them, pink snowberry for a little sparkle, and trailing eucalyptus spilling over the edge of a clear glass cube. Choose it as it is, or add sprays of pink dendrobium orchid rising above it all; both versions are in the photos, and the price follows your choice. It is the palette of a ballet slipper, of tissue paper, of the first morning with a new baby: quiet from across the room and full of detail up close, with nothing loud in it anywhere. Low enough for a nightstand or a breakfast tray, pretty enough for the center of a bridal luncheon. Send it for the new baby, the bridal shower, the anniversary, the birthday of the person who prefers soft to bright. Order before 2:00 pm and it goes out today across Long Island, built to the photo in the same palette with whatever came in freshest that morning.",
      es: "Para el regalo que debería sentirse como un susurro — un arreglo bajo y suave en blush y crema: hortensia rosa pálido y rosas crema en el corazón, rosas spray blush y lisianthus rosa metidos entre ellas, snowberry rosa para un poco de brillo, y eucalipto colgante que se derrama por el borde de un cubo de vidrio transparente. Elígelo tal cual, o súmale varas de orquídea dendrobium rosa que suben por encima de todo; las dos versiones están en las fotos, y el precio sigue tu elección. Es la paleta de una zapatilla de ballet, del papel de seda, de la primera mañana con un bebé nuevo: silencioso desde el otro lado del cuarto y lleno de detalle de cerca, sin nada estridente en ninguna parte. Bajo para una mesa de noche o una bandeja de desayuno, y bonito para el centro de un almuerzo de novia. Mándalo por el bebé nuevo, el bridal shower, el aniversario, el cumpleaños de quien prefiere lo suave a lo brillante. Pídelo antes de las 2:00 pm y sale hoy mismo por Long Island, armado como la foto en la misma paleta con lo que haya entrado más fresco esa mañana.",
    },
    images: [
      { src: "/products/ballet-slipper.jpg", alt: { en: "Low blush arrangement of pale pink hydrangea, cream roses, pink lisianthus, snowberry and trailing eucalyptus in a glass cube", es: "Arreglo blush bajo de hortensia rosa pálido, rosas crema, lisianthus rosa, snowberry y eucalipto colgante en cubo de vidrio" }, aspect: "4/5" },
      { src: "/products/ballet-slipper-2.jpg", alt: { en: "Ballet Slipper with sprays of pink dendrobium orchid added above the roses and hydrangea", es: "Zapatilla de Ballet con varas de orquídea dendrobium rosa añadidas sobre las rosas y la hortensia" }, aspect: "4/5" },
      { src: "/products/ballet-slipper-3.jpg", alt: { en: "Ballet Slipper seen from above, cream roses and pink lisianthus over blush hydrangea", es: "Zapatilla de Ballet vista desde arriba, rosas crema y lisianthus rosa sobre hortensia blush" }, aspect: "4/5" },
    ],
    variants: [
      { id: "no-orchid", label: { en: "Without orchid", es: "Sin orquídea" }, priceCents: 10000, subtitle: { en: "Roses, hydrangea, lisianthus", es: "Rosas, hortensia, lisianthus" } },
      { id: "with-orchid", label: { en: "With orchid", es: "Con orquídea" }, priceCents: 11000, subtitle: { en: "Adds sprays of pink dendrobium", es: "Suma varas de dendrobium rosa" } },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["new-baby", "anniversary", "birthday", "romance", "thank-you", "just-because"],
    colorFamily: ["pink", "pastel", "white"],
    active: true,
    seo: {
      title: { en: "Ballet Slipper — Diva Flowers", es: "Zapatilla de Ballet — Diva Flowers" },
      description: {
        en: "A low blush arrangement of pale pink hydrangea, cream roses and pink lisianthus with snowberry and eucalyptus in a glass cube, with or without pink dendrobium orchids. Same-day delivery on Long Island.",
        es: "Arreglo blush bajo de hortensia rosa pálido, rosas crema y lisianthus rosa con snowberry y eucalipto en cubo de vidrio, con o sin orquídeas dendrobium rosas. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-royal-08",
    slug: "garden-party",
    addedAt: "2026-09-11",
    title: { en: "Garden Party", es: "Fiesta de Jardín" },
    category: "arrangements",
    blurb: {
      en: "A long, low oval centerpiece — peach and blush roses, green cymbidium and white dendrobium orchids, white hydrangea and snapdragons over glossy leaves.",
      es: "Un centro de mesa ovalado, largo y bajo — rosas durazno y blush, orquídeas cymbidium verde y dendrobium blancas, hortensia blanca y bocas de dragón sobre hojas brillantes.",
    },
    description: {
      en: "For the table that should look like the garden came inside — a long, low oval centerpiece in peach, blush, white and green, built to run down the middle of a dining table without blocking a single conversation. Peach and blush roses sit at the heart with a green cymbidium orchid beside them, white dendrobium orchids and snapdragons reach out to either end, white and green hydrangea fill the body, and pink snowberry and waxflower add the small details, all over folded aspidistra leaves, eucalyptus, ruscus and fern. Soft enough for a bridal luncheon, fresh enough for a spring brunch, generous enough for the head of a holiday table: the peach roses give it warmth, the green orchid keeps it from going sweet, and the white hydrangea makes it read as one long piece instead of many small ones. Send it for the anniversary dinner, the shower, the engagement party, the thank-you to a host. Order before 2:00 pm and it goes out today across Long Island, built to the photo in the same palette with whatever came in freshest that morning.",
      es: "Para la mesa que debería verse como si el jardín hubiera entrado a la casa — un centro de mesa ovalado, largo y bajo, en durazno, blush, blanco y verde, hecho para correr por el medio de un comedor sin bloquear una sola conversación. Rosas durazno y blush en el corazón con una orquídea cymbidium verde al lado, orquídeas dendrobium blancas y bocas de dragón estiradas hacia cada extremo, hortensia blanca y verde llenando el cuerpo, y snowberry rosa y waxflower poniendo los detalles pequeños, todo sobre hojas de aspidistra dobladas, eucalipto, ruscus y helecho. Suave para un almuerzo de novia, fresco para un brunch de primavera, y generoso para la cabecera de una mesa de fiestas: las rosas durazno le dan calidez, la orquídea verde evita que se vuelva empalagoso, y la hortensia blanca hace que se lea como una sola pieza larga y no como muchas pequeñas. Mándalo por la cena de aniversario, el shower, la fiesta de compromiso, el gracias a quien recibió en su casa. Pídelo antes de las 2:00 pm y sale hoy mismo por Long Island, armado como la foto en la misma paleta con lo que haya entrado más fresco esa mañana.",
    },
    images: [
      { src: "/products/garden-party.jpg", alt: { en: "Long low oval centerpiece of peach and blush roses, green cymbidium and white dendrobium orchids, white hydrangea and snapdragons over aspidistra leaves and eucalyptus", es: "Centro de mesa ovalado largo y bajo de rosas durazno y blush, orquídeas cymbidium verde y dendrobium blancas, hortensia blanca y bocas de dragón sobre hojas de aspidistra y eucalipto" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 15000 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["anniversary", "congrats", "thank-you", "birthday", "new-baby", "just-because"],
    colorFamily: ["pastel", "pink", "white", "green"],
    active: true,
    seo: {
      title: { en: "Garden Party — Diva Flowers", es: "Fiesta de Jardín — Diva Flowers" },
      description: {
        en: "A long, low oval centerpiece of peach and blush roses, green cymbidium orchids, white hydrangea and snapdragons, built for the dining table. Same-day delivery on Long Island.",
        es: "Centro de mesa ovalado, largo y bajo, de rosas durazno y blush, orquídeas cymbidium verde, hortensia blanca y bocas de dragón, hecho para el comedor. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-royal-09",
    slug: "summer-confetti",
    addedAt: "2026-09-11",
    title: { en: "Summer Confetti", es: "Confeti de Verano" },
    category: "arrangements",
    blurb: {
      en: "Hot pink and coral garden roses, orange gerbera, purple dendrobium orchids, white lilies and stock with red berries, in a leaf-lined glass cube.",
      es: "Rosas fucsia y rosas de jardín coral, gerbera naranja, orquídeas dendrobium moradas, lirios blancos y alhelí con bayas rojas, en un cubo de vidrio forrado con hoja.",
    },
    description: {
      en: "For the day that deserves confetti — a bright, full arrangement that throws every summer colour at once: a hot pink rose and a coral garden rose up front, orange gerbera daisies and orange spray roses on either side, a spray of purple dendrobium orchid rising through the middle, white stock and white lilies for height, yellow hydrangea underneath and a cluster of red hypericum berries for punctuation, with a loop of bear grass drawn over the top and glossy ruscus spilling out of a leaf-lined glass cube. Nothing in it is shy, and that is the point: this is the arrangement for the person who walks into a room and turns the music up. Send it for the birthday, the promotion, the graduation, the get-well that needs to make someone laugh, the thank-you that should not be quiet. Order before 2:00 pm and it goes out today across Long Island, built to the photo in the same palette with whatever came in freshest that morning.",
      es: "Para el día que merece confeti — un arreglo brillante y lleno que lanza todos los colores del verano a la vez: una rosa fucsia y una rosa de jardín coral al frente, gerberas naranjas y rosas spray naranja a cada lado, una vara de orquídea dendrobium morada que sube por el medio, alhelí blanco y lirios blancos para la altura, hortensia amarilla por debajo y un racimo de bayas rojas de hypericum como puntuación, con un lazo de bear grass trazado por encima y ruscus brillante derramándose de un cubo de vidrio forrado con hoja. Nada en él es tímido, y ese es el punto: este es el arreglo para la persona que entra a un cuarto y sube la música. Mándalo por el cumpleaños, el ascenso, la graduación, la pronta mejoría que necesita hacer reír a alguien, el gracias que no debería ser callado. Pídelo antes de las 2:00 pm y sale hoy mismo por Long Island, armado como la foto en la misma paleta con lo que haya entrado más fresco esa mañana.",
    },
    images: [
      { src: "/products/summer-confetti.jpg", alt: { en: "Bright arrangement of hot pink and coral garden roses, orange gerbera, purple dendrobium orchids, white lilies and stock with red berries in a leaf-lined glass cube", es: "Arreglo brillante de rosas fucsia y rosas de jardín coral, gerbera naranja, orquídeas dendrobium moradas, lirios blancos y alhelí con bayas rojas en cubo de vidrio forrado con hoja" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 15000 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["birthday", "congrats", "graduation", "get-well", "thank-you", "just-because"],
    colorFamily: ["mixed", "pink", "red"],
    active: true,
    seo: {
      title: { en: "Summer Confetti — Diva Flowers", es: "Confeti de Verano — Diva Flowers" },
      description: {
        en: "A bright arrangement of hot pink and coral roses, orange gerbera, purple dendrobium orchids, white lilies and stock with red berries in a leaf-lined glass cube. Same-day delivery on Long Island.",
        es: "Arreglo brillante de rosas fucsia y coral, gerbera naranja, orquídeas dendrobium moradas, lirios blancos y alhelí con bayas rojas en cubo de vidrio forrado con hoja. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-royal-10",
    slug: "blue-lagoon",
    addedAt: "2026-09-11",
    title: { en: "Blue Lagoon", es: "Laguna Azul" },
    category: "arrangements",
    blurb: {
      en: "A low oval centerpiece — blue-tinted and peach roses, purple dendrobium orchids, blue and green hydrangea, white lisianthus and snapdragons over fern and ruscus.",
      es: "Un centro de mesa ovalado y bajo — rosas teñidas de azul y durazno, orquídeas dendrobium moradas, hortensia azul y verde, lisianthus blanco y bocas de dragón sobre helecho y ruscus.",
    },
    description: {
      en: "For the table that wants a little surprise in the middle — a low oval centerpiece in blue, peach and lavender, built to sit down the center of a dining table without blocking a single conversation. Blue-tinted roses and a peach rose lead it, purple dendrobium orchids sit at either end, blue and green hydrangea fill the body, white lisianthus and snapdragons give it lift, and pink snowberry and waxflower scatter the small details over variegated pittosporum, ruscus and leatherleaf fern. The blue roses are tinted, not painted on: they are the reason people lean in, and the peach rose beside them is what keeps the whole thing warm. Long enough for a dinner for eight, low enough for a coffee table. Send it for the birthday, the baby shower, the graduation dinner, the thank-you to the host who always has everyone over. Order before 2:00 pm and it goes out today across Long Island, built to the photo in the same palette with whatever came in freshest that morning.",
      es: "Para la mesa que quiere una pequeña sorpresa en el medio — un centro de mesa ovalado y bajo en azul, durazno y lavanda, hecho para ir por el centro de un comedor sin bloquear una sola conversación. Rosas teñidas de azul y una rosa durazno lo encabezan, orquídeas dendrobium moradas van en cada extremo, hortensia azul y verde llena el cuerpo, lisianthus blanco y bocas de dragón le dan altura, y snowberry rosa y waxflower reparten los detalles pequeños sobre pittosporum variegado, ruscus y helecho. Las rosas azules son teñidas, no pintadas: son la razón por la que la gente se acerca, y la rosa durazno al lado es lo que mantiene todo cálido. Largo para una cena de ocho, bajo para una mesa de centro. Mándalo por el cumpleaños, el baby shower, la cena de graduación, el gracias a quien siempre recibe a todos en su casa. Pídelo antes de las 2:00 pm y sale hoy mismo por Long Island, armado como la foto en la misma paleta con lo que haya entrado más fresco esa mañana.",
    },
    images: [
      { src: "/products/blue-lagoon.jpg", alt: { en: "Low oval centerpiece of blue-tinted and peach roses, purple dendrobium orchids, blue and green hydrangea, white lisianthus and snapdragons over fern and ruscus", es: "Centro de mesa ovalado y bajo de rosas teñidas de azul y durazno, orquídeas dendrobium moradas, hortensia azul y verde, lisianthus blanco y bocas de dragón sobre helecho y ruscus" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 10000 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["birthday", "new-baby", "congrats", "graduation", "thank-you", "just-because"],
    colorFamily: ["mixed", "pastel"],
    active: true,
    seo: {
      title: { en: "Blue Lagoon — Diva Flowers", es: "Laguna Azul — Diva Flowers" },
      description: {
        en: "A low oval centerpiece of blue-tinted and peach roses, purple dendrobium orchids, blue hydrangea, lisianthus and snapdragons over fern, built for the table. Same-day delivery on Long Island.",
        es: "Centro de mesa ovalado y bajo de rosas teñidas de azul y durazno, orquídeas dendrobium moradas, hortensia azul, lisianthus y bocas de dragón sobre helecho, hecho para la mesa. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-arr-royal-11",
    slug: "carnival",
    addedAt: "2026-09-11",
    title: { en: "Carnival", es: "Carnaval" },
    category: "arrangements",
    blurb: {
      en: "Bird of paradise and heliconia over red ginger, a sunflower, blue hydrangea, coral garden rose and purple dendrobium orchids, in a leaf-lined glass cube.",
      es: "Ave del paraíso y heliconia sobre jengibre rojo, un girasol, hortensia azul, rosa de jardín coral y orquídeas dendrobium moradas, en un cubo de vidrio forrado con hoja.",
    },
    description: {
      en: "For the person who has never once done anything quietly — a sculptural tropical piece with an orange bird of paradise and red heliconia claws thrown out to one side, hot pink red ginger standing behind, and a looped ti leaf and striped dracaena blade cutting across the front. Underneath it goes soft and strange in the best way: a blue hydrangea head, a coral garden rose, a single sunflower, a spray of purple dendrobium orchid reaching right out of the frame, pink snowberry on tall stems, and trailing eucalyptus falling off the edge of a leaf-lined glass cube. Tropical and cottage garden in the same vase, which is the joke and the reason it works. Send it for the birthday that gets talked about, the promotion, the housewarming, the friend who sends memes at 2am. Order before 2:00 pm and it goes out today across Long Island, built to the photo in the same palette with whatever came in freshest that morning.",
      es: "Para la persona que nunca en su vida ha hecho nada en silencio — una pieza tropical escultórica con un ave del paraíso naranja y garras de heliconia roja lanzadas hacia un lado, jengibre rojo fucsia parado atrás, y una hoja de ti enrollada y una hoja rayada de dracaena cruzando el frente. Por debajo se pone suave y raro en el mejor sentido: una cabeza de hortensia azul, una rosa de jardín coral, un girasol solo, una vara de orquídea dendrobium morada que se sale del cuadro, snowberry rosa en tallos altos, y eucalipto colgante cayendo por el borde de un cubo de vidrio forrado con hoja. Tropical y jardín de casa de campo en el mismo jarrón, que es el chiste y la razón por la que funciona. Mándalo por el cumpleaños del que se habla después, el ascenso, la casa nueva, la amiga que manda memes a las 2am. Pídelo antes de las 2:00 pm y sale hoy mismo por Long Island, armado como la foto en la misma paleta con lo que haya entrado más fresco esa mañana.",
    },
    images: [
      { src: "/products/carnival.jpg", alt: { en: "Sculptural tropical arrangement of bird of paradise, red heliconia, pink ginger, sunflower, blue hydrangea, coral garden rose and purple dendrobium orchids in a leaf-lined glass cube", es: "Arreglo tropical escultórico de ave del paraíso, heliconia roja, jengibre rosa, girasol, hortensia azul, rosa de jardín coral y orquídeas dendrobium moradas en cubo de vidrio forrado con hoja" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 12000 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["birthday", "congrats", "graduation", "thank-you", "get-well", "just-because"],
    colorFamily: ["mixed", "pink", "green"],
    active: true,
    seo: {
      title: { en: "Carnival — Diva Flowers", es: "Carnaval — Diva Flowers" },
      description: {
        en: "A sculptural tropical arrangement of bird of paradise, red heliconia, pink ginger, sunflower, blue hydrangea and purple dendrobium orchids. Same-day delivery on Long Island.",
        es: "Arreglo tropical escultórico de ave del paraíso, heliconia roja, jengibre rosa, girasol, hortensia azul y orquídeas dendrobium moradas. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-sym-royal-01",
    slug: "serene-lavender",
    addedAt: "2026-09-11",
    title: { en: "Serene Lavender", es: "Lavanda Serena" },
    category: "sympathy",
    blurb: {
      en: "White roses and lavender hydrangea with blue delphinium, white lilies, snapdragon and stock — a standing tribute in lavender, white and green.",
      es: "Rosas blancas y hortensia lavanda con delphinium azul, lirios blancos, boca de dragón y alhelí — un homenaje vertical en lavanda, blanco y verde.",
    },
    description: {
      en: "For the family who asked for something soft — a standing tribute in lavender, white and green: cream white roses and two heads of lavender hydrangea at the center, blue delphinium and white snapdragon rising tall behind, open white lilies, a pale green football mum and white stock filling the base, and burgundy chrysanthemum buttons scattered through for depth, framed by an aspidistra leaf, palm, ruscus and leatherleaf fern with eucalyptus trailing off the front. Lavender says what plain white sometimes cannot: that this was a person with a favourite colour, not just a loss. Tall enough for a funeral home or a service, gentle enough to come back to the house afterwards and sit on a side table for the week that follows. We deliver to funeral homes across Nassau, Queens and western Suffolk, and we call ahead to confirm the service time before the driver leaves. Order before 2:00 pm and it goes out today, built to the photo in the same palette with whatever came in freshest that morning.",
      es: "Para la familia que pidió algo suave — un homenaje vertical en lavanda, blanco y verde: rosas blancas crema y dos cabezas de hortensia lavanda al centro, delphinium azul y boca de dragón blanca subiendo por detrás, lirios blancos abiertos, un crisantemo verde pálido y alhelí blanco llenando la base, y botones de crisantemo borgoña repartidos para dar profundidad, enmarcado por una hoja de aspidistra, palma, ruscus y helecho con eucalipto cayendo al frente. La lavanda dice lo que el blanco solo a veces no alcanza a decir: que esta fue una persona con un color favorito, no solamente una pérdida. Alto para una funeraria o un servicio, y suave para volver después a la casa y quedarse en una mesa lateral la semana siguiente. Entregamos en funerarias de Nassau, Queens y el oeste de Suffolk, y llamamos antes para confirmar la hora del servicio antes de que salga el chofer. Pídelo antes de las 2:00 pm y sale hoy mismo, armado como la foto en la misma paleta con lo que haya entrado más fresco esa mañana.",
    },
    images: [
      { src: "/products/serene-lavender.jpg", alt: { en: "Standing sympathy tribute of white roses, lavender hydrangea, blue delphinium, white lilies, snapdragon and stock with burgundy chrysanthemum buttons", es: "Homenaje vertical de condolencia con rosas blancas, hortensia lavanda, delphinium azul, lirios blancos, boca de dragón y alhelí con botones de crisantemo borgoña" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 18000 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["sympathy", "thinking-of-you"],
    colorFamily: ["white", "pastel", "mixed"],
    active: true,
    seo: {
      title: { en: "Serene Lavender — Diva Flowers", es: "Lavanda Serena — Diva Flowers" },
      description: {
        en: "A standing sympathy tribute of white roses, lavender hydrangea, blue delphinium, white lilies and stock. Delivered to Long Island funeral homes, same day.",
        es: "Homenaje vertical de condolencia con rosas blancas, hortensia lavanda, delphinium azul, lirios blancos y alhelí. Entrega el mismo día en funerarias de Long Island.",
      },
    },
  },
  {
    id: "x-card-premium",
    slug: "premium-card",
    addedAt: "2026-05-02",
    title: { en: "Premium handwritten card", es: "Tarjeta escrita a mano premium" },
    category: "gifts",
    giftExtra: true,
    blurb: {
      en: "A note in Maky's hand, on heavy stock.",
      es: "Una nota escrita por Maky, en papel de gramaje alto.",
    },
    description: {
      en: "Hand-lettered by Maky on heavyweight cotton stock. Slipped into the arrangement at delivery.",
      es: "Escrita a mano por Maky en papel de algodón de alto gramaje. Se coloca en el arreglo al entregar.",
    },
    images: [{
      src: "/products/x-card-premium.jpg",
      alt: { en: "Handwritten card", es: "Tarjeta escrita a mano" },
      aspect: "1/1",
    }],
    variants: [{ id: "default", label: { en: "Premium card", es: "Tarjeta premium" }, priceCents: 500 }],
    tags: ["same-day"],
    occasions: ["birthday", "anniversary", "romance", "congrats", "just-because", "mothers-day", "get-well", "graduation", "new-baby", "thank-you", "thinking-of-you", "sympathy"],
    colorFamily: ["white"],
    active: true,
    seo: {
      title: { en: "Premium handwritten card | Diva Flowers", es: "Tarjeta escrita a mano premium | Diva Flowers" },
      description: { en: "Hand-lettered note added to your arrangement.", es: "Nota escrita a mano agregada a tu arreglo." },
    },
  },
  {
    id: "x-card-digital",
    slug: "digital-card",
    addedAt: "2026-10-23",
    title: { en: "Digital card", es: "Tarjeta digital" },
    category: "gifts",
    giftExtra: true,
    blurb: {
      en: "Their card comes alive on their phone: they scan the QR inside.",
      es: "Su tarjeta cobra vida en su teléfono: escanean el QR de dentro.",
    },
    description: {
      en: "An animated card made for them, with their names, your letter and your photos. It opens from the QR printed inside the card that travels with the flowers. After your order we write to you for the details.",
      es: "Una tarjeta animada hecha para quien la recibe, con sus nombres, tu carta y tus fotos. Se abre con el QR impreso en la tarjeta que viaja con las flores. Después de tu pedido te escribimos para pedirte los detalles.",
    },
    images: [{
      src: "/products/x-card-digital.jpg",
      alt: { en: "A digital card opening on a phone", es: "Una tarjeta digital abriéndose en un teléfono" },
      aspect: "1/1",
    }],
    variants: [{ id: "default", label: { en: "Digital card", es: "Tarjeta digital" }, priceCents: 2500 }],
    tags: ["same-day"],
    // Celebrations only: every design is a celebration, wrong for a funeral piece.
    occasions: ["birthday", "anniversary", "romance", "congrats", "just-because", "mothers-day", "get-well", "graduation", "new-baby", "thank-you", "thinking-of-you", "valentines-day"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Digital card | Diva Flowers", es: "Tarjeta digital | Diva Flowers" },
      description: { en: "An animated card that opens from the QR in your bouquet's card.", es: "Una tarjeta animada que se abre con el QR de la tarjeta de tu ramo." },
    },
  },
  {
    id: "x-vase-upgrade",
    slug: "glass-vase-upgrade",
    addedAt: "2026-05-02",
    title: { en: "Glass vase upgrade", es: "Mejora a jarrón de vidrio" },
    category: "gifts",
    giftExtra: true,
    blurb: {
      en: "Swap the standard vessel for hand-cut clear glass.",
      es: "Cambia el recipiente estándar por vidrio cortado a mano.",
    },
    description: {
      en: "Heavy clear-glass vase, hand-cut, sized to the arrangement.",
      es: "Jarrón pesado de vidrio transparente, cortado a mano, dimensionado al arreglo.",
    },
    images: [{
      src: "/products/x-vase-upgrade.jpg",
      alt: { en: "Glass vase", es: "Jarrón de vidrio" },
      aspect: "1/1",
    }],
    variants: [{ id: "default", label: { en: "Glass vase", es: "Jarrón de vidrio" }, priceCents: 1500 }],
    tags: ["same-day"],
    occasions: ["birthday", "anniversary", "romance", "congrats", "just-because", "mothers-day", "get-well", "graduation", "new-baby", "thank-you", "thinking-of-you", "sympathy"],
    colorFamily: ["white"],
    active: true,
    seo: {
      title: { en: "Glass vase upgrade | Diva Flowers", es: "Mejora a jarrón de vidrio | Diva Flowers" },
      description: { en: "Hand-cut clear glass vase upgrade.", es: "Mejora a jarrón de vidrio cortado a mano." },
    },
  },
  {
    id: "x-ribbon-silk",
    slug: "silk-ribbon",
    addedAt: "2026-05-02",
    title: { en: "Silk ribbon", es: "Listón de seda" },
    category: "gifts",
    giftExtra: true,
    blurb: {
      en: "Hand-tied silk ribbon, color matched to the bouquet.",
      es: "Listón de seda atado a mano, combinado con el ramo.",
    },
    description: {
      en: "Sand-washed silk ribbon, tied at the stem by Maky.",
      es: "Listón de seda lavada a mano, atado al tallo por Maky.",
    },
    images: [{
      src: "/products/x-ribbon-silk.jpg",
      alt: { en: "Silk ribbon", es: "Listón de seda" },
      aspect: "1/1",
    }],
    variants: [{ id: "default", label: { en: "Silk ribbon", es: "Listón de seda" }, priceCents: 600 }],
    tags: ["same-day"],
    occasions: ["just-because"],
    colorFamily: ["white"],
    active: true,
    seo: {
      title: { en: "Silk ribbon | Diva Flowers", es: "Listón de seda | Diva Flowers" },
      description: { en: "Hand-tied silk ribbon for your arrangement.", es: "Listón de seda atado a mano para tu arreglo." },
    },
  },
  {
    id: "x-chocolates-mini",
    slug: "mini-chocolates",
    addedAt: "2026-05-02",
    title: { en: "Mini chocolates (4 pieces)", es: "Mini chocolates (4 piezas)" },
    category: "gifts",
    giftExtra: true,
    blurb: {
      en: "Four single-origin chocolates from a Long Island chocolatier.",
      es: "Cuatro chocolates de origen único de un chocolatero de Long Island.",
    },
    description: {
      en: "Four hand-selected chocolates from our local chocolatier, packed alongside the arrangement.",
      es: "Cuatro chocolates seleccionados a mano de nuestro chocolatero local, empacados con el arreglo.",
    },
    images: [{
      src: "/products/x-chocolates-mini.jpg",
      alt: { en: "Mini chocolates", es: "Mini chocolates" },
      aspect: "1/1",
    }],
    variants: [{ id: "default", label: { en: "Mini chocolates", es: "Mini chocolates" }, priceCents: 800 }],
    tags: ["same-day"],
    occasions: [],
    colorFamily: ["white"],
    active: true,
    seo: {
      title: { en: "Mini chocolates | Diva Flowers", es: "Mini chocolates | Diva Flowers" },
      description: { en: "Four-piece chocolate add-on from a Long Island chocolatier.", es: "Caja de cuatro chocolates de un chocolatero de Long Island." },
    },
  },
  {
    id: "p-bou-rose-red-wrap",
    slug: "wrapped-red-roses",
    addedAt: "2026-05-25",
    title: { en: "Wrapped Red Roses", es: "Rosas Rojas Wrapped" },
    category: "bouquets",
    blurb: {
      en: "Twelve long-stem red roses, hand-tied and wrapped — the classic, done right.",
      es: "Doce rosas rojas de tallo largo, atadas a mano y envueltas — el clásico, hecho como debe ser.",
    },
    description: {
      en: "A dozen long-stem red roses, cut that morning and wrapped in matte paper — no plastic ribbon, no theatrics. The gift that says it was thought through before leaving the office. Add the ceramic base for the kind of arrangement that stays standing on the table all week. Order before 2pm and they go out today on Long Island.",
      es: "Una docena de rosas rojas de tallo largo, cortadas esa misma mañana y envueltas en papel mate — sin cinta plástica, sin floritura. El regalo que demuestra que fue pensado antes de salir de la oficina. Añade la base cerámica para que se mantenga firme en la mesa toda la semana. Pídelas antes de las 2pm y salen hoy mismo en Long Island.",
    },
    images: [
      {
        src: "/products/dozen-roses-bouquet.jpg",
        alt: { en: "Twelve red roses wrapped in matte paper, tied with cord", es: "Doce rosas rojas envueltas en papel mate, atadas con cordón" },
        aspect: "4/5",
      },
    ],
    variants: [
      { id: "wrapped", label: { en: "Wrapped — 12 red roses", es: "Wrapped — 12 rosas rojas" }, priceCents: 8000 },
    ],
    addOns: [
      { id: "ceramic-base", label: { en: "Add ceramic base", es: "Añadir base cerámica" }, priceCents: 1500 },
    ],
    tags: ["same-day", "staff-pick"],
    occasions: ["birthday", "anniversary", "romance", "congrats", "just-because", "mothers-day", "thinking-of-you"],
    colorFamily: ["red"],
    active: true,
    seo: {
      title: { en: "Wrapped Red Roses — Dozen Hand-Tied | Diva Flowers", es: "Rosas Rojas Wrapped — Docena Atada a Mano | Diva Flowers" },
      description: {
        en: "Twelve hand-tied red roses, paper wrapped. Optional ceramic base. Same-day delivery on Long Island.",
        es: "Doce rosas rojas atadas a mano y envueltas en papel. Base cerámica opcional. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-rose-color-wrap",
    slug: "wrapped-roses-colored",
    addedAt: "2026-05-25",
    title: { en: "Wrapped Roses — Pick a Color", es: "Rosas Wrapped — Elige el Color" },
    category: "bouquets",
    blurb: {
      en: "A dozen roses in the color that suits the day — pink, yellow, white, or mixed.",
      es: "Una docena de rosas en el color que el día pida — rosadas, amarillas, blancas o mixtas.",
    },
    description: {
      en: "Twelve roses hand-tied and wrapped in matte paper, in the color you choose. Blush pink for the romance that takes its time, sunny yellow for the friend who needs a Tuesday, ivory white for the win you're celebrating, or mixed for the day that's all of it. Add the ceramic base for tabletop staying power. Same-day Long Island delivery on orders before 2pm.",
      es: "Una docena de rosas atadas a mano y envueltas en papel mate, en el color que elijas. Rosado pálido para el romance que se toma su tiempo, amarillo soleado para la amiga que necesita un martes, blanco marfil para las felicitaciones, o mixto para el día que es todo a la vez. Añade la base cerámica para que aguante en la mesa. Entrega el mismo día en Long Island antes de las 2pm.",
    },
    images: [
      {
        src: "/products/dozen-roses-in-pink.png",
        alt: { en: "Twelve pink roses wrapped in matte paper", es: "Doce rosas rosadas envueltas en papel mate" },
        aspect: "4/5",
      },
      {
        src: "/products/dozen-roses-in-yellow.png",
        alt: { en: "Twelve yellow roses wrapped in matte paper", es: "Doce rosas amarillas envueltas en papel mate" },
        aspect: "4/5",
      },
      {
        src: "/products/dozen-roses-in-white.png",
        alt: { en: "Twelve white roses wrapped in matte paper", es: "Doce rosas blancas envueltas en papel mate" },
        aspect: "4/5",
      },
      {
        src: "/products/dozen-roses-in-multi-color.jpg",
        alt: { en: "Twelve mixed-color roses wrapped in matte paper", es: "Doce rosas de colores mixtos envueltas en papel mate" },
        aspect: "4/5",
      },
    ],
    variants: [
      { id: "pink", label: { en: "Pink (12)", es: "Rosadas (12)" }, priceCents: 7500 },
      { id: "yellow", label: { en: "Yellow (12)", es: "Amarillas (12)" }, priceCents: 7500 },
      { id: "white", label: { en: "White (12)", es: "Blancas (12)" }, priceCents: 7500 },
      { id: "mixed", label: { en: "Mixed (12)", es: "Mixtas (12)" }, priceCents: 7500 },
    ],
    addOns: [
      { id: "ceramic-base", label: { en: "Add ceramic base", es: "Añadir base cerámica" }, priceCents: 1500 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "anniversary", "romance", "congrats", "just-because", "mothers-day", "thinking-of-you"],
    colorFamily: ["pink", "white", "mixed"],
    active: true,
    seo: {
      title: { en: "Wrapped Roses by Color — Dozen Hand-Tied | Diva Flowers", es: "Rosas Wrapped por Color — Docena Atada a Mano | Diva Flowers" },
      description: {
        en: "Twelve hand-tied roses in your choice of color: pink, yellow, white, or mixed. Optional ceramic base. Same-day Long Island.",
        es: "Doce rosas atadas a mano en el color que elijas: rosado, amarillo, blanco o mixto. Base cerámica opcional. Mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-bou-flag-roses",
    slug: "american-flag-roses",
    addedAt: "2026-09-03",
    title: { en: "American Flag Roses", es: "Rosas Bandera Americana" },
    category: "bouquets",
    blurb: {
      en: "A hand-built American flag in red, white, and blue roses — stars and stripes, stem by stem.",
      es: "Una bandera americana hecha a mano en rosas rojas, blancas y azules — barras y estrellas, tallo a tallo.",
    },
    description: {
      en: "Dozens of roses arranged into the Stars and Stripes: royal-blue roses set with white stars for the union, red and white roses laid in stripes, all cradled in crisp white wrap and finished with a red-white-and-blue ribbon. A showpiece for the Fourth of July, Memorial Day, Veterans Day, or a proud welcome home. Made to order — reserve at least 24 hours ahead so we can source the blue roses. Hand-delivered on Long Island.",
      es: "Docenas de rosas dispuestas como la bandera de Estados Unidos: rosas azul rey con estrellas blancas para el cantón, y rosas rojas y blancas en franjas, todo envuelto en papel blanco impecable y rematado con un listón rojo, blanco y azul. Una pieza estrella para el 4 de Julio, Memorial Day, el Día de los Veteranos o una bienvenida a casa. Hecho por encargo — reserva con al menos 24 horas para poder conseguir las rosas azules. Entrega a mano en Long Island.",
    },
    images: [
      {
        src: "/products/american-flag-roses.jpg",
        alt: { en: "American flag bouquet of red, white, and blue roses wrapped in white paper", es: "Ramo bandera americana de rosas rojas, blancas y azules envuelto en papel blanco" },
        aspect: "4/5",
      },
      {
        src: "/products/american-flag-roses-2.jpg",
        alt: { en: "American flag rose bouquet, front view", es: "Ramo bandera americana de rosas, vista frontal" },
        aspect: "4/5",
      },
      {
        src: "/products/american-flag-roses-3.jpg",
        alt: { en: "American flag rose bouquet seen from above", es: "Ramo bandera americana de rosas visto desde arriba" },
        aspect: "4/5",
      },
    ],
    variants: [
      { id: "grand", label: { en: "American flag bouquet", es: "Ramo bandera americana" }, priceCents: 40000 },
    ],
    tags: ["seasonal"],
    occasions: ["congrats", "graduation"],
    colorFamily: ["red", "white", "mixed"],
    active: true,
    seo: {
      title: { en: "American Flag Roses — Red, White & Blue Bouquet | Diva Flowers", es: "Rosas Bandera Americana — Ramo Rojo, Blanco y Azul | Diva Flowers" },
      description: {
        en: "A hand-built American flag in red, white, and blue roses. Made to order for the Fourth of July, Memorial Day, and Veterans Day. Hand-delivered on Long Island.",
        es: "Una bandera americana hecha a mano en rosas rojas, blancas y azules. Por encargo para el 4 de Julio, Memorial Day y el Día de los Veteranos. Entrega a mano en Long Island.",
      },
    },
  },
  {
    id: "p-bou-100-roses",
    slug: "100-roses",
    addedAt: "2026-09-03",
    title: { en: "100 Roses", es: "100 Rosas" },
    category: "bouquets",
    blurb: {
      en: "One hundred roses in reds, pinks, and creams — crowned with a crystal tiara and gold butterflies.",
      es: "Cien rosas en rojos, rosados y cremas — coronadas con una tiara de cristales y mariposas doradas.",
    },
    description: {
      en: "A hundred roses in every shade from deep red to blush and cream, hand-tied into one enormous domed bouquet, wrapped in blush-and-gold paper and finished with a satin bow. We crown it with a crystal tiara and set gold butterflies among the blooms — the grand gesture for a quinceañera, an anniversary, a proposal, or a birthday no one forgets. Made to order — reserve at least 24 hours ahead. Hand-delivered on Long Island.",
      es: "Cien rosas en todos los tonos, del rojo intenso al rosa empolvado y el crema, atadas a mano en un enorme ramo abovedado, envuelto en papel rosa y dorado y rematado con un moño de satín. Lo coronamos con una tiara de cristales y colocamos mariposas doradas entre las flores — el gesto grande para unos quince, un aniversario, una propuesta o un cumpleaños inolvidable. Hecho por encargo — reserva con al menos 24 horas. Entrega a mano en Long Island.",
    },
    images: [
      {
        src: "/products/hundred-roses.jpg",
        alt: { en: "Bouquet of 100 pink, red, and cream roses with a crystal tiara and gold butterflies", es: "Ramo de 100 rosas rosadas, rojas y crema con tiara de cristales y mariposas doradas" },
        aspect: "4/5",
      },
      {
        src: "/products/hundred-roses-2.jpg",
        alt: { en: "100-rose bouquet, front view", es: "Ramo de 100 rosas, vista frontal" },
        aspect: "16/9",
      },
      {
        src: "/products/hundred-roses-3.jpg",
        alt: { en: "100-rose bouquet seen from above", es: "Ramo de 100 rosas visto desde arriba" },
        aspect: "4/5",
      },
    ],
    variants: [
      { id: "grand", label: { en: "100 roses", es: "100 rosas" }, priceCents: 50000 },
    ],
    tags: [],
    occasions: ["birthday", "anniversary", "romance", "congrats", "mothers-day"],
    colorFamily: ["pink", "red", "mixed"],
    active: true,
    seo: {
      title: { en: "100 Roses — Grand Bouquet with Crystal Tiara | Diva Flowers", es: "100 Rosas — Ramo Gigante con Tiara de Cristales | Diva Flowers" },
      description: {
        en: "One hundred roses in reds, pinks, and creams, crowned with a crystal tiara and gold butterflies. Made to order for quinceañeras, anniversaries, and proposals. Long Island.",
        es: "Cien rosas en rojos, rosados y cremas, coronadas con una tiara de cristales y mariposas doradas. Por encargo para quinceañeras, aniversarios y propuestas. Long Island.",
      },
    },
  },
  {
    id: "p-sym-wreath-blue",
    slug: "tranquil-skies-wreath",
    addedAt: "2026-10-07",
    title: { en: "Tranquil Skies Wreath", es: "Corona Cielo Sereno" },
    category: "sympathy",
    blurb: {
      en: "A standing funeral wreath of white roses, lilies, and sky-blue hydrangea.",
      es: "Una corona fúnebre de pie con rosas blancas, lirios y hortensia azul cielo.",
    },
    description: {
      en: "A full standing wreath for the service — ivory roses, white oriental lilies, lisianthus, and spray chrysanthemums woven through sky-blue hydrangea and delphinium, with a touch of baby's breath. Finished with a sky-blue satin bow and long ribbons, and set on an easel so it stands with dignity beside the family. A calm, luminous tribute for a funeral, wake, or memorial. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Una corona de pie completa para el servicio — rosas marfil, lirios orientales blancos, lisianthus y crisantemos de rama entretejidos con hortensia y delphinium azul cielo, con un toque de nube. Rematada con un moño de satín azul cielo y cintas largas, y montada en un atril para que se mantenga digna junto a la familia. Un homenaje sereno y luminoso para un funeral, velorio o servicio memorial. Hecha a mano en nuestra tienda y entregada en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      {
        src: "/products/tranquil-skies-wreath.jpg",
        alt: { en: "Standing funeral wreath of white roses, lilies, and blue hydrangea with sky-blue ribbons on an easel", es: "Corona fúnebre de pie con rosas blancas, lirios y hortensia azul con cintas azul cielo sobre un atril" },
        aspect: "4/5",
      },
    ],
    variants: [
      { id: "standing", label: { en: "Standing wreath", es: "Corona de pie" }, priceCents: 34999 },
    ],
    tags: [],
    occasions: ["sympathy"],
    colorFamily: ["white", "pastel"],
    active: true,
    seo: {
      title: { en: "Tranquil Skies — White Rose & Blue Hydrangea Funeral Wreath | Diva Flowers", es: "Cielo Sereno — Corona Fúnebre de Rosas Blancas e Hortensia | Diva Flowers" },
      description: {
        en: "Standing funeral wreath of white roses, lilies, and sky-blue hydrangea on an easel. Delivered to funeral homes and churches across Long Island.",
        es: "Corona fúnebre de pie con rosas blancas, lirios y hortensia azul cielo sobre atril. Entrega en funerarias e iglesias de Long Island.",
      },
    },
  },
  {
    id: "p-sym-cross-red",
    slug: "crimson-grace-cross",
    addedAt: "2026-10-07",
    title: { en: "Crimson Grace Cross", es: "Cruz Gracia Carmesí" },
    category: "sympathy",
    blurb: {
      en: "A standing cross of white chrysanthemums with a cascade of red roses.",
      es: "Una cruz de pie de crisantemos blancos con una cascada de rosas rojas.",
    },
    description: {
      en: "A standing funeral cross built from a solid field of white chrysanthemums, crossed by a cascade of deep red roses that spills from the top arm down the side, set with white satin loops, folded aspidistra leaves, and trailing Italian ruscus. Mounted on an easel for the service. A tribute of faith and love for a funeral, wake, or memorial mass. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Una cruz fúnebre de pie construida con un campo compacto de crisantemos blancos, atravesada por una cascada de rosas rojas intensas que cae desde el brazo superior por el costado, con lazadas de satín blanco, hojas de aspidistra plegadas y ruscus italiano colgante. Montada en un atril para el servicio. Un homenaje de fe y amor para un funeral, velorio o misa memorial. Hecha a mano en nuestra tienda y entregada en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      {
        src: "/products/crimson-grace-cross.jpg",
        alt: { en: "Standing funeral cross of white chrysanthemums with a cascade of red roses on an easel", es: "Cruz fúnebre de pie de crisantemos blancos con una cascada de rosas rojas sobre un atril" },
        aspect: "4/5",
      },
      {
        src: "/products/crimson-grace-cross-2.jpg",
        alt: { en: "Crimson Grace Cross, full view on its easel", es: "Cruz Gracia Carmesí, vista completa sobre su atril" },
        aspect: "4/5",
      },
      {
        src: "/products/crimson-grace-cross-3.jpg",
        alt: { en: "Crimson Grace Cross, close-up of the red rose cascade", es: "Cruz Gracia Carmesí, detalle de la cascada de rosas rojas" },
        aspect: "4/5",
      },
      {
        src: "/products/crimson-grace-cross-4.jpg",
        alt: { en: "Crimson Grace Cross, front view", es: "Cruz Gracia Carmesí, vista frontal" },
        aspect: "4/5",
      },
    ],
    variants: [
      { id: "standing", label: { en: "Standing cross", es: "Cruz de pie" }, priceCents: 39999 },
    ],
    tags: [],
    occasions: ["sympathy"],
    colorFamily: ["white", "red"],
    active: true,
    seo: {
      title: { en: "Crimson Grace — Red Rose & White Chrysanthemum Funeral Cross | Diva Flowers", es: "Gracia Carmesí — Cruz Fúnebre de Crisantemos y Rosas Rojas | Diva Flowers" },
      description: {
        en: "Standing funeral cross of white chrysanthemums with a cascade of red roses on an easel. Delivered to funeral homes and churches across Long Island.",
        es: "Cruz fúnebre de pie de crisantemos blancos con cascada de rosas rojas sobre atril. Entrega en funerarias e iglesias de Long Island.",
      },
    },
  },
  {
    id: "p-sym-peach-spray",
    slug: "peach-tribute-spray",
    addedAt: "2026-10-07",
    title: { en: "Peach Tribute Spray", es: "Tributo Melocotón" },
    category: "sympathy",
    blurb: {
      en: "A standing spray of peach and orange roses with white snapdragon and blue delphinium.",
      es: "Un tributo de pie de rosas melocotón y naranja con boca de dragón blanca y delphinium azul.",
    },
    description: {
      en: "A warm standing spray for the service — peach and orange roses and spray roses gathered with white snapdragon, blue delphinium, and soft green hydrangea, framed in long leaves and finished with a black-and-white satin bow and trailing ribbons. Set on an easel so it stands beside the family with quiet warmth. A tribute for a life remembered with gentleness, for a funeral, wake, or memorial. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Un tributo de pie cálido para el servicio — rosas melocotón y naranja y mini rosas reunidas con boca de dragón blanca, delphinium azul e hortensia verde suave, enmarcadas en hojas largas y rematadas con un moño de satín blanco y negro y cintas colgantes. Montado en un atril para acompañar a la familia con una calidez serena. Un homenaje para una vida recordada con ternura, para un funeral, velorio o servicio memorial. Hecho a mano en nuestra tienda y entregado en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/peach-tribute-spray.jpg", alt: { en: "Standing funeral spray of peach and orange roses with a black-and-white bow on an easel", es: "Tributo fúnebre de pie de rosas melocotón y naranja con moño blanco y negro sobre atril" }, aspect: "4/5" },
      { src: "/products/peach-tribute-spray-2.jpg", alt: { en: "Peach Tribute Spray, side view", es: "Tributo Melocotón, vista lateral" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standing", label: { en: "Standing spray", es: "Tributo de pie" }, priceCents: 40000 },
    ],
    tags: [],
    occasions: ["sympathy"],
    colorFamily: ["pastel", "white"],
    active: true,
    seo: {
      title: { en: "Peach Tribute — Peach Rose & Snapdragon Standing Spray | Diva Flowers", es: "Tributo Melocotón — Tributo de Pie de Rosas Melocotón | Diva Flowers" },
      description: {
        en: "Standing funeral spray of peach and orange roses, snapdragon, and delphinium on an easel. Delivered to funeral homes across Long Island.",
        es: "Tributo fúnebre de pie de rosas melocotón y naranja, boca de dragón y delphinium sobre atril. Entrega en funerarias de Long Island.",
      },
    },
  },
  {
    id: "p-sym-heart-color",
    slug: "heart-in-full-color",
    addedAt: "2026-10-07",
    title: { en: "Heart in Full Color", es: "Corazón de Colores" },
    category: "sympathy",
    blurb: {
      en: "An open-heart wreath of roses and gerbera daisies in every color, with a soft pink ribbon.",
      es: "Una corona de corazón abierto de rosas y gerberas de todos los colores, con cinta rosa suave.",
    },
    description: {
      en: "An open heart that celebrates a colorful life — roses and gerbera daisies in red, lavender, yellow, peach, and blush, woven with greenery and trailing bells of Ireland, finished with a soft pink satin bow. Set on an easel for the service. For the person who filled every room with warmth, sent to a funeral, wake, or celebration of life. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Un corazón abierto que celebra una vida llena de color — rosas y gerberas en rojo, lavanda, amarillo, melocotón y rosa, entretejidas con follaje y campanas de Irlanda colgantes, rematadas con un moño de satín rosa suave. Montado en un atril para el servicio. Para quien llenaba de calidez cada lugar, enviado a un funeral, velorio o celebración de vida. Hecho a mano en nuestra tienda y entregado en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/heart-in-full-color.jpg", alt: { en: "Open-heart funeral wreath of roses and gerbera daisies in many colors with a pink ribbon on an easel", es: "Corona fúnebre de corazón abierto de rosas y gerberas de colores con cinta rosa sobre atril" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standing", label: { en: "Standing heart", es: "Corazón en atril" }, priceCents: 30000 },
    ],
    tags: [],
    occasions: ["sympathy", "thank-you"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Heart in Full Color — Rose & Gerbera Funeral Heart | Diva Flowers", es: "Corazón de Colores — Corazón Fúnebre de Rosas y Gerberas | Diva Flowers" },
      description: {
        en: "Open-heart funeral wreath of colorful roses and gerbera daisies on an easel. Delivered to funeral homes across Long Island.",
        es: "Corona fúnebre de corazón abierto de rosas y gerberas de colores sobre atril. Entrega en funerarias de Long Island.",
      },
    },
  },
  {
    id: "p-sym-beloved-heart",
    slug: "beloved-heart",
    addedAt: "2026-10-07",
    title: { en: "Beloved Heart", es: "Corazón Amado" },
    category: "sympathy",
    blurb: {
      en: "A white hydrangea heart crossed by a cascade of deep-red roses and red satin ribbon.",
      es: "Un corazón de hortensias blancas atravesado por una cascada de rosas rojas y cinta de satín roja.",
    },
    description: {
      en: "A solid heart of white hydrangea crossed by a diagonal cascade of deep-red roses, finished with long red satin ribbons that can carry a name or a few words. Set on an easel for the service. The classic way to say love that does not end — for a spouse, a parent, or a grandparent, sent to a funeral, wake, or memorial. Tell us the words for the ribbon in your card message. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Un corazón macizo de hortensias blancas atravesado por una cascada diagonal de rosas rojas intensas, rematado con cintas largas de satín rojo que pueden llevar un nombre o unas palabras. Montado en un atril para el servicio. La forma clásica de decir un amor que no termina — para un esposo, una madre o un abuelo, enviado a un funeral, velorio o servicio memorial. Escríbenos las palabras de la cinta en el mensaje de la tarjeta. Hecho a mano en nuestra tienda y entregado en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/beloved-heart.jpg", alt: { en: "Funeral heart of white hydrangea with a diagonal cascade of red roses and red ribbons on an easel", es: "Corazón fúnebre de hortensias blancas con cascada diagonal de rosas rojas y cintas rojas sobre atril" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standing", label: { en: "Standing heart", es: "Corazón en atril" }, priceCents: 49999 },
    ],
    tags: [],
    occasions: ["sympathy"],
    colorFamily: ["white", "red"],
    active: true,
    seo: {
      title: { en: "Beloved Heart — White Hydrangea & Red Rose Funeral Heart | Diva Flowers", es: "Corazón Amado — Corazón de Hortensias y Rosas Rojas | Diva Flowers" },
      description: {
        en: "Funeral heart of white hydrangea with a cascade of red roses on an easel. Delivered to funeral homes across Long Island.",
        es: "Corazón fúnebre de hortensias blancas con cascada de rosas rojas sobre atril. Entrega en funerarias de Long Island.",
      },
    },
  },
  {
    id: "p-sym-tender-heart",
    slug: "tender-heart",
    addedAt: "2026-10-07",
    title: { en: "Tender Heart", es: "Corazón Tierno" },
    category: "sympathy",
    blurb: {
      en: "A solid heart of pink and lavender roses on a fan of palm.",
      es: "Un corazón macizo de rosas rosadas y lavanda sobre un abanico de palma.",
    },
    description: {
      en: "A solid heart built rose by rose in pink, blush, and lavender, set on a full fan of palm and finished with pink satin bows at the base of the easel. Soft, full, and unmistakably gentle — for a mother, a daughter, a sister, or a friend who was all tenderness, sent to a funeral, wake, or memorial service. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Un corazón macizo hecho rosa por rosa en tonos rosados, rubor y lavanda, sobre un abanico de palma y rematado con moños de satín rosa al pie del atril. Suave, lleno e inconfundiblemente tierno — para una madre, una hija, una hermana o una amiga que fue pura ternura, enviado a un funeral, velorio o servicio memorial. Hecho a mano en nuestra tienda y entregado en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/tender-heart.jpg", alt: { en: "Solid funeral heart of pink and lavender roses on a fan of palm with pink bows on an easel", es: "Corazón fúnebre macizo de rosas rosadas y lavanda sobre abanico de palma con moños rosados sobre atril" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standing", label: { en: "Standing heart", es: "Corazón en atril" }, priceCents: 54999 },
    ],
    tags: [],
    occasions: ["sympathy"],
    colorFamily: ["pink"],
    active: true,
    seo: {
      title: { en: "Tender Heart — Pink & Lavender Rose Funeral Heart | Diva Flowers", es: "Corazón Tierno — Corazón Fúnebre de Rosas Rosadas | Diva Flowers" },
      description: {
        en: "Solid funeral heart of pink and lavender roses on a fan of palm, on an easel. Delivered to funeral homes across Long Island.",
        es: "Corazón fúnebre macizo de rosas rosadas y lavanda sobre palma, en atril. Entrega en funerarias de Long Island.",
      },
    },
  },
  {
    id: "p-sym-crimson-heart",
    slug: "crimson-heart",
    addedAt: "2026-10-07",
    title: { en: "Crimson Heart", es: "Corazón Carmesí" },
    category: "sympathy",
    blurb: {
      en: "A white hydrangea heart broken by a bold diagonal of red roses and trailing amaranthus.",
      es: "Un corazón de hortensias blancas atravesado por una diagonal de rosas rojas y amaranto colgante.",
    },
    description: {
      en: "A heart of white hydrangea broken by a bold diagonal of deep-red roses that spills into trailing red amaranthus and long satin ribbons. Grief and love side by side, set on an easel for the service. A strong, dramatic tribute for a funeral, wake, or memorial mass. Tell us the words for the ribbon in your card message. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Un corazón de hortensias blancas atravesado por una diagonal intensa de rosas rojas que cae en amaranto rojo colgante y cintas largas de satín. El duelo y el amor juntos, montado en un atril para el servicio. Un homenaje fuerte y dramático para un funeral, velorio o misa memorial. Escríbenos las palabras de la cinta en el mensaje de la tarjeta. Hecho a mano en nuestra tienda y entregado en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/crimson-heart.jpg", alt: { en: "Funeral heart of white hydrangea with a bold diagonal of red roses and trailing amaranthus on an easel", es: "Corazón fúnebre de hortensias blancas con diagonal de rosas rojas y amaranto colgante sobre atril" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standing", label: { en: "Standing heart", es: "Corazón en atril" }, priceCents: 54999 },
    ],
    tags: [],
    occasions: ["sympathy"],
    colorFamily: ["white", "red"],
    active: true,
    seo: {
      title: { en: "Crimson Heart — Red Rose & White Hydrangea Funeral Heart | Diva Flowers", es: "Corazón Carmesí — Corazón Fúnebre de Rosas Rojas y Amaranto | Diva Flowers" },
      description: {
        en: "Funeral heart of white hydrangea with red roses and trailing amaranthus on an easel. Delivered to funeral homes across Long Island.",
        es: "Corazón fúnebre de hortensias blancas con rosas rojas y amaranto sobre atril. Entrega en funerarias de Long Island.",
      },
    },
  },
  {
    id: "p-sym-chapel-white",
    slug: "chapel-white",
    addedAt: "2026-10-07",
    title: { en: "Chapel White", es: "Blanco de Capilla" },
    category: "sympathy",
    blurb: {
      en: "A classic white standing spray of roses, snapdragon, and lilies, framed in palm.",
      es: "Un clásico tributo blanco de pie con rosas, boca de dragón y lirios, enmarcado en palma.",
    },
    description: {
      en: "A classic all-white standing spray — white roses, snapdragon, oriental lilies, and hydrangea set in a frame of palm fronds, finished with white satin bows on the easel. Composure and peace for the front of the chapel, and a tribute that suits any faith or tradition. For a funeral, wake, or memorial service. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Un clásico tributo de pie todo en blanco — rosas blancas, boca de dragón, lirios orientales e hortensia en un marco de hojas de palma, rematado con moños de satín blanco en el atril. Serenidad y paz para el frente de la capilla, y un homenaje que acompaña cualquier fe o tradición. Para un funeral, velorio o servicio memorial. Hecho a mano en nuestra tienda y entregado en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/chapel-white.jpg", alt: { en: "Classic all-white standing funeral spray of roses, snapdragon, and lilies framed in palm on an easel", es: "Tributo fúnebre de pie todo en blanco de rosas, boca de dragón y lirios enmarcado en palma sobre atril" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standing", label: { en: "Standing spray", es: "Tributo de pie" }, priceCents: 39999 },
    ],
    tags: [],
    occasions: ["sympathy"],
    colorFamily: ["white"],
    active: true,
    seo: {
      title: { en: "Chapel White — Rose & Lily All-White Standing Spray | Diva Flowers", es: "Blanco de Capilla — Tributo de Pie de Rosas y Lirios Blancos | Diva Flowers" },
      description: {
        en: "All-white standing funeral spray of roses, snapdragon, and lilies framed in palm. Delivered to funeral homes across Long Island.",
        es: "Tributo fúnebre de pie todo en blanco de rosas, boca de dragón y lirios. Entrega en funerarias de Long Island.",
      },
    },
  },
  {
    id: "p-sym-golden-grace",
    slug: "golden-grace",
    addedAt: "2026-10-07",
    title: { en: "Golden Grace", es: "Gracia Dorada" },
    category: "sympathy",
    blurb: {
      en: "A standing spray of golden roses, bells of Ireland, and monstera.",
      es: "Un tributo de pie de rosas doradas, campanas de Irlanda y monstera.",
    },
    description: {
      en: "A tall standing spray built on golden-yellow roses, with bells of Ireland rising above and broad monstera and palm leaves around them, finished with pale yellow bows on the easel. Warmth for a life remembered in sunlight — a bright, hopeful tribute for a funeral, wake, or celebration of life. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Un tributo de pie alto sobre rosas amarillo dorado, con campanas de Irlanda que se elevan y hojas anchas de monstera y palma alrededor, rematado con moños amarillo pálido en el atril. Calidez para una vida recordada en la luz — un homenaje luminoso y esperanzador para un funeral, velorio o celebración de vida. Hecho a mano en nuestra tienda y entregado en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/golden-grace.jpg", alt: { en: "Standing funeral spray of yellow roses with bells of Ireland and monstera leaves on an easel", es: "Tributo fúnebre de pie de rosas amarillas con campanas de Irlanda y hojas de monstera sobre atril" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standing", label: { en: "Standing spray", es: "Tributo de pie" }, priceCents: 29999 },
    ],
    tags: [],
    occasions: ["sympathy"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Golden Grace — Yellow Rose Standing Funeral Spray | Diva Flowers", es: "Gracia Dorada — Tributo de Pie de Rosas Amarillas | Diva Flowers" },
      description: {
        en: "Standing funeral spray of yellow roses, bells of Ireland, and monstera on an easel. Delivered to funeral homes across Long Island.",
        es: "Tributo fúnebre de pie de rosas amarillas, campanas de Irlanda y monstera. Entrega en funerarias de Long Island.",
      },
    },
  },
  {
    id: "p-sym-twilight-orchid",
    slug: "twilight-orchid",
    addedAt: "2026-10-07",
    title: { en: "Twilight Orchid", es: "Orquídea de Crepúsculo" },
    category: "sympathy",
    blurb: {
      en: "A tall standing spray of purple dendrobium orchids, lavender roses, and white hydrangea.",
      es: "Un tributo de pie alto de orquídeas dendrobium moradas, rosas lavanda e hortensias blancas.",
    },
    description: {
      en: "A grand standing spray in twilight tones — cascades of purple dendrobium orchids with lavender roses, stock, and white hydrangea, set over lush aspidistra greens. Abundant and elegant, a statement tribute that fills the front of the room. For a funeral, wake, or memorial service. Please allow extra time to source the orchids. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Un gran tributo de pie en tonos de crepúsculo — cascadas de orquídeas dendrobium moradas con rosas lavanda, alhelí e hortensias blancas, sobre follaje frondoso de aspidistra. Abundante y elegante, un homenaje que llena el frente de la sala. Para un funeral, velorio o servicio memorial. Danos tiempo extra para conseguir las orquídeas. Hecho a mano en nuestra tienda y entregado en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/twilight-orchid.jpg", alt: { en: "Tall standing funeral spray of purple dendrobium orchids, lavender roses, and white hydrangea", es: "Tributo fúnebre de pie alto de orquídeas dendrobium moradas, rosas lavanda e hortensias blancas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standing", label: { en: "Standing spray", es: "Tributo de pie" }, priceCents: 119999 },
    ],
    tags: [],
    occasions: ["sympathy"],
    colorFamily: ["pink", "pastel"],
    active: true,
    seo: {
      title: { en: "Twilight Orchid — Purple Orchid & Rose Standing Spray | Diva Flowers", es: "Orquídea de Crepúsculo — Tributo de Pie de Orquídeas Moradas | Diva Flowers" },
      description: {
        en: "Grand standing funeral spray of purple dendrobium orchids, lavender roses, and white hydrangea. Delivered across Long Island.",
        es: "Gran tributo fúnebre de pie de orquídeas moradas, rosas lavanda e hortensias blancas. Entrega en Long Island.",
      },
    },
  },
  {
    id: "p-sym-amethyst-orchid",
    slug: "amethyst-orchid",
    addedAt: "2026-10-07",
    title: { en: "Amethyst Orchid", es: "Orquídea Amatista" },
    category: "sympathy",
    blurb: {
      en: "A white floral tribute with a cascade of fuchsia orchids, rooted in white roses and calla lilies.",
      es: "Un tributo floral blanco con una cascada de orquídeas fucsia, anclado en rosas blancas y calas.",
    },
    description: {
      en: "A grand tribute in three parts — a solid white floral top, a cascade of fuchsia dendrobium orchids and calla lilies down the center, and a full base of white roses, calla lilies, and baby's breath. Striking and serene at once, made for the front of the chapel. For a funeral, wake, or memorial service. Please allow extra time to source the orchids. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Un gran tributo en tres partes — una parte superior floral blanca y maciza, una cascada de orquídeas dendrobium fucsia y calas por el centro, y una base llena de rosas blancas, calas y nube. Impactante y sereno a la vez, hecho para el frente de la capilla. Para un funeral, velorio o servicio memorial. Danos tiempo extra para conseguir las orquídeas. Hecho a mano en nuestra tienda y entregado en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/amethyst-orchid.jpg", alt: { en: "Tall funeral tribute with a white floral top, a cascade of fuchsia orchids, and a base of white roses and calla lilies", es: "Tributo fúnebre alto con parte superior blanca, cascada de orquídeas fucsia y base de rosas blancas y calas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standing", label: { en: "Standing tribute", es: "Tributo en atril" }, priceCents: 149999 },
    ],
    tags: [],
    occasions: ["sympathy"],
    colorFamily: ["white", "pink"],
    active: true,
    seo: {
      title: { en: "Amethyst Orchid — Fuchsia Orchid & White Rose Funeral Tribute | Diva Flowers", es: "Orquídea Amatista — Tributo de Orquídeas y Rosas Blancas | Diva Flowers" },
      description: {
        en: "Grand funeral tribute with fuchsia orchids, white roses, and calla lilies. Delivered to funeral homes across Long Island.",
        es: "Gran tributo fúnebre de orquídeas fucsia, rosas blancas y calas. Entrega en funerarias de Long Island.",
      },
    },
  },
  {
    id: "p-sym-sunflower-tribute",
    slug: "sunflower-tribute",
    addedAt: "2026-10-07",
    title: { en: "Sunflower Tribute", es: "Tributo de Girasoles" },
    category: "sympathy",
    blurb: {
      en: "A warm standing spray of sunflowers, orange roses, and white hydrangea.",
      es: "Un tributo de pie cálido de girasoles, rosas naranja e hortensia blanca.",
    },
    description: {
      en: "A warm, bright standing spray — sunflowers and orange roses over white hydrangea and chrysanthemums, with red carnations and baby's breath, finished with an orange-and-white striped bow and long ribbons. A luminous remembrance for someone who brought light to everyone around them. For a funeral, wake, or celebration of life. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Un tributo de pie cálido y luminoso — girasoles y rosas naranja sobre hortensias y crisantemos blancos, con claveles rojos y nube, rematado con un moño a rayas naranja y blanco y cintas largas. Un recuerdo luminoso para alguien que llenaba de luz a todos a su alrededor. Para un funeral, velorio o celebración de vida. Hecho a mano en nuestra tienda y entregado en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/sunflower-tribute.jpg", alt: { en: "Standing funeral spray of sunflowers, orange roses, and white hydrangea with red carnations and a striped bow", es: "Tributo fúnebre de pie de girasoles, rosas naranja e hortensia blanca con claveles rojos y moño a rayas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standing", label: { en: "Standing spray", es: "Tributo de pie" }, priceCents: 49999 },
    ],
    tags: [],
    occasions: ["sympathy"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Sunflower Tribute — Sunflower & Orange Rose Standing Spray | Diva Flowers", es: "Tributo de Girasoles — Tributo de Pie con Girasoles y Rosas | Diva Flowers" },
      description: {
        en: "Standing funeral spray of sunflowers, orange roses, and white hydrangea. Delivered to funeral homes across Long Island.",
        es: "Tributo fúnebre de pie de girasoles, rosas naranja e hortensia blanca. Entrega en funerarias de Long Island.",
      },
    },
  },
  {
    id: "p-sym-blue-remembrance",
    slug: "blue-remembrance",
    addedAt: "2026-10-07",
    title: { en: "Blue Remembrance", es: "Recuerdo Azul" },
    category: "sympathy",
    blurb: {
      en: "A standing spray of white hydrangea and orange roses with blue thistle and delphinium.",
      es: "Un tributo de pie de hortensias blancas y rosas naranja con cardo azul y delphinium.",
    },
    description: {
      en: "A tall standing spray of white hydrangea and orange roses, accented with blue thistle, delphinium, and bells of Ireland, finished with a blue-and-white striped ribbon. Strong and steady — a fitting tribute for a father, a veteran, or a friend whose team colors you will always remember. For a funeral, wake, or memorial service. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Un tributo de pie alto de hortensias blancas y rosas naranja, con acentos de cardo azul, delphinium y campanas de Irlanda, rematado con una cinta a rayas azul y blanca. Firme y sereno — un homenaje para un padre, un veterano o un amigo cuyos colores siempre recordarás. Para un funeral, velorio o servicio memorial. Hecho a mano en nuestra tienda y entregado en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/blue-remembrance.jpg", alt: { en: "Standing funeral spray of white hydrangea and orange roses with blue thistle, delphinium, and a blue-and-white ribbon", es: "Tributo fúnebre de pie de hortensias blancas y rosas naranja con cardo azul, delphinium y cinta azul y blanca" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standing", label: { en: "Standing spray", es: "Tributo de pie" }, priceCents: 49999 },
    ],
    tags: [],
    occasions: ["sympathy"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Blue Remembrance — Hydrangea & Orange Rose Standing Spray | Diva Flowers", es: "Recuerdo Azul — Tributo de Pie de Hortensias y Rosas Naranja | Diva Flowers" },
      description: {
        en: "Standing funeral spray of white hydrangea, orange roses, blue thistle, and delphinium. Delivered across Long Island.",
        es: "Tributo fúnebre de pie de hortensias blancas, rosas naranja, cardo azul y delphinium. Entrega en Long Island.",
      },
    },
  },
  {
    id: "p-sym-personal-tribute",
    slug: "personal-tribute",
    addedAt: "2026-10-07",
    title: { en: "Personal Tribute", es: "Tributo Personalizado" },
    category: "sympathy",
    blurb: {
      en: "A tall blue-and-white rose tribute with personalized sashes.",
      es: "Un tributo alto de rosas en azul y blanco con bandas personalizadas.",
    },
    description: {
      en: "A tall standing tribute of blue and white roses with orchids and palm, carrying two hand-lettered sashes with the words you choose — a name, \"We Love You,\" or a family's goodbye. For the farewell that needs the name spoken aloud, sent to a funeral, wake, or memorial. Tell us the words for the sashes in your card message. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Un tributo alto de pie de rosas azules y blancas con orquídeas y palma, con dos bandas rotuladas con las palabras que elijas — un nombre, \"Te Queremos\" o la despedida de una familia. Para el adiós que necesita pronunciar el nombre, enviado a un funeral, velorio o servicio memorial. Escríbenos las palabras de las bandas en el mensaje de la tarjeta. Hecho a mano en nuestra tienda y entregado en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/personal-tribute.jpg", alt: { en: "Tall blue-and-white funeral tribute of roses with hand-lettered sashes on an easel", es: "Tributo fúnebre alto de rosas en azul y blanco con bandas rotuladas sobre atril" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standing", label: { en: "Standing tribute", es: "Tributo en atril" }, priceCents: 39999 },
    ],
    tags: [],
    occasions: ["sympathy"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Personal Tribute — Blue & White Rose Tribute with Sashes | Diva Flowers", es: "Tributo Personalizado — Rosas Azules y Blancas con Bandas | Diva Flowers" },
      description: {
        en: "Tall blue-and-white rose funeral tribute with personalized sashes on an easel. Delivered across Long Island.",
        es: "Tributo fúnebre alto de rosas azules y blancas con bandas personalizadas. Entrega en Long Island.",
      },
    },
  },
  {
    id: "p-sym-eternal-white",
    slug: "eternal-white",
    addedAt: "2026-10-07",
    title: { en: "Eternal White", es: "Blanco Eterno" },
    category: "sympathy",
    blurb: {
      en: "A wide casket spray layered in white orchids, garden roses, and calla lilies.",
      es: "Un manto amplio en capas de orquídeas blancas, rosas de jardín y calas.",
    },
    description: {
      en: "A full casket spray layered entirely in white — dendrobium orchids, garden roses, calla lilies, gladiolus, and lilies, arranged long and low to rest across the casket. Abundance kept in white, the most dignified tribute a family can offer. Please order at least 24 hours ahead so we can source every stem. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Un manto fúnebre completo en capas todo en blanco — orquídeas dendrobium, rosas de jardín, calas, gladiolos y lirios, dispuestos largos y bajos para descansar sobre el ataúd. Abundancia mantenida en blanco, el homenaje más digno que una familia puede ofrecer. Pídelo con al menos 24 horas de anticipación para conseguir cada tallo. Hecho a mano en nuestra tienda y entregado en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/eternal-white.jpg", alt: { en: "Wide all-white casket spray of orchids, garden roses, gladiolus, and calla lilies", es: "Manto fúnebre amplio todo en blanco de orquídeas, rosas de jardín, gladiolos y calas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standing", label: { en: "Casket spray", es: "Manto fúnebre" }, priceCents: 249999 },
    ],
    tags: [],
    occasions: ["sympathy"],
    colorFamily: ["white"],
    active: true,
    seo: {
      title: { en: "Eternal White — Orchid & Calla Lily All-White Casket Spray | Diva Flowers", es: "Blanco Eterno — Manto Fúnebre de Orquídeas y Calas Blancas | Diva Flowers" },
      description: {
        en: "All-white casket spray of orchids, garden roses, and calla lilies. Order 24 hours ahead. Delivered across Long Island.",
        es: "Manto fúnebre todo en blanco de orquídeas, rosas de jardín y calas. Pídelo con 24 horas. Entrega en Long Island.",
      },
    },
  },
  {
    id: "p-sym-orchid-sunburst",
    slug: "orchid-sunburst-spray",
    addedAt: "2026-10-08",
    title: { en: "Orchid Sunburst Spray", es: "Sol de Orquídeas" },
    category: "sympathy",
    blurb: {
      en: "A grand standing spray of sunflowers, roses, and dendrobium orchids — with or without the orchids.",
      es: "Un gran tributo de pie de girasoles, rosas y orquídeas dendrobium — con o sin las orquídeas.",
    },
    description: {
      en: "A grand, joyful standing spray — sunflowers and red, peach, and yellow roses with bells of Ireland, purple chrysanthemums, and white snapdragon, opened wide in palm and aspidistra and finished with a black-and-white bow and long ribbons. Choose it with cascades of fuchsia and white dendrobium orchids for the full statement, or without them for a warm, sunlit tribute. For a funeral, wake, or celebration of life. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Un gran tributo de pie lleno de luz — girasoles y rosas rojas, melocotón y amarillas con campanas de Irlanda, crisantemos morados y boca de dragón blanca, abierto en palma y aspidistra y rematado con un moño blanco y negro y cintas largas. Elígelo con cascadas de orquídeas dendrobium fucsia y blancas para el gesto completo, o sin ellas para un homenaje cálido y luminoso. Para un funeral, velorio o celebración de vida. Hecho a mano en nuestra tienda y entregado en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/orchid-sunburst-spray.jpg", alt: { en: "Large standing funeral spray of sunflowers, fuchsia orchids, and red, peach, and yellow roses with a black-and-white bow", es: "Gran tributo fúnebre de pie de girasoles, orquídeas fucsia y rosas rojas, melocotón y amarillas con moño blanco y negro" }, aspect: "4/5" },
      { src: "/products/orchid-sunburst-spray-2.jpg", alt: { en: "Orchid Sunburst Spray on an easel", es: "Sol de Orquídeas sobre atril" }, aspect: "4/5" },
    ],
    variants: [
      { id: "with-orchids", label: { en: "With orchids", es: "Con orquídeas" }, priceCents: 69999, subtitle: { en: "Fuchsia and white dendrobium orchids throughout", es: "Orquídeas dendrobium fucsia y blancas por toda la pieza" } },
      { id: "no-orchids", label: { en: "Without orchids", es: "Sin orquídeas" }, priceCents: 39999, subtitle: { en: "Sunflowers, roses, and bells of Ireland", es: "Girasoles, rosas y campanas de Irlanda" } },
    ],
    tags: [],
    occasions: ["sympathy"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Orchid Sunburst — Sunflower & Orchid Standing Spray | Diva Flowers", es: "Sol de Orquídeas — Tributo de Pie de Girasoles y Orquídeas | Diva Flowers" },
      description: {
        en: "Grand standing funeral spray of sunflowers, roses, and dendrobium orchids, with or without orchids. Delivered across Long Island.",
        es: "Gran tributo fúnebre de pie de girasoles, rosas y orquídeas, con o sin orquídeas. Entrega en Long Island.",
      },
    },
  },
  {
    id: "p-sym-blush-embrace",
    slug: "blush-embrace-spray",
    addedAt: "2026-10-08",
    title: { en: "Blush Embrace Spray", es: "Abrazo Rubor" },
    category: "sympathy",
    blurb: {
      en: "An oval standing spray of cream and blush roses with white blooms, finished with a pink satin bow.",
      es: "Un tributo de pie ovalado de rosas crema y rubor con flores blancas, rematado con un moño de satín rosa.",
    },
    description: {
      en: "A soft oval standing spray — cream and blush garden roses with white chrysanthemums, carnations, daisies, alstroemeria, and baby's breath, framed in a halo of palm and finished with a wide pink satin bow and long ribbons. Gentle and luminous, a tribute for a mother, a grandmother, a sister, or a friend remembered for her tenderness. For a funeral, wake, or memorial. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Un tributo de pie ovalado y suave — rosas de jardín crema y rubor con crisantemos, claveles, margaritas, alstroemerias y nube blancas, enmarcado en un halo de palma y rematado con un amplio moño de satín rosa y cintas largas. Delicado y luminoso, un homenaje para una madre, una abuela, una hermana o una amiga recordada por su ternura. Para un funeral, velorio o servicio memorial. Hecho a mano en nuestra tienda y entregado en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/blush-embrace-spray.jpg", alt: { en: "Oval standing funeral spray of cream and blush roses and white flowers framed in palm with a pink bow", es: "Tributo fúnebre de pie ovalado de rosas crema y rubor y flores blancas enmarcado en palma con moño rosa" }, aspect: "4/5" },
      { src: "/products/blush-embrace-spray-2.jpg", alt: { en: "Blush Embrace Spray on an easel, full view", es: "Abrazo Rubor sobre atril, vista completa" }, aspect: "4/5" },
      { src: "/products/blush-embrace-spray-3.jpg", alt: { en: "Blush Embrace Spray, front view", es: "Abrazo Rubor, vista frontal" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standing", label: { en: "Standing spray", es: "Tributo de pie" }, priceCents: 39999 },
    ],
    tags: ["same-day"],
    occasions: ["sympathy"],
    colorFamily: ["white", "pink"],
    active: true,
    seo: {
      title: { en: "Blush Embrace — Blush Rose & White Standing Spray | Diva Flowers", es: "Abrazo Rubor — Tributo de Pie de Rosas Rubor y Blancas | Diva Flowers" },
      description: {
        en: "Oval standing funeral spray of cream and blush roses with white flowers and a pink bow. Same-day delivery across Long Island.",
        es: "Tributo fúnebre de pie de rosas crema y rubor con flores blancas y moño rosa. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-sym-garden-heart",
    slug: "garden-heart-wreath",
    addedAt: "2026-10-08",
    title: { en: "Garden Heart Wreath", es: "Corazón Jardín Vivo" },
    category: "sympathy",
    blurb: {
      en: "An open heart of yellow and orange roses, carnations, and purple lisianthus, like a garden in full bloom.",
      es: "Un corazón abierto de rosas amarillas y naranja, claveles y lisianthus morado, como un jardín en flor.",
    },
    description: {
      en: "An open heart that feels like a garden in full bloom — yellow and orange roses with fuchsia and pink carnations, purple lisianthus, red hypericum berries, statice, green dianthus, and baby's breath, set in variegated greens and finished with a white bow trimmed in black and gold. Set on an easel for the service. A bright tribute for someone who loved color and life, for a funeral, wake, or celebration of life. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Un corazón abierto que parece un jardín en plena floración — rosas amarillas y naranja con claveles fucsia y rosados, lisianthus morado, frutos rojos de hypericum, statice, dianthus verde y nube, en follaje variegado y rematado con un moño blanco con bordes negro y dorado. Montado en un atril para el servicio. Un homenaje luminoso para quien amaba el color y la vida, para un funeral, velorio o celebración de vida. Hecho a mano en nuestra tienda y entregado en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/garden-heart-wreath.jpg", alt: { en: "Open-heart funeral wreath of yellow and orange roses, carnations, and purple lisianthus with a white-and-black bow on an easel", es: "Corona fúnebre de corazón abierto de rosas amarillas y naranja, claveles y lisianthus morado con moño blanco y negro sobre atril" }, aspect: "4/5" },
      { src: "/products/garden-heart-wreath-2.jpg", alt: { en: "Garden Heart Wreath, close view", es: "Corazón Jardín Vivo, vista cercana" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standing", label: { en: "Standing heart", es: "Corazón en atril" }, priceCents: 49999 },
    ],
    tags: ["same-day"],
    occasions: ["sympathy"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Garden Heart — Yellow Rose & Carnation Funeral Heart | Diva Flowers", es: "Corazón Jardín Vivo — Corazón de Rosas Amarillas y Claveles | Diva Flowers" },
      description: {
        en: "Open-heart funeral wreath of yellow and orange roses, carnations, and lisianthus on an easel. Same-day delivery on Long Island.",
        es: "Corazón fúnebre abierto de rosas amarillas y naranja, claveles y lisianthus sobre atril. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-sym-cloud-cross",
    slug: "cloud-cross",
    addedAt: "2026-10-08",
    title: { en: "Cloud Cross", es: "Cruz de Nube" },
    category: "sympathy",
    blurb: {
      en: "A soft cross of white hydrangea and baby's breath with a cascade of red roses.",
      es: "Una cruz suave de hortensia blanca y nube con una cascada de rosas rojas.",
    },
    description: {
      en: "A standing cross as soft as a cloud — white hydrangea framed in baby's breath, crowned with a cluster of deep-red roses that falls in a cascade of roses and Italian ruscus down one side. Set on an easel for the service. A gentle tribute of faith and love for a funeral, wake, or memorial mass. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Una cruz de pie suave como una nube — hortensia blanca enmarcada en nube, coronada con un ramillete de rosas rojas intensas que cae en cascada de rosas y ruscus italiano por un costado. Montada en un atril para el servicio. Un homenaje sereno de fe y amor para un funeral, velorio o misa memorial. Hecho a mano en nuestra tienda y entregado en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/cloud-cross.jpg", alt: { en: "Standing funeral cross of white hydrangea and baby's breath with a cluster and cascade of red roses on an easel", es: "Cruz fúnebre de pie de hortensia blanca y nube con ramillete y cascada de rosas rojas sobre atril" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standing", label: { en: "Standing cross", es: "Cruz de pie" }, priceCents: 39999 },
    ],
    tags: ["same-day"],
    occasions: ["sympathy"],
    colorFamily: ["white", "red"],
    active: true,
    seo: {
      title: { en: "Cloud Cross — Hydrangea & Red Rose Funeral Cross | Diva Flowers", es: "Cruz de Nube — Cruz Fúnebre de Hortensias y Rosas Rojas | Diva Flowers" },
      description: {
        en: "Standing funeral cross of white hydrangea and baby's breath with red roses on an easel. Same-day delivery on Long Island.",
        es: "Cruz fúnebre de pie de hortensia blanca y nube con rosas rojas sobre atril. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-sym-paradise-basket",
    slug: "paradise-sympathy-basket",
    addedAt: "2026-10-08",
    title: { en: "Paradise Sympathy Basket", es: "Canasta del Paraíso" },
    category: "sympathy",
    blurb: {
      en: "A generous wicker basket with birds of paradise, orchids, sunflowers, roses, and lilies.",
      es: "Una canasta de mimbre generosa con aves del paraíso, orquídeas, girasoles, rosas y lirios.",
    },
    description: {
      en: "A generous sympathy basket in natural wicker — birds of paradise and cymbidium orchids rising above white phalaenopsis orchids, sunflowers, orange and fuchsia roses, stargazer lilies, red gerbera daisies, white carnations, and hydrangea, with greens that spill over the edge. Warm and full of life, it can be sent to the service or to the family's home. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Una canasta de condolencias generosa en mimbre natural — aves del paraíso y orquídeas cymbidium que se elevan sobre orquídeas phalaenopsis blancas, girasoles, rosas naranja y fucsia, lirios stargazer, gerberas rojas, claveles blancos e hortensia, con follaje que cae por el borde. Cálida y llena de vida, se puede enviar al servicio o a la casa de la familia. Hecho a mano en nuestra tienda y entregado en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/paradise-sympathy-basket.jpg", alt: { en: "Wicker sympathy basket with birds of paradise, cymbidium and phalaenopsis orchids, sunflowers, roses, and lilies", es: "Canasta de mimbre de condolencias con aves del paraíso, orquídeas cymbidium y phalaenopsis, girasoles, rosas y lirios" }, aspect: "4/5" },
    ],
    variants: [
      { id: "basket", label: { en: "Sympathy basket", es: "Canasta de condolencias" }, priceCents: 19999 },
    ],
    tags: ["same-day"],
    occasions: ["sympathy"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Paradise Basket — Bird of Paradise & Orchid Sympathy Basket | Diva Flowers", es: "Canasta del Paraíso — Canasta de Aves del Paraíso y Orquídeas | Diva Flowers" },
      description: {
        en: "Wicker sympathy basket with birds of paradise, orchids, sunflowers, and roses. Same-day delivery on Long Island.",
        es: "Canasta de condolencias con aves del paraíso, orquídeas, girasoles y rosas. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-sym-orchid-pedestal",
    slug: "orchid-pedestal",
    addedAt: "2026-10-08",
    title: { en: "Orchid Pedestal", es: "Pedestal de Orquídeas" },
    category: "sympathy",
    blurb: {
      en: "A grand arrangement on a wooden pedestal with cascading fuchsia orchids, lavender hydrangea, and blush roses.",
      es: "Un gran arreglo sobre pedestal de madera con cascadas de orquídeas fucsia, hortensia lila y rosas rubor.",
    },
    description: {
      en: "A grand arrangement set on a turned wooden pedestal — cascades of fuchsia dendrobium orchids with lavender, green, and white hydrangea, blush roses, and white stock, overflowing on every side. An elegant centerpiece for the front of the chapel or beside the family. For a funeral, wake, or memorial service. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Un gran arreglo sobre un pedestal de madera torneada — cascadas de orquídeas dendrobium fucsia con hortensia lila, verde y blanca, rosas rubor y alhelí blanco, desbordándose por todos los lados. Una pieza central elegante para el frente de la capilla o junto a la familia. Para un funeral, velorio o servicio memorial. Hecho a mano en nuestra tienda y entregado en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/orchid-pedestal.jpg", alt: { en: "Grand funeral arrangement on a wooden pedestal with cascading fuchsia orchids, lavender hydrangea, and blush roses", es: "Gran arreglo fúnebre sobre pedestal de madera con cascadas de orquídeas fucsia, hortensia lila y rosas rubor" }, aspect: "4/5" },
    ],
    variants: [
      { id: "pedestal", label: { en: "Pedestal arrangement", es: "Arreglo en pedestal" }, priceCents: 119999 },
    ],
    tags: ["same-day"],
    occasions: ["sympathy"],
    colorFamily: ["pink", "pastel"],
    active: true,
    seo: {
      title: { en: "Orchid Pedestal — Dendrobium Orchid & Hydrangea Arrangement | Diva Flowers", es: "Pedestal de Orquídeas — Arreglo de Orquídeas y Hortensias | Diva Flowers" },
      description: {
        en: "Grand funeral arrangement on a wooden pedestal with fuchsia orchids, hydrangea, and blush roses. Same-day delivery on Long Island.",
        es: "Gran arreglo fúnebre sobre pedestal con orquídeas fucsia, hortensias y rosas rubor. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-ruby-garden",
    slug: "ruby-garden",
    addedAt: "2026-10-14",
    title: { en: "Ruby Garden", es: "Jardín Rubí" },
    category: "arrangements",
    blurb: {
      en: "Fuchsia and coral roses with lime hydrangea and green dianthus in a low leaf-lined cube.",
      es: "Rosas fucsia y coral con hortensia verde lima y dianthus verde en un cubo bajo forrado de hoja.",
    },
    description: {
      en: "A bright, compact arrangement of fuchsia and coral roses with lime-green hydrangea, burgundy chrysanthemum, fuzzy green dianthus, and a cloud of baby's breath, set low in a glass cube lined with a leaf. Small enough for a desk or nightstand, full enough to feel generous — the easy yes for a birthday, a thank-you, or just because.",
      es: "Un arreglo compacto y alegre de rosas fucsia y coral con hortensia verde lima, crisantemo burdeos, dianthus verde y una nube de gypsophila, bajo en un cubo de vidrio forrado de hoja. Del tamaño justo para un escritorio o una mesita de noche, y lleno como para sentirse generoso — el regalo fácil para un cumpleaños, un gracias o porque sí.",
    },
    images: [
      { src: "/products/ruby-garden.jpg", alt: { en: "Ruby Garden", es: "Jardín Rubí" }, aspect: "4/5" },
      { src: "/products/ruby-garden-2.jpg", alt: { en: "Ruby Garden, view 2", es: "Jardín Rubí, vista 2" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 5999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "romance", "just-because", "thank-you", "congrats", "get-well", "new-baby", "graduation", "mothers-day", "thinking-of-you", "anniversary"],
    colorFamily: ["pink", "red"],
    active: true,
    seo: {
      title: { en: "Ruby Garden — Fuchsia Rose & Hydrangea Cube | Diva Flowers", es: "Jardín Rubí — Cubo de Rosas Fucsia y Hortensia | Diva Flowers" },
      description: {
        en: "Fuchsia and coral roses with lime hydrangea and green dianthus in a low leaf-lined cube. Same-day delivery on Long Island.",
        es: "Rosas fucsia y coral con hortensia verde lima y dianthus verde en un cubo bajo forrado de hoja. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-morning-mist",
    slug: "morning-mist",
    addedAt: "2026-10-14",
    title: { en: "Morning Mist", es: "Bruma de Mañana" },
    category: "arrangements",
    blurb: {
      en: "Sky-blue hydrangea with white roses, pink lisianthus, and white snapdragon.",
      es: "Hortensia azul cielo con rosas blancas, lisianthus rosa y boca de dragón blanca.",
    },
    description: {
      en: "A cool, calm arrangement built on sky-blue hydrangea with white roses, blush lisianthus, white snapdragon, and green dianthus, in a glass cube lined with a leaf. Soft and fresh, it suits a new baby, a get-well wish, or a quiet thinking-of-you.",
      es: "Un arreglo fresco y sereno sobre hortensia azul cielo con rosas blancas, lisianthus rubor, boca de dragón blanca y dianthus verde, en un cubo de vidrio forrado de hoja. Suave y luminoso, va bien para un bebé, un deseo de pronta recuperación o un pensando en ti.",
    },
    images: [
      { src: "/products/morning-mist.jpg", alt: { en: "Morning Mist", es: "Bruma de Mañana" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 9999 },
    ],
    tags: ["same-day"],
    occasions: ["get-well", "thinking-of-you", "new-baby", "birthday", "anniversary", "romance", "just-because", "thank-you", "congrats", "mothers-day", "graduation"],
    colorFamily: ["pastel", "white", "pink"],
    active: true,
    seo: {
      title: { en: "Morning Mist — Blue Hydrangea & White Rose Arrangement | Diva Flowers", es: "Bruma de Mañana — Hortensia Azul y Rosas Blancas | Diva Flowers" },
      description: {
        en: "Sky-blue hydrangea with white roses, pink lisianthus, and white snapdragon. Same-day delivery on Long Island.",
        es: "Hortensia azul cielo con rosas blancas, lisianthus rosa y boca de dragón blanca. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-citrine-dream",
    slug: "citrine-dream",
    addedAt: "2026-10-14",
    title: { en: "Citrine Dream", es: "Sueño Citrino" },
    category: "arrangements",
    blurb: {
      en: "Yellow cymbidium orchids with fuchsia roses, purple lisianthus, and lilac hydrangea.",
      es: "Orquídeas cymbidium amarillas con rosas fucsia, lisianthus morado y hortensia lila.",
    },
    description: {
      en: "Golden-yellow cymbidium orchids with red-blushed throats lead this arrangement, set among fuchsia roses, purple lisianthus, lilac hydrangea, and green dianthus in a leaf-lined glass cube. Bold, warm, and a little exotic — choose the size that fits the moment.",
      es: "Orquídeas cymbidium amarillo dorado con garganta rojiza encabezan este arreglo, entre rosas fucsia, lisianthus morado, hortensia lila y dianthus verde, en un cubo de vidrio forrado de hoja. Atrevido, cálido y un poco exótico — elige el tamaño que va con el momento.",
    },
    images: [
      { src: "/products/citrine-dream.jpg", alt: { en: "Citrine Dream", es: "Sueño Citrino" }, aspect: "4/5" },
      { src: "/products/citrine-dream-2.jpg", alt: { en: "Citrine Dream, view 2", es: "Sueño Citrino, vista 2" }, aspect: "4/5" },
      { src: "/products/citrine-dream-3.jpg", alt: { en: "Citrine Dream, view 3", es: "Sueño Citrino, vista 3" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 11999 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 14999 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 19999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "congrats", "just-because", "graduation", "mothers-day", "anniversary", "romance", "thinking-of-you", "thank-you", "get-well", "new-baby"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Citrine Dream — Yellow Cymbidium Orchid & Rose Arrangement | Diva Flowers", es: "Sueño Citrino — Orquídeas Cymbidium Amarillas y Rosas | Diva Flowers" },
      description: {
        en: "Yellow cymbidium orchids with fuchsia roses, purple lisianthus, and lilac hydrangea. Same-day delivery on Long Island.",
        es: "Orquídeas cymbidium amarillas con rosas fucsia, lisianthus morado y hortensia lila. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-porcelain-blush",
    slug: "porcelain-blush",
    addedAt: "2026-10-14",
    title: { en: "Porcelain Blush", es: "Rubor de Porcelana" },
    category: "arrangements",
    blurb: {
      en: "Pink roses, calla lilies, and snapdragon with trailing ruscus in a white pedestal urn.",
      es: "Rosas rosadas, calas y boca de dragón con ruscus colgante en una copa de pedestal blanca.",
    },
    description: {
      en: "An elegant pedestal arrangement in porcelain pinks — pink roses, calla lilies, snapdragon, and soft pink and green hydrangea, with Italian ruscus trailing over the rim of a glossy white urn. A refined gift for a thank-you or a thinking-of-you that should feel special.",
      es: "Un arreglo elegante de pedestal en rosas de porcelana — rosas rosadas, calas, boca de dragón e hortensia rosa y verde, con ruscus italiano que cae por el borde de una copa blanca brillante. Un regalo refinado para un gracias o un pensando en ti que debe sentirse especial.",
    },
    images: [
      { src: "/products/porcelain-blush.jpg", alt: { en: "Porcelain Blush", es: "Rubor de Porcelana" }, aspect: "4/5" },
      { src: "/products/porcelain-blush-2.jpg", alt: { en: "Porcelain Blush, view 2", es: "Rubor de Porcelana, vista 2" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 24999 },
    ],
    tags: ["same-day"],
    occasions: ["thank-you", "thinking-of-you"],
    colorFamily: ["pink", "pastel"],
    active: true,
    seo: {
      title: { en: "Porcelain Blush — Pink Rose & Calla Lily Pedestal Urn | Diva Flowers", es: "Rubor de Porcelana — Rosas Rosadas y Calas en Copa | Diva Flowers" },
      description: {
        en: "Pink roses, calla lilies, and snapdragon with trailing ruscus in a white pedestal urn. Same-day delivery on Long Island.",
        es: "Rosas rosadas, calas y boca de dragón con ruscus colgante en una copa de pedestal blanca. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-coral-chalice",
    slug: "coral-chalice",
    addedAt: "2026-10-14",
    title: { en: "Coral Chalice", es: "Cáliz Coral" },
    category: "arrangements",
    blurb: {
      en: "A coral garden rose with calla lilies, snapdragon, and white roses in a pedestal urn.",
      es: "Una rosa de jardín coral con calas, boca de dragón y rosas blancas en una copa de pedestal.",
    },
    description: {
      en: "A centerpiece in a glossy white pedestal urn — a coral garden rose at its heart with calla lilies, snapdragon, white roses, and green hydrangea, finished with Italian ruscus spilling over the rim. Made to sit at the center of the table for a dinner, a shower, or a celebration at home.",
      es: "Un centro de mesa en una copa de pedestal blanca brillante — una rosa de jardín coral al centro con calas, boca de dragón, rosas blancas e hortensia verde, rematado con ruscus italiano que cae por el borde. Hecho para el centro de la mesa en una cena, un baby shower o una celebración en casa.",
    },
    images: [
      { src: "/products/coral-chalice.jpg", alt: { en: "Coral Chalice", es: "Cáliz Coral" }, aspect: "4/5" },
      { src: "/products/coral-chalice-2.jpg", alt: { en: "Coral Chalice, view 2", es: "Cáliz Coral, vista 2" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 9999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "thank-you", "thinking-of-you", "graduation", "anniversary", "romance", "just-because", "congrats", "get-well", "new-baby", "mothers-day"],
    colorFamily: ["pink", "pastel", "green"],
    active: true,
    seo: {
      title: { en: "Coral Chalice — Garden Rose & Calla Lily Centerpiece | Diva Flowers", es: "Cáliz Coral — Centro de Mesa de Rosa de Jardín y Calas | Diva Flowers" },
      description: {
        en: "A coral garden rose with calla lilies, snapdragon, and white roses in a pedestal urn. Same-day delivery on Long Island.",
        es: "Una rosa de jardín coral con calas, boca de dragón y rosas blancas en una copa de pedestal. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-mint-julep-trio",
    slug: "mint-julep-trio",
    addedAt: "2026-10-14",
    title: { en: "Mint Julep Trio", es: "Trío Mint Julep" },
    category: "arrangements",
    blurb: {
      en: "A set of three silver julep cups filled with white and green hydrangea and green dianthus.",
      es: "Un set de tres copas plateadas tipo julep con hortensia blanca y verde y dianthus verde.",
    },
    description: {
      en: "Three polished silver julep cups, each filled with white and green hydrangea and fuzzy green dianthus — sold as a set of three to run down the center of a table. Crisp and classic for a dinner party, a bridal shower, a corporate lunch, or a holiday table.",
      es: "Tres copas plateadas tipo julep, cada una llena de hortensia blanca y verde y dianthus verde — se venden como set de tres para recorrer el centro de una mesa. Limpias y clásicas para una cena, un bridal shower, un almuerzo de empresa o la mesa de las fiestas.",
    },
    images: [
      { src: "/products/mint-julep-trio.jpg", alt: { en: "Mint Julep Trio", es: "Trío Mint Julep" }, aspect: "4/5" },
    ],
    variants: [
      { id: "set-3", label: { en: "Set of 3", es: "Set de 3" }, priceCents: 14999 },
    ],
    tags: ["same-day"],
    occasions: ["thank-you", "congrats", "birthday", "just-because"],
    colorFamily: ["green", "white"],
    active: true,
    seo: {
      title: { en: "Mint Julep Trio — Hydrangea Centerpiece Set of 3 | Diva Flowers", es: "Trío Mint Julep — Set de 3 Centros de Hortensia | Diva Flowers" },
      description: {
        en: "A set of three silver julep cups filled with white and green hydrangea and green dianthus. Same-day delivery on Long Island.",
        es: "Un set de tres copas plateadas tipo julep con hortensia blanca y verde y dianthus verde. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-lilac-halo",
    slug: "lilac-halo",
    addedAt: "2026-10-14",
    title: { en: "Lilac Halo", es: "Halo Lila" },
    category: "arrangements",
    blurb: {
      en: "Lilac roses with white cymbidium orchids, yellow spray roses, and white lilies.",
      es: "Rosas lila con orquídeas cymbidium blancas, mini rosas amarillas y lirios blancos.",
    },
    description: {
      en: "A luminous arrangement of lilac roses with white cymbidium orchids, butter-yellow spray roses, and white lilies, framed by looped green leaves. Graceful and full, it carries an anniversary, a Mother's Day, or a quiet thinking-of-you with equal ease.",
      es: "Un arreglo luminoso de rosas lila con orquídeas cymbidium blancas, mini rosas amarillo mantequilla y lirios blancos, enmarcado con aros de hoja verde. Elegante y lleno, acompaña igual un aniversario, un Día de la Madre o un pensando en ti.",
    },
    images: [
      { src: "/products/lilac-halo.jpg", alt: { en: "Lilac Halo", es: "Halo Lila" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 24999 },
    ],
    tags: ["same-day"],
    occasions: ["anniversary", "thinking-of-you", "birthday", "thank-you", "mothers-day", "graduation", "just-because", "congrats", "sympathy"],
    colorFamily: ["pastel", "white", "pink", "green"],
    active: true,
    seo: {
      title: { en: "Lilac Halo — Lilac Rose & White Orchid Arrangement | Diva Flowers", es: "Halo Lila — Rosas Lila y Orquídeas Blancas | Diva Flowers" },
      description: {
        en: "Lilac roses with white cymbidium orchids, yellow spray roses, and white lilies. Same-day delivery on Long Island.",
        es: "Rosas lila con orquídeas cymbidium blancas, mini rosas amarillas y lirios blancos. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-pink-teddy-hug",
    slug: "pink-teddy-hug",
    addedAt: "2026-10-14",
    title: { en: "Pink Teddy Hug", es: "Abrazo de Osito Rosa" },
    category: "arrangements",
    blurb: {
      en: "A pink teddy bear with pink roses, hydrangea, snapdragon, and dendrobium orchids.",
      es: "Un osito de peluche rosado con rosas rosadas, hortensia, boca de dragón y orquídeas dendrobium.",
    },
    description: {
      en: "A soft pink teddy bear sits beside an arrangement of pink roses, pink hydrangea, snapdragon, dendrobium orchids, and fern — the bear is included. A sweet surprise for a new baby, a birthday, or anyone who needs a hug that lasts longer than the flowers.",
      es: "Un osito de peluche rosado acompaña un arreglo de rosas rosadas, hortensia rosada, boca de dragón, orquídeas dendrobium y helecho — el osito va incluido. Una sorpresa tierna para un bebé, un cumpleaños o quien necesite un abrazo que dure más que las flores.",
    },
    images: [
      { src: "/products/pink-teddy-hug.jpg", alt: { en: "Pink Teddy Hug", es: "Abrazo de Osito Rosa" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 14999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "new-baby", "just-because", "get-well", "congrats", "thank-you", "romance"],
    colorFamily: ["pink", "green", "mixed"],
    active: true,
    seo: {
      title: { en: "Pink Teddy Hug — Pink Rose Arrangement with Teddy Bear | Diva Flowers", es: "Abrazo de Osito Rosa — Rosas Rosadas con Osito | Diva Flowers" },
      description: {
        en: "A pink teddy bear with pink roses, hydrangea, snapdragon, and dendrobium orchids. Same-day delivery on Long Island.",
        es: "Un osito de peluche rosado con rosas rosadas, hortensia, boca de dragón y orquídeas dendrobium. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-baby-blue-teddy",
    slug: "baby-blue-teddy",
    addedAt: "2026-10-14",
    title: { en: "Baby Blue Teddy", es: "Osito Azul Cielo" },
    category: "arrangements",
    blurb: {
      en: "A brown teddy bear with blue hydrangea, white and yellow roses in a pearl-trimmed vase.",
      es: "Un osito café con hortensia azul y rosas blancas y amarillas en un jarrón con perlas.",
    },
    description: {
      en: "A brown teddy bear with a bow sits next to a glass vase wrapped in pearls and filled with sky-blue hydrangea, white and pale-yellow roses, white stock, and baby's breath — the bear is included. Perfect for welcoming a baby boy, a birthday, or a get-well visit.",
      es: "Un osito café con moño acompaña un jarrón de vidrio con collar de perlas, lleno de hortensia azul cielo, rosas blancas y amarillo pálido, alhelí blanco y gypsophila — el osito va incluido. Ideal para dar la bienvenida a un bebé, un cumpleaños o una visita de pronta recuperación.",
    },
    images: [
      { src: "/products/baby-blue-teddy.jpg", alt: { en: "Baby Blue Teddy", es: "Osito Azul Cielo" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 11499 },
    ],
    tags: ["same-day"],
    occasions: ["new-baby", "birthday", "get-well", "romance", "just-because", "thank-you", "congrats", "graduation", "thinking-of-you"],
    colorFamily: ["pastel", "white"],
    active: true,
    seo: {
      title: { en: "Baby Blue Teddy — Blue Hydrangea & Rose Vase with Teddy Bear | Diva Flowers", es: "Osito Azul Cielo — Hortensia Azul y Rosas con Osito | Diva Flowers" },
      description: {
        en: "A brown teddy bear with blue hydrangea, white and yellow roses in a pearl-trimmed vase. Same-day delivery on Long Island.",
        es: "Un osito café con hortensia azul y rosas blancas y amarillas en un jarrón con perlas. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-violet-hour",
    slug: "violet-hour",
    addedAt: "2026-10-14",
    title: { en: "Violet Hour", es: "Hora Violeta" },
    category: "arrangements",
    blurb: {
      en: "Lilac roses with fuchsia calla lilies, dendrobium orchids, and lilac stock.",
      es: "Rosas lila con calas fucsia, orquídeas dendrobium y alhelí lila.",
    },
    description: {
      en: "An arrangement in twilight tones — lilac roses with fuchsia calla lilies, dendrobium orchids rising above, lilac stock, campanula, and green hydrangea in a leaf-lined base. Rich and romantic for a birthday, an anniversary, or a just-because that should stand out.",
      es: "Un arreglo en tonos de atardecer — rosas lila con calas fucsia, orquídeas dendrobium que se elevan, alhelí lila, campanula e hortensia verde en una base forrada de hoja. Intenso y romántico para un cumpleaños, un aniversario o un porque sí que debe destacar.",
    },
    images: [
      { src: "/products/violet-hour.jpg", alt: { en: "Violet Hour", es: "Hora Violeta" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 9999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "anniversary", "romance", "thank-you", "congrats", "get-well", "new-baby", "graduation", "mothers-day", "thinking-of-you", "just-because"],
    colorFamily: ["pink", "mixed", "green"],
    active: true,
    seo: {
      title: { en: "Violet Hour — Lilac Rose & Calla Lily Arrangement | Diva Flowers", es: "Hora Violeta — Rosas Lila y Calas Fucsia | Diva Flowers" },
      description: {
        en: "Lilac roses with fuchsia calla lilies, dendrobium orchids, and lilac stock. Same-day delivery on Long Island.",
        es: "Rosas lila con calas fucsia, orquídeas dendrobium y alhelí lila. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-rose-confetti-dome",
    slug: "rose-confetti-dome",
    addedAt: "2026-10-14",
    title: { en: "Rose Confetti Dome", es: "Cúpula Confeti de Rosas" },
    category: "arrangements",
    blurb: {
      en: "A dome of 36 mixed roses in red, fuchsia, yellow, peach, and lilac with baby's breath.",
      es: "Una cúpula de 36 rosas mixtas en rojo, fucsia, amarillo, melocotón y lila con gypsophila.",
    },
    description: {
      en: "Thirty-six roses in red, fuchsia, yellow, peach, and lilac, packed into a perfect dome with baby's breath and set on a collar of green leaves. A joyful statement for a birthday, an anniversary, or a big congratulations.",
      es: "Treinta y seis rosas en rojo, fucsia, amarillo, melocotón y lila, reunidas en una cúpula perfecta con gypsophila sobre un collar de hojas verdes. Un gesto lleno de alegría para un cumpleaños, un aniversario o unas grandes felicitaciones.",
    },
    images: [
      { src: "/products/rose-confetti-dome.jpg", alt: { en: "Rose Confetti Dome", es: "Cúpula Confeti de Rosas" }, aspect: "4/5" },
      { src: "/products/rose-confetti-dome-2.jpg", alt: { en: "Rose Confetti Dome, view 2", es: "Cúpula Confeti de Rosas, vista 2" }, aspect: "4/5" },
      { src: "/products/rose-confetti-dome-3.jpg", alt: { en: "Rose Confetti Dome, view 3", es: "Cúpula Confeti de Rosas, vista 3" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 24999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "anniversary", "congrats"],
    colorFamily: ["mixed", "red", "pink", "green"],
    active: true,
    seo: {
      title: { en: "Rose Confetti Dome — 36 Mixed Roses | Diva Flowers", es: "Cúpula Confeti de Rosas — 36 Rosas Mixtas | Diva Flowers" },
      description: {
        en: "A dome of 36 mixed roses in red, fuchsia, yellow, peach, and lilac with baby's breath. Same-day delivery on Long Island.",
        es: "Una cúpula de 36 rosas mixtas en rojo, fucsia, amarillo, melocotón y lila con gypsophila. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-painted-garden",
    slug: "painted-garden",
    addedAt: "2026-10-14",
    title: { en: "Painted Garden", es: "Jardín Pintado" },
    category: "arrangements",
    blurb: {
      en: "A fall arrangement of orange, fuchsia, red, and peach roses with mums and eucalyptus.",
      es: "Un arreglo de otoño de rosas naranja, fucsia, rojas y melocotón con crisantemos y eucalipto.",
    },
    description: {
      en: "A painterly fall arrangement of orange, fuchsia, red, and peach roses with yellow and burgundy chrysanthemums, green dianthus, lilac campanula, and silver eucalyptus in a leaf-lined vase. Warm autumn color for a birthday, a congratulations, or a table that needs the season.",
      es: "Un arreglo de otoño como una pintura: rosas naranja, fucsia, rojas y melocotón con crisantemos amarillos y burdeos, dianthus verde, campanula lila y eucalipto plateado en un jarrón forrado de hoja. Color cálido de otoño para un cumpleaños, unas felicitaciones o una mesa que pide la temporada.",
    },
    images: [
      { src: "/products/painted-garden.jpg", alt: { en: "Painted Garden", es: "Jardín Pintado" }, aspect: "4/5" },
      { src: "/products/painted-garden-2.jpg", alt: { en: "Painted Garden, view 2", es: "Jardín Pintado, vista 2" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 11999 },
    ],
    tags: ["same-day", "seasonal"],
    occasions: ["birthday", "congrats", "just-because", "anniversary", "romance", "thinking-of-you", "mothers-day", "graduation", "thank-you", "get-well", "new-baby"],
    colorFamily: ["mixed", "pink", "red", "green"],
    active: true,
    seasonMonths: [9, 10, 11],
    seo: {
      title: { en: "Painted Garden — Fall Rose & Chrysanthemum Arrangement | Diva Flowers", es: "Jardín Pintado — Arreglo de Otoño de Rosas y Crisantemos | Diva Flowers" },
      description: {
        en: "A fall arrangement of orange, fuchsia, red, and peach roses with mums and eucalyptus. Same-day delivery on Long Island.",
        es: "Un arreglo de otoño de rosas naranja, fucsia, rojas y melocotón con crisantemos y eucalipto. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-emerald-whisper",
    slug: "emerald-whisper",
    addedAt: "2026-10-14",
    title: { en: "Emerald Whisper", es: "Susurro Esmeralda" },
    category: "bouquets",
    blurb: {
      en: "A bouquet of lime-green cymbidium orchids, white roses, and white hydrangea in white wrap.",
      es: "Un ramo de orquídeas cymbidium verde lima, rosas blancas e hortensia blanca en papel blanco.",
    },
    description: {
      en: "A crisp hand-tied bouquet of lime-green cymbidium orchids, white roses, white hydrangea, and eucalyptus, wrapped in white paper lined in green and finished with a wide cream ribbon. Fresh and modern for an anniversary, a congratulations, or a thank-you with style.",
      es: "Un ramo atado a mano de orquídeas cymbidium verde lima, rosas blancas, hortensia blanca y eucalipto, envuelto en papel blanco con forro verde y rematado con un amplio lazo crema. Fresco y moderno para un aniversario, unas felicitaciones o un gracias con estilo.",
    },
    images: [
      { src: "/products/emerald-whisper.jpg", alt: { en: "Emerald Whisper", es: "Susurro Esmeralda" }, aspect: "4/5" },
      { src: "/products/emerald-whisper-2.jpg", alt: { en: "Emerald Whisper, view 2", es: "Susurro Esmeralda, vista 2" }, aspect: "4/5" },
    ],
    variants: [
      { id: "bouquet", label: { en: "Bouquet", es: "Ramo" }, priceCents: 11999 },
    ],
    tags: ["same-day"],
    occasions: ["anniversary", "congrats", "thank-you", "sympathy", "romance", "new-baby", "just-because", "birthday", "thinking-of-you"],
    colorFamily: ["green", "white"],
    active: true,
    seo: {
      title: { en: "Emerald Whisper — Green Cymbidium Orchid & White Rose Bouquet | Diva Flowers", es: "Susurro Esmeralda — Ramo de Orquídeas Verdes y Rosas Blancas | Diva Flowers" },
      description: {
        en: "A bouquet of lime-green cymbidium orchids, white roses, and white hydrangea in white wrap. Same-day delivery on Long Island.",
        es: "Un ramo de orquídeas cymbidium verde lima, rosas blancas e hortensia blanca en papel blanco. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-long-table-romance",
    slug: "long-table-romance",
    addedAt: "2026-10-14",
    title: { en: "Long Table Romance", es: "Mesa Romántica" },
    category: "arrangements",
    blurb: {
      en: "A long, low oval centerpiece of coral garden roses, lilac stock, peach roses, and orchids.",
      es: "Un centro de mesa ovalado, bajo y alargado, de rosas de jardín coral, alhelí lila, rosas melocotón y orquídeas.",
    },
    description: {
      en: "A long, low oval centerpiece made to run down the table — coral garden roses, peach roses, lilac stock, a white orchid, green dianthus, and baby's breath, kept low so guests can talk across it. Romantic for an anniversary dinner, a shower, or Mother's Day brunch.",
      es: "Un centro de mesa ovalado, bajo y alargado, hecho para recorrer la mesa — rosas de jardín coral, rosas melocotón, alhelí lila, una orquídea blanca, dianthus verde y gypsophila, bajo para que los invitados conversen por encima. Romántico para una cena de aniversario, un shower o el brunch del Día de la Madre.",
    },
    images: [
      { src: "/products/long-table-romance.jpg", alt: { en: "Long Table Romance", es: "Mesa Romántica" }, aspect: "4/5" },
      { src: "/products/long-table-romance-2.jpg", alt: { en: "Long Table Romance, view 2", es: "Mesa Romántica, vista 2" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 19999 },
    ],
    tags: ["same-day"],
    occasions: ["anniversary", "thank-you", "mothers-day"],
    colorFamily: ["pastel", "pink"],
    active: true,
    seo: {
      title: { en: "Long Table Romance — Garden Rose Oval Centerpiece | Diva Flowers", es: "Mesa Romántica — Centro de Mesa Ovalado de Rosas de Jardín | Diva Flowers" },
      description: {
        en: "A long, low oval centerpiece of coral garden roses, lilac stock, peach roses, and orchids. Same-day delivery on Long Island.",
        es: "Un centro de mesa ovalado, bajo y alargado, de rosas de jardín coral, alhelí lila, rosas melocotón y orquídeas. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-pumpkin-spice",
    slug: "pumpkin-spice",
    addedAt: "2026-10-14",
    title: { en: "Pumpkin Spice", es: "Calabaza y Especias" },
    category: "arrangements",
    blurb: {
      en: "A fall arrangement with a mini pumpkin, red and orange roses, mums, and eucalyptus.",
      es: "Un arreglo de otoño con una mini calabaza, rosas rojas y naranja, crisantemos y eucalipto.",
    },
    description: {
      en: "A cozy fall arrangement with a mini pumpkin tucked among red and orange roses, rust chrysanthemums, green hydrangea, and silver eucalyptus. Small, warm, and seasonal — a thank-you for a host, a hello to a neighbor, or a little autumn on the kitchen counter.",
      es: "Un arreglo de otoño acogedor con una mini calabaza entre rosas rojas y naranja, crisantemos óxido, hortensia verde y eucalipto plateado. Pequeño, cálido y de temporada — un gracias para quien te recibe, un saludo al vecino o un poco de otoño en la cocina.",
    },
    images: [
      { src: "/products/pumpkin-spice.jpg", alt: { en: "Pumpkin Spice", es: "Calabaza y Especias" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 6999 },
    ],
    tags: ["same-day", "seasonal"],
    occasions: ["thank-you", "just-because", "congrats", "get-well"],
    colorFamily: ["mixed"],
    active: true,
    seasonMonths: [9, 10, 11],
    seo: {
      title: { en: "Pumpkin Spice — Fall Rose & Mini Pumpkin Arrangement | Diva Flowers", es: "Calabaza y Especias — Arreglo de Otoño con Rosas | Diva Flowers" },
      description: {
        en: "A fall arrangement with a mini pumpkin, red and orange roses, mums, and eucalyptus. Same-day delivery on Long Island.",
        es: "Un arreglo de otoño con una mini calabaza, rosas rojas y naranja, crisantemos y eucalipto. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-sweet-fortune",
    slug: "sweet-fortune",
    addedAt: "2026-10-14",
    title: { en: "Sweet Fortune", es: "Dulce Fortuna" },
    category: "bouquets",
    blurb: {
      en: "A money bouquet of pink gerberas, carnations, and roses in pink and gold wrap.",
      es: "Un ramo de dinero de gerberas rosadas, claveles y rosas en papel rosa y dorado.",
    },
    description: {
      en: "A playful money bouquet — pink and fuchsia gerbera daisies, carnations, and roses wrapped in pink and gold paper with a red ribbon, with rolled bills tucked among the blooms. The cash is not included in the price: bring the bills to the shop or call us to arrange them. A favorite for graduations, birthdays, and big congratulations.",
      es: "Un ramo de dinero divertido — gerberas rosadas y fucsia, claveles y rosas envueltos en papel rosa y dorado con cinta roja, con billetes enrollados entre las flores. El dinero no está incluido en el precio: trae los billetes a la tienda o llámanos para coordinarlo. Un favorito para graduaciones, cumpleaños y grandes felicitaciones.",
    },
    images: [
      { src: "/products/sweet-fortune.jpg", alt: { en: "Sweet Fortune", es: "Dulce Fortuna" }, aspect: "4/5" },
    ],
    variants: [
      { id: "bouquet", label: { en: "Bouquet", es: "Ramo" }, priceCents: 14999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "congrats", "anniversary", "graduation", "romance"],
    colorFamily: ["pink", "red", "mixed"],
    active: true,
    seo: {
      title: { en: "Sweet Fortune — Gerbera & Rose Money Bouquet | Diva Flowers", es: "Dulce Fortuna — Ramo de Dinero con Gerberas y Rosas | Diva Flowers" },
      description: {
        en: "A money bouquet of pink gerberas, carnations, and roses in pink and gold wrap. Same-day delivery on Long Island.",
        es: "Un ramo de dinero de gerberas rosadas, claveles y rosas en papel rosa y dorado. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-sunny-side-up",
    slug: "sunny-side-up",
    addedAt: "2026-10-14",
    title: { en: "Sunny Side Up", es: "Lado Soleado" },
    category: "arrangements",
    blurb: {
      en: "A yellow gerbera with daisies and pink, red, and orange roses.",
      es: "Una gerbera amarilla con margaritas y rosas rosadas, rojas y naranja.",
    },
    description: {
      en: "A cheerful little arrangement with a bright yellow gerbera daisy, white daisies, pink, red, and orange roses, baby's breath, and green hydrangea. Sunny and simple — a get-well, a birthday hello, or a just-because that costs little and says a lot.",
      es: "Un arreglo pequeño y alegre con una gerbera amarilla, margaritas blancas, rosas rosadas, rojas y naranja, gypsophila e hortensia verde. Soleado y sencillo — un mejórate, un saludo de cumpleaños o un porque sí que cuesta poco y dice mucho.",
    },
    images: [
      { src: "/products/sunny-side-up.jpg", alt: { en: "Sunny Side Up", es: "Lado Soleado" }, aspect: "4/5" },
      { src: "/products/sunny-side-up-2.jpg", alt: { en: "Sunny Side Up, view 2", es: "Lado Soleado, vista 2" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 4999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "get-well", "just-because", "romance", "thank-you", "congrats", "graduation", "thinking-of-you"],
    colorFamily: ["mixed", "pink", "green"],
    active: true,
    seo: {
      title: { en: "Sunny Side Up — Gerbera & Rose Arrangement | Diva Flowers", es: "Lado Soleado — Arreglo de Gerbera y Rosas | Diva Flowers" },
      description: {
        en: "A yellow gerbera with daisies and pink, red, and orange roses. Same-day delivery on Long Island.",
        es: "Una gerbera amarilla con margaritas y rosas rosadas, rojas y naranja. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-pure-sunshine",
    slug: "pure-sunshine",
    addedAt: "2026-10-14",
    title: { en: "Pure Sunshine", es: "Puro Sol" },
    category: "arrangements",
    blurb: {
      en: "An all-yellow arrangement of roses, sunflowers, gerberas, and mums in a leaf-lined cube.",
      es: "Un arreglo todo amarillo de rosas, girasoles, gerberas y crisantemos en un cubo forrado de hoja.",
    },
    description: {
      en: "Pure sunshine in a glass cube — yellow roses, sunflowers, yellow gerbera daisies, and chrysanthemums with green hydrangea and baby's breath, lined with a green leaf. A bright pick-me-up for a get-well, a birthday, or anyone who needs a little light.",
      es: "Puro sol en un cubo de vidrio — rosas amarillas, girasoles, gerberas y crisantemos amarillos con hortensia verde y gypsophila, forrado con una hoja verde. Un empujón de alegría para un mejórate, un cumpleaños o quien necesite un poco de luz.",
    },
    images: [
      { src: "/products/pure-sunshine.jpg", alt: { en: "Pure Sunshine", es: "Puro Sol" }, aspect: "4/5" },
      { src: "/products/pure-sunshine-2.jpg", alt: { en: "Pure Sunshine, view 2", es: "Puro Sol, vista 2" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 8999 },
    ],
    tags: ["same-day"],
    occasions: ["get-well", "birthday", "thinking-of-you", "thank-you"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Pure Sunshine — Yellow Rose & Sunflower Cube | Diva Flowers", es: "Puro Sol — Cubo de Rosas Amarillas y Girasoles | Diva Flowers" },
      description: {
        en: "An all-yellow arrangement of roses, sunflowers, gerberas, and mums in a leaf-lined cube. Same-day delivery on Long Island.",
        es: "Un arreglo todo amarillo de rosas, girasoles, gerberas y crisantemos en un cubo forrado de hoja. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-crimson-zen",
    slug: "crimson-zen",
    addedAt: "2026-10-14",
    title: { en: "Crimson Zen", es: "Zen Carmesí" },
    category: "arrangements",
    blurb: {
      en: "A tall ikebana-style arrangement of red roses, yellow oncidium, and white dendrobium.",
      es: "Un arreglo alto estilo ikebana de rosas rojas, oncidium amarillo y dendrobium blanco.",
    },
    description: {
      en: "A tall, sculptural arrangement in the ikebana spirit — red roses, sprays of yellow oncidium orchids, white dendrobium, and broad tropical leaves rising from a tall black rectangular vase. Striking and modern for a romantic gesture, an office, or a congratulations that should impress.",
      es: "Un arreglo alto y escultural con espíritu ikebana — rosas rojas, varas de orquídea oncidium amarilla, dendrobium blanco y hojas tropicales anchas que se elevan desde un jarrón negro alto y rectangular. Impactante y moderno para un gesto romántico, una oficina o unas felicitaciones que deben impresionar.",
    },
    images: [
      { src: "/products/crimson-zen.jpg", alt: { en: "Crimson Zen", es: "Zen Carmesí" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 24999 },
    ],
    tags: ["same-day"],
    occasions: ["romance", "anniversary", "congrats", "thinking-of-you"],
    colorFamily: ["red", "mixed"],
    active: true,
    seo: {
      title: { en: "Crimson Zen — Red Rose & Orchid Ikebana Arrangement | Diva Flowers", es: "Zen Carmesí — Arreglo Ikebana de Rosas Rojas y Orquídeas | Diva Flowers" },
      description: {
        en: "A tall ikebana-style arrangement of red roses, yellow oncidium, and white dendrobium. Same-day delivery on Long Island.",
        es: "Un arreglo alto estilo ikebana de rosas rojas, oncidium amarillo y dendrobium blanco. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-lavender-heights",
    slug: "lavender-heights",
    addedAt: "2026-10-14",
    title: { en: "Lavender Heights", es: "Alturas Lavanda" },
    category: "arrangements",
    blurb: {
      en: "A tall cylinder vase of lilac hydrangea, red roses, coral garden roses, and orchids.",
      es: "Un jarrón cilíndrico alto con hortensia lila, rosas rojas, rosas de jardín coral y orquídeas.",
    },
    description: {
      en: "A tall arrangement in a clear glass cylinder, with stems and eucalyptus visible through the glass — lilac hydrangea, red roses, coral garden roses, orchids reaching upward, and golden craspedia. Generous and colorful for an anniversary, a birthday, or a romantic surprise.",
      es: "Un arreglo alto en un cilindro de vidrio transparente, con los tallos y el eucalipto a la vista — hortensia lila, rosas rojas, rosas de jardín coral, orquídeas que se elevan y craspedia dorada. Generoso y colorido para un aniversario, un cumpleaños o una sorpresa romántica.",
    },
    images: [
      { src: "/products/lavender-heights.jpg", alt: { en: "Lavender Heights", es: "Alturas Lavanda" }, aspect: "4/5" },
      { src: "/products/lavender-heights-2.jpg", alt: { en: "Lavender Heights, view 2", es: "Alturas Lavanda, vista 2" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 17499 },
    ],
    tags: ["same-day"],
    occasions: ["anniversary", "birthday", "romance", "just-because", "thank-you", "congrats", "get-well", "new-baby", "thinking-of-you", "mothers-day", "graduation", "sympathy"],
    colorFamily: ["mixed", "pastel", "pink", "red", "green"],
    active: true,
    seo: {
      title: { en: "Lavender Heights — Hydrangea & Garden Rose Tall Vase | Diva Flowers", es: "Alturas Lavanda — Hortensia y Rosas de Jardín en Jarrón Alto | Diva Flowers" },
      description: {
        en: "A tall cylinder vase of lilac hydrangea, red roses, coral garden roses, and orchids. Same-day delivery on Long Island.",
        es: "Un jarrón cilíndrico alto con hortensia lila, rosas rojas, rosas de jardín coral y orquídeas. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-tangerine-pop",
    slug: "tangerine-pop",
    addedAt: "2026-10-14",
    title: { en: "Tangerine Pop", es: "Mandarina Pop" },
    category: "arrangements",
    blurb: {
      en: "A fall centerpiece of orange and red gerberas, an orange rose, and red and yellow mums.",
      es: "Un centro de mesa de otoño de gerberas naranja y roja, una rosa naranja y crisantemos rojos y amarillos.",
    },
    description: {
      en: "A small fall centerpiece in sunset colors — orange and red gerbera daisies, an orange rose, red and yellow chrysanthemums, and green hydrangea. Low and round to sit at the center of a table, it brings autumn warmth to a birthday, a get-well, or a Sunday dinner.",
      es: "Un pequeño centro de mesa de otoño en colores de atardecer — gerberas naranja y roja, una rosa naranja, crisantemos rojos y amarillos e hortensia verde. Bajo y redondo para el centro de la mesa, lleva calidez de otoño a un cumpleaños, un mejórate o una cena de domingo.",
    },
    images: [
      { src: "/products/tangerine-pop.jpg", alt: { en: "Tangerine Pop", es: "Mandarina Pop" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 4999 },
    ],
    tags: ["same-day", "seasonal"],
    occasions: ["birthday", "get-well", "congrats", "just-because", "thank-you", "graduation"],
    colorFamily: ["mixed"],
    active: true,
    seasonMonths: [9, 10, 11],
    seo: {
      title: { en: "Tangerine Pop — Fall Gerbera & Rose Centerpiece | Diva Flowers", es: "Mandarina Pop — Centro de Mesa de Otoño con Gerberas | Diva Flowers" },
      description: {
        en: "A fall centerpiece of orange and red gerberas, an orange rose, and red and yellow mums. Same-day delivery on Long Island.",
        es: "Un centro de mesa de otoño de gerberas naranja y roja, una rosa naranja y crisantemos rojos y amarillos. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-fuchsia-tropics",
    slug: "fuchsia-tropics",
    addedAt: "2026-10-14",
    title: { en: "Fuchsia Tropics", es: "Trópico Fucsia" },
    category: "arrangements",
    blurb: {
      en: "Fuchsia roses with purple dendrobium, yellow cymbidium, and trailing amaranthus.",
      es: "Rosas fucsia con dendrobium morado, cymbidium amarillo y amaranto colgante.",
    },
    description: {
      en: "A tropical arrangement in a leaf-lined glass cube — fuchsia roses with purple dendrobium orchids, a golden cymbidium orchid, bells of Ireland, and green amaranthus spilling over the side. Vivid and exotic for a birthday, a congratulations, or a romantic surprise.",
      es: "Un arreglo tropical en un cubo de vidrio forrado de hoja — rosas fucsia con orquídeas dendrobium moradas, una orquídea cymbidium dorada, campanas de Irlanda y amaranto verde que cae por el costado. Vibrante y exótico para un cumpleaños, unas felicitaciones o una sorpresa romántica.",
    },
    images: [
      { src: "/products/fuchsia-tropics.jpg", alt: { en: "Fuchsia Tropics", es: "Trópico Fucsia" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 18499 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "congrats", "romance", "anniversary", "just-because", "thank-you", "get-well", "new-baby", "thinking-of-you", "mothers-day", "graduation"],
    colorFamily: ["pink", "mixed", "green"],
    active: true,
    seo: {
      title: { en: "Fuchsia Tropics — Fuchsia Rose & Orchid Arrangement | Diva Flowers", es: "Trópico Fucsia — Rosas Fucsia y Orquídeas | Diva Flowers" },
      description: {
        en: "Fuchsia roses with purple dendrobium, yellow cymbidium, and trailing amaranthus. Same-day delivery on Long Island.",
        es: "Rosas fucsia con dendrobium morado, cymbidium amarillo y amaranto colgante. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-amethyst-velvet",
    slug: "amethyst-velvet",
    addedAt: "2026-10-14",
    title: { en: "Amethyst Velvet", es: "Terciopelo Amatista" },
    category: "arrangements",
    blurb: {
      en: "Lilac roses with purple dendrobium orchids, anthurium, and purple hydrangea.",
      es: "Rosas lila con orquídeas dendrobium moradas, anthurium e hortensia morada.",
    },
    description: {
      en: "A velvety arrangement in amethyst tones — lilac roses with purple dendrobium orchids, a glossy anthurium, and deep purple hydrangea in a leaf-lined glass cube. Choose the size that fits the occasion, from a birthday on a desk to an anniversary centerpiece.",
      es: "Un arreglo aterciopelado en tonos amatista — rosas lila con orquídeas dendrobium moradas, un anthurium brillante e hortensia morada intensa en un cubo de vidrio forrado de hoja. Elige el tamaño que va con la ocasión, de un cumpleaños en el escritorio a un centro de aniversario.",
    },
    images: [
      { src: "/products/amethyst-velvet.jpg", alt: { en: "Amethyst Velvet", es: "Terciopelo Amatista" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 19999 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 22499 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 24999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "anniversary", "thinking-of-you", "new-baby", "mothers-day", "graduation", "just-because", "thank-you", "congrats", "get-well", "romance"],
    colorFamily: ["pastel", "mixed"],
    active: true,
    seo: {
      title: { en: "Amethyst Velvet — Lilac Rose & Purple Orchid Arrangement | Diva Flowers", es: "Terciopelo Amatista — Rosas Lila y Orquídeas Moradas | Diva Flowers" },
      description: {
        en: "Lilac roses with purple dendrobium orchids, anthurium, and purple hydrangea. Same-day delivery on Long Island.",
        es: "Rosas lila con orquídeas dendrobium moradas, anthurium e hortensia morada. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-rustic-harvest",
    slug: "rustic-harvest",
    addedAt: "2026-10-14",
    title: { en: "Rustic Harvest", es: "Cosecha Rústica" },
    category: "arrangements",
    blurb: {
      en: "A fall vase with a jute bow, orange roses, a mini pumpkin, red mums, and alstroemeria.",
      es: "Un jarrón de otoño con lazo de yute, rosas naranja, mini calabaza, crisantemos rojos y alstroemeria.",
    },
    description: {
      en: "A rustic fall arrangement in a glass vase tied with a jute bow — orange roses, a mini pumpkin, red chrysanthemums, yellow alstroemeria, and baby's breath. Homey and seasonal for a Thanksgiving host, a birthday, or an autumn hello.",
      es: "Un arreglo rústico de otoño en un jarrón de vidrio atado con un lazo de yute — rosas naranja, una mini calabaza, crisantemos rojos, alstroemeria amarilla y gypsophila. Hogareño y de temporada para quien recibe en Acción de Gracias, un cumpleaños o un saludo de otoño.",
    },
    images: [
      { src: "/products/rustic-harvest.jpg", alt: { en: "Rustic Harvest", es: "Cosecha Rústica" }, aspect: "4/5" },
      { src: "/products/rustic-harvest-2.jpg", alt: { en: "Rustic Harvest, view 2", es: "Cosecha Rústica, vista 2" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 7999 },
    ],
    tags: ["same-day", "seasonal"],
    occasions: ["thank-you", "just-because", "birthday", "congrats", "get-well", "new-baby", "graduation", "thinking-of-you"],
    colorFamily: ["mixed"],
    active: true,
    seasonMonths: [9, 10, 11],
    seo: {
      title: { en: "Rustic Harvest — Fall Rose & Pumpkin Vase | Diva Flowers", es: "Cosecha Rústica — Jarrón de Otoño con Rosas y Calabaza | Diva Flowers" },
      description: {
        en: "A fall vase with a jute bow, orange roses, a mini pumpkin, red mums, and alstroemeria. Same-day delivery on Long Island.",
        es: "Un jarrón de otoño con lazo de yute, rosas naranja, mini calabaza, crisantemos rojos y alstroemeria. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-apricot-orchid",
    slug: "apricot-orchid",
    addedAt: "2026-10-14",
    title: { en: "Apricot Orchid", es: "Orquídea Albaricoque" },
    category: "arrangements",
    blurb: {
      en: "Peach roses with white and pink cymbidium orchids and green and pink hydrangea.",
      es: "Rosas melocotón con orquídeas cymbidium blancas y rosadas e hortensia verde y rosa.",
    },
    description: {
      en: "A soft, generous arrangement of peach roses with white and blush cymbidium orchids, green and pink hydrangea, and round cream blooms in a leaf-lined base. Elegant for an anniversary, Mother's Day, or a heartfelt thank-you — choose the size that fits.",
      es: "Un arreglo suave y generoso de rosas melocotón con orquídeas cymbidium blancas y rubor, hortensia verde y rosa y flores redondas crema en una base forrada de hoja. Elegante para un aniversario, el Día de la Madre o un gracias sentido — elige el tamaño que va mejor.",
    },
    images: [
      { src: "/products/apricot-orchid.jpg", alt: { en: "Apricot Orchid", es: "Orquídea Albaricoque" }, aspect: "4/5" },
      { src: "/products/apricot-orchid-2.jpg", alt: { en: "Apricot Orchid, view 2", es: "Orquídea Albaricoque, vista 2" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 14999 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 22499 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 24999 },
    ],
    tags: ["same-day"],
    occasions: ["anniversary", "mothers-day", "thank-you", "just-because", "sympathy", "thinking-of-you", "romance", "birthday", "graduation", "congrats", "get-well", "new-baby"],
    colorFamily: ["pastel", "pink", "white", "mixed"],
    active: true,
    seo: {
      title: { en: "Apricot Orchid — Peach Rose & Cymbidium Orchid Arrangement | Diva Flowers", es: "Orquídea Albaricoque — Rosas Melocotón y Orquídeas Cymbidium | Diva Flowers" },
      description: {
        en: "Peach roses with white and pink cymbidium orchids and green and pink hydrangea. Same-day delivery on Long Island.",
        es: "Rosas melocotón con orquídeas cymbidium blancas y rosadas e hortensia verde y rosa. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-lilac-sorbet",
    slug: "lilac-sorbet",
    addedAt: "2026-10-14",
    title: { en: "Lilac Sorbet", es: "Sorbete Lila" },
    category: "arrangements",
    blurb: {
      en: "Lilac roses with purple lisianthus, a yellow mum, white carnation, and green hydrangea.",
      es: "Rosas lila con lisianthus morado, un crisantemo amarillo, clavel blanco e hortensia verde.",
    },
    description: {
      en: "A fresh arrangement in sorbet colors — lilac roses with purple lisianthus, a yellow chrysanthemum, a white carnation, and green hydrangea, framed by looped leaves in a glass cube. Light and cheerful for a birthday, a get-well, or a just-because.",
      es: "Un arreglo fresco en colores de sorbete — rosas lila con lisianthus morado, un crisantemo amarillo, un clavel blanco e hortensia verde, enmarcado con aros de hoja en un cubo de vidrio. Ligero y alegre para un cumpleaños, un mejórate o un porque sí.",
    },
    images: [
      { src: "/products/lilac-sorbet.jpg", alt: { en: "Lilac Sorbet", es: "Sorbete Lila" }, aspect: "4/5" },
      { src: "/products/lilac-sorbet-2.jpg", alt: { en: "Lilac Sorbet, view 2", es: "Sorbete Lila, vista 2" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 11999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "get-well", "just-because", "anniversary", "romance", "thinking-of-you", "thank-you", "congrats", "new-baby", "sympathy", "mothers-day", "graduation"],
    colorFamily: ["pastel", "mixed", "pink", "green"],
    active: true,
    seo: {
      title: { en: "Lilac Sorbet — Lilac Rose & Lisianthus Arrangement | Diva Flowers", es: "Sorbete Lila — Rosas Lila y Lisianthus | Diva Flowers" },
      description: {
        en: "Lilac roses with purple lisianthus, a yellow mum, white carnation, and green hydrangea. Same-day delivery on Long Island.",
        es: "Rosas lila con lisianthus morado, un crisantemo amarillo, clavel blanco e hortensia verde. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-rainbow-gala",
    slug: "rainbow-gala",
    addedAt: "2026-10-14",
    title: { en: "Rainbow Gala", es: "Gala Arcoíris" },
    category: "arrangements",
    blurb: {
      en: "A large mixed arrangement with a blue rose, orange, pink, lilac, and yellow roses, and lilies.",
      es: "Un arreglo grande y mixto con una rosa azul, rosas naranja, rosadas, lila y amarillas, y lirios.",
    },
    description: {
      en: "A big, joyful arrangement in every color — a blue rose among orange, pink, lilac, and yellow roses, a round blue bloom, green hydrangea, bells of Ireland, and white lilies. A showstopper for a graduation, a milestone birthday, or a congratulations that deserves color.",
      es: "Un arreglo grande y alegre de todos los colores — una rosa azul entre rosas naranja, rosadas, lila y amarillas, una flor redonda azul, hortensia verde, campanas de Irlanda y lirios blancos. Una pieza de impacto para una graduación, un cumpleaños especial o unas felicitaciones que merecen color.",
    },
    images: [
      { src: "/products/rainbow-gala.jpg", alt: { en: "Rainbow Gala", es: "Gala Arcoíris" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 19999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "congrats", "graduation", "thinking-of-you", "romance", "anniversary", "just-because", "thank-you", "get-well", "new-baby", "mothers-day"],
    colorFamily: ["mixed", "green", "pink", "pastel"],
    active: true,
    seo: {
      title: { en: "Rainbow Gala — Mixed Rose & Lily Arrangement | Diva Flowers", es: "Gala Arcoíris — Arreglo de Rosas Mixtas y Lirios | Diva Flowers" },
      description: {
        en: "A large mixed arrangement with a blue rose, orange, pink, lilac, and yellow roses, and lilies. Same-day delivery on Long Island.",
        es: "Un arreglo grande y mixto con una rosa azul, rosas naranja, rosadas, lila y amarillas, y lirios. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-sym-pastel-grace-spray",
    slug: "pastel-grace-spray",
    addedAt: "2026-10-14",
    title: { en: "Pastel Grace Spray", es: "Tributo Rosa Pastel" },
    category: "sympathy",
    blurb: {
      en: "A standing spray of fuchsia and blush roses, peach lilies, and bells of Ireland with a white bow.",
      es: "Un tributo de pie de rosas fucsia y rubor, lirios melocotón y campanas de Irlanda con moño blanco.",
    },
    description: {
      en: "A soft, uplifting standing spray — fuchsia, pink, and blush roses with peach lilies, white chrysanthemums, antique hydrangea, lilac stock, white lisianthus, and baby's breath, crowned with bells of Ireland and framed in palm, finished with a white satin bow and long ribbons. Set on an easel for a funeral, wake, or memorial. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Un tributo de pie suave y luminoso — rosas fucsia, rosadas y rubor con lirios melocotón, crisantemos blancos, hortensia antigua, alhelí lila, lisianthus blanco y gypsophila, coronado con campanas de Irlanda y enmarcado en palma, rematado con un moño de satín blanco y cintas largas. Montado en atril para un funeral, velorio o servicio memorial. Hecho a mano en nuestra tienda y entregado en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/pastel-grace-spray.jpg", alt: { en: "Pastel Grace Spray", es: "Tributo Rosa Pastel" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standing", label: { en: "Standing spray", es: "Tributo de pie" }, priceCents: 19999 },
    ],
    tags: ["same-day"],
    occasions: ["sympathy"],
    colorFamily: ["pink", "pastel"],
    active: true,
    seo: {
      title: { en: "Pastel Grace — Pink Rose & Lily Standing Spray | Diva Flowers", es: "Tributo Rosa Pastel — Tributo de Pie de Rosas y Lirios | Diva Flowers" },
      description: {
        en: "A standing spray of fuchsia and blush roses, peach lilies, and bells of Ireland with a white bow. Same-day delivery on Long Island.",
        es: "Un tributo de pie de rosas fucsia y rubor, lirios melocotón y campanas de Irlanda con moño blanco. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-sym-garden-halo-wreath",
    slug: "garden-halo-wreath",
    addedAt: "2026-10-14",
    title: { en: "Garden Halo Wreath", es: "Corona Halo de Jardín" },
    category: "sympathy",
    blurb: {
      en: "A round wreath framed in a halo of palm with pink and lilac roses, lilies, and a white sash.",
      es: "Una corona redonda enmarcada en un halo de palma con rosas rosadas y lila, lirios y banda blanca.",
    },
    description: {
      en: "A round standing wreath set in a full halo of palm — fuchsia, pink, and lilac roses with lime chrysanthemums, stargazer lilies, lilac hydrangea, purple and white stock, lisianthus, and spray roses, crossed by a white satin sash and bow that can carry a name or a message. Set on an easel for a funeral, wake, or memorial. Tell us the words for the sash in your card message. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Una corona redonda de pie dentro de un halo completo de palma — rosas fucsia, rosadas y lila con crisantemos lima, lirios stargazer, hortensia lila, alhelí morado y blanco, lisianthus y mini rosas, cruzada por una banda y un moño de satín blanco que pueden llevar un nombre o un mensaje. Montada en atril para un funeral, velorio o servicio memorial. Escríbenos las palabras de la banda en el mensaje de la tarjeta. Hecha a mano en nuestra tienda y entregada en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/garden-halo-wreath.jpg", alt: { en: "Garden Halo Wreath", es: "Corona Halo de Jardín" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standing", label: { en: "Standing wreath", es: "Corona de pie" }, priceCents: 49999 },
    ],
    tags: ["same-day"],
    occasions: ["sympathy"],
    colorFamily: ["pink", "mixed"],
    active: true,
    seo: {
      title: { en: "Garden Halo — Rose & Lily Funeral Wreath | Diva Flowers", es: "Corona Halo de Jardín — Corona Fúnebre de Rosas y Lirios | Diva Flowers" },
      description: {
        en: "A round wreath framed in a halo of palm with pink and lilac roses, lilies, and a white sash. Same-day delivery on Long Island.",
        es: "Una corona redonda enmarcada en un halo de palma con rosas rosadas y lila, lirios y banda blanca. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-peacock-paradise",
    slug: "peacock-paradise",
    addedAt: "2026-10-15",
    title: { en: "Peacock Paradise", es: "Paraíso de Pavo Real" },
    category: "arrangements",
    blurb: {
      en: "A grand tropical arrangement with peacock feathers, birds of paradise, and lilac, fuchsia, and blue roses.",
      es: "Un gran arreglo tropical con plumas de pavo real, aves del paraíso y rosas lila, fucsia y azules.",
    },
    description: {
      en: "A grand, show-stopping arrangement with a tropical heart — peacock feathers and birds of paradise rising over heliconia, bells of Ireland, and golden solidago, with lilac, fuchsia, and blue roses, yellow gerbera daisies, and antique and green hydrangea gathered in a black diamond-pattern vase. Made for the celebration that deserves a statement: a milestone birthday, a big congratulations, or an anniversary to remember.",
      es: "Un gran arreglo de impacto con corazón tropical — plumas de pavo real y aves del paraíso que se elevan sobre heliconias, campanas de Irlanda y solidago dorado, con rosas lila, fucsia y azules, gerberas amarillas e hortensia antigua y verde reunidas en un jarrón negro con rombos. Hecho para la celebración que merece un gesto grande: un cumpleaños especial, unas grandes felicitaciones o un aniversario para recordar.",
    },
    images: [
      { src: "/products/peacock-paradise.jpg", alt: { en: "Peacock Paradise", es: "Paraíso de Pavo Real" }, aspect: "4/5" },
      { src: "/products/peacock-paradise-2.jpg", alt: { en: "Peacock Paradise, view 2", es: "Paraíso de Pavo Real, vista 2" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 24999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "congrats", "anniversary", "just-because", "romance", "thank-you", "get-well", "graduation", "mothers-day", "thinking-of-you"],
    colorFamily: ["mixed", "pink", "red", "green"],
    active: true,
    seo: {
      title: { en: "Peacock Paradise — Bird of Paradise & Rose Tropical Arrangement | Diva Flowers", es: "Paraíso de Pavo Real — Aves del Paraíso y Rosas Tropicales | Diva Flowers" },
      description: {
        en: "A grand tropical arrangement with peacock feathers, birds of paradise, and lilac, fuchsia, and blue roses. Same-day delivery on Long Island.",
        es: "Un gran arreglo tropical con plumas de pavo real, aves del paraíso y rosas lila, fucsia y azules. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-pastel-pop",
    slug: "pastel-pop",
    addedAt: "2026-10-15",
    title: { en: "Pastel Pop", es: "Pop Pastel" },
    category: "arrangements",
    blurb: {
      en: "Peach and pink roses with fuchsia gerberas, white allium, and lime hydrangea in a leaf-lined cube.",
      es: "Rosas melocotón y rosadas con gerberas fucsia, allium blanco e hortensia verde lima en un cubo forrado de hoja.",
    },
    description: {
      en: "A cheerful low arrangement in a leaf-lined glass cube — peach and pink roses with fuchsia gerbera daisies, round white allium, pink carnations, lime-green hydrangea, and fuzzy green dianthus. Soft and playful for a birthday, a new baby, a thank-you, or Mother's Day.",
      es: "Un arreglo bajo y alegre en un cubo de vidrio forrado de hoja — rosas melocotón y rosadas con gerberas fucsia, allium blancos redondos, claveles rosados, hortensia verde lima y dianthus verde. Suave y divertido para un cumpleaños, un bebé, un gracias o el Día de la Madre.",
    },
    images: [
      { src: "/products/pastel-pop.jpg", alt: { en: "Pastel Pop", es: "Pop Pastel" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 11999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "new-baby", "thank-you", "just-because", "mothers-day", "anniversary", "romance", "congrats", "get-well", "thinking-of-you", "graduation"],
    colorFamily: ["pastel", "pink", "green", "mixed"],
    active: true,
    seo: {
      title: { en: "Pastel Pop — Gerbera & Peach Rose Cube | Diva Flowers", es: "Pop Pastel — Cubo de Gerberas y Rosas Melocotón | Diva Flowers" },
      description: {
        en: "Peach and pink roses with fuchsia gerberas, white allium, and lime hydrangea in a leaf-lined cube. Same-day delivery on Long Island.",
        es: "Rosas melocotón y rosadas con gerberas fucsia, allium blanco e hortensia verde lima en un cubo forrado de hoja. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-scarlet-romance",
    slug: "scarlet-romance",
    addedAt: "2026-10-15",
    title: { en: "Scarlet Romance", es: "Romance Escarlata" },
    category: "arrangements",
    blurb: {
      en: "Red, fuchsia, and lilac roses with red ranunculus, purple anemones, and pink hydrangea in a deep-red vase.",
      es: "Rosas rojas, fucsia y lila con ranúnculos rojos, anémonas moradas e hortensia rosa en un jarrón rojo oscuro.",
    },
    description: {
      en: "A lush romantic arrangement in a deep-red glass vase — red, fuchsia, and lilac roses with red ranunculus, purple anemones, and soft pink hydrangea, finished with a collar of folded green leaves. Passionate and full for an anniversary, a romantic surprise, or a birthday that should feel like a love letter.",
      es: "Un arreglo romántico y frondoso en un jarrón de vidrio rojo oscuro — rosas rojas, fucsia y lila con ranúnculos rojos, anémonas moradas e hortensia rosa suave, rematado con un collar de hojas verdes plegadas. Apasionado y lleno para un aniversario, una sorpresa romántica o un cumpleaños que debe sentirse como una carta de amor.",
    },
    images: [
      { src: "/products/scarlet-romance.jpg", alt: { en: "Scarlet Romance", es: "Romance Escarlata" }, aspect: "4/5" },
      { src: "/products/scarlet-romance-2.jpg", alt: { en: "Scarlet Romance, view 2", es: "Romance Escarlata, vista 2" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 19999 },
    ],
    tags: ["same-day"],
    occasions: ["romance", "anniversary", "birthday", "just-because", "thank-you", "congrats", "get-well", "graduation", "mothers-day", "thinking-of-you"],
    colorFamily: ["red", "pink", "white", "green", "mixed"],
    active: true,
    seo: {
      title: { en: "Scarlet Romance — Red Rose & Ranunculus Vase | Diva Flowers", es: "Romance Escarlata — Rosas Rojas y Ranúnculos en Jarrón | Diva Flowers" },
      description: {
        en: "Red, fuchsia, and lilac roses with red ranunculus, purple anemones, and pink hydrangea in a deep-red vase. Same-day delivery on Long Island.",
        es: "Rosas rojas, fucsia y lila con ranúnculos rojos, anémonas moradas e hortensia rosa en un jarrón rojo oscuro. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-fiesta-cube",
    slug: "fiesta-cube",
    addedAt: "2026-10-15",
    title: { en: "Fiesta Cube", es: "Cubo Fiesta" },
    category: "arrangements",
    blurb: {
      en: "A bright cube with a yellow rose at its heart, fuchsia and orange roses, and purple lisianthus.",
      es: "Un cubo alegre con una rosa amarilla al centro, rosas fucsia y naranja y lisianthus morado.",
    },
    description: {
      en: "A party in a leaf-lined glass cube — a sunny yellow rose at the center surrounded by fuchsia and orange roses, purple lisianthus, hypericum berries, and fresh greens. Bright and compact for a birthday, a get-well wish, or a just-because that brings color to the room.",
      es: "Una fiesta en un cubo de vidrio forrado de hoja — una rosa amarilla al centro rodeada de rosas fucsia y naranja, lisianthus morado, frutos de hypericum y follaje fresco. Alegre y compacto para un cumpleaños, un deseo de pronta recuperación o un porque sí que llena de color el lugar.",
    },
    images: [
      { src: "/products/fiesta-cube.jpg", alt: { en: "Fiesta Cube", es: "Cubo Fiesta" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 11999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "get-well", "just-because", "thank-you", "anniversary", "romance", "thinking-of-you"],
    colorFamily: ["mixed", "pink", "green"],
    active: true,
    seo: {
      title: { en: "Fiesta Cube — Yellow & Fuchsia Rose Cube | Diva Flowers", es: "Cubo Fiesta — Cubo de Rosas Amarillas y Fucsia | Diva Flowers" },
      description: {
        en: "A bright cube with a yellow rose at its heart, fuchsia and orange roses, and purple lisianthus. Same-day delivery on Long Island.",
        es: "Un cubo alegre con una rosa amarilla al centro, rosas fucsia y naranja y lisianthus morado. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-lime-orchid-cloud",
    slug: "lime-orchid-cloud",
    addedAt: "2026-10-15",
    title: { en: "Lime Orchid Cloud", es: "Nube de Orquídea Lima" },
    category: "arrangements",
    blurb: {
      en: "Lime-green cymbidium orchids with white roses, white hydrangea, and trailing eucalyptus.",
      es: "Orquídeas cymbidium verde lima con rosas blancas, hortensia blanca y eucalipto colgante.",
    },
    description: {
      en: "A serene arrangement in green and white — lime-green cymbidium orchids with white roses, white hydrangea, fuzzy green dianthus, white stock, and a sweep of bear grass, with seeded eucalyptus trailing from a leaf-lined cube. Calm and elegant for an anniversary, a thank-you, or a gesture of sympathy. Choose the size that fits the moment.",
      es: "Un arreglo sereno en verde y blanco — orquídeas cymbidium verde lima con rosas blancas, hortensia blanca, dianthus verde, alhelí blanco y un arco de bear grass, con eucalipto que cae desde un cubo forrado de hoja. Tranquilo y elegante para un aniversario, un gracias o un gesto de condolencia. Elige el tamaño que va con el momento.",
    },
    images: [
      { src: "/products/lime-orchid-cloud.jpg", alt: { en: "Lime Orchid Cloud", es: "Nube de Orquídea Lima" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 4999 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 7499 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 9999 },
    ],
    tags: ["same-day"],
    occasions: ["sympathy", "anniversary", "romance", "thank-you"],
    colorFamily: ["green", "white", "pastel"],
    active: true,
    seo: {
      title: { en: "Lime Orchid Cloud — Green Cymbidium Orchid & White Rose Cube | Diva Flowers", es: "Nube de Orquídea Lima — Orquídeas Verdes y Rosas Blancas | Diva Flowers" },
      description: {
        en: "Lime-green cymbidium orchids with white roses, white hydrangea, and trailing eucalyptus. Same-day delivery on Long Island.",
        es: "Orquídeas cymbidium verde lima con rosas blancas, hortensia blanca y eucalipto colgante. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-sunny-garden",
    slug: "sunny-garden",
    addedAt: "2026-10-15",
    title: { en: "Sunny Garden", es: "Jardín Soleado" },
    category: "arrangements",
    blurb: {
      en: "A low garden arrangement with red and orange roses, a sunflower, pink lilies, and baby's breath.",
      es: "Un arreglo de jardín bajo con rosas rojas y naranja, un girasol, lirios rosados y nube.",
    },
    description: {
      en: "A wide, low arrangement that looks freshly picked from the garden — red and orange roses with a bright sunflower, pink lilies, carnations, baby's breath, and loose greenery. Warm and generous for a birthday, a get-well visit, or a thank-you that feels like sunshine.",
      es: "Un arreglo amplio y bajo que parece recién cortado del jardín — rosas rojas y naranja con un girasol, lirios rosados, claveles, nube y follaje suelto. Cálido y generoso para un cumpleaños, una visita de pronta recuperación o un gracias que se siente como un día de sol.",
    },
    images: [
      { src: "/products/sunny-garden.jpg", alt: { en: "Sunny Garden", es: "Jardín Soleado" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 9999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "get-well", "thank-you", "just-because", "congrats"],
    colorFamily: ["mixed", "green", "red"],
    active: true,
    seo: {
      title: { en: "Sunny Garden — Sunflower & Red Rose Garden Arrangement | Diva Flowers", es: "Jardín Soleado — Arreglo de Girasol y Rosas Rojas | Diva Flowers" },
      description: {
        en: "A low garden arrangement with red and orange roses, a sunflower, pink lilies, and baby's breath. Same-day delivery on Long Island.",
        es: "Un arreglo de jardín bajo con rosas rojas y naranja, un girasol, lirios rosados y nube. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-harvest-table",
    slug: "harvest-table",
    addedAt: "2026-10-15",
    title: { en: "Harvest Table", es: "Mesa de Cosecha" },
    category: "arrangements",
    blurb: {
      en: "A fall centerpiece with a mini pumpkin, a sunflower, red and cream roses, and yellow lilies.",
      es: "Un centro de mesa de otoño con mini calabaza, girasol, rosas rojas y crema y lirios amarillos.",
    },
    description: {
      en: "A fall centerpiece made for the harvest table — a mini pumpkin and a sunflower among red and cream roses, yellow lilies, red spray roses, waxflower, and baby's breath, tied with a raffia bow. Low and full to sit at the center of a Thanksgiving dinner, a host's table, or an autumn celebration.",
      es: "Un centro de mesa de otoño hecho para la mesa de cosecha — una mini calabaza y un girasol entre rosas rojas y crema, lirios amarillos, mini rosas rojas, flor de cera y nube, atado con un lazo de rafia. Bajo y lleno para el centro de una cena de Acción de Gracias, la mesa de quien recibe o una celebración de otoño.",
    },
    images: [
      { src: "/products/harvest-table.jpg", alt: { en: "Harvest Table", es: "Mesa de Cosecha" }, aspect: "4/5" },
      { src: "/products/harvest-table-2.jpg", alt: { en: "Harvest Table, view 2", es: "Mesa de Cosecha, vista 2" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 9999 },
    ],
    tags: ["same-day", "seasonal"],
    occasions: ["thank-you", "just-because", "congrats", "thinking-of-you"],
    colorFamily: ["mixed"],
    active: true,
    seasonMonths: [9, 10, 11],
    seo: {
      title: { en: "Harvest Table — Fall Sunflower & Rose Centerpiece | Diva Flowers", es: "Mesa de Cosecha — Centro de Mesa de Otoño con Girasol y Rosas | Diva Flowers" },
      description: {
        en: "A fall centerpiece with a mini pumpkin, a sunflower, red and cream roses, and yellow lilies. Same-day delivery on Long Island.",
        es: "Un centro de mesa de otoño con mini calabaza, girasol, rosas rojas y crema y lirios amarillos. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-rose-cloud",
    slug: "rose-cloud",
    addedAt: "2026-10-15",
    title: { en: "Rose Cloud", es: "Nube de Rosas" },
    category: "arrangements",
    blurb: {
      en: "A dome of 24 red roses set in a cloud of baby's breath with eucalyptus.",
      es: "Una cúpula de 24 rosas rojas en una nube de gypsophila con eucalipto.",
    },
    description: {
      en: "Twenty-four deep-red roses gathered into a full, rounded dome and set in a soft cloud of baby's breath, with silver eucalyptus and golden solidago spilling over the edge of a low container. Classic and romantic for an anniversary, a birthday, Mother's Day, or a thinking-of-you that should feel grand.",
      es: "Veinticuatro rosas rojas intensas reunidas en una cúpula llena y redonda, dentro de una nube suave de gypsophila, con eucalipto plateado y solidago dorado que caen por el borde de un recipiente bajo. Clásico y romántico para un aniversario, un cumpleaños, el Día de la Madre o un pensando en ti que debe sentirse grande.",
    },
    images: [
      { src: "/products/rose-cloud.jpg", alt: { en: "Rose Cloud", es: "Nube de Rosas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "24 roses", es: "24 rosas" }, priceCents: 16999 },
    ],
    tags: ["same-day"],
    occasions: ["romance", "anniversary", "birthday", "mothers-day", "thinking-of-you"],
    colorFamily: ["red", "white"],
    active: true,
    seo: {
      title: { en: "Rose Cloud — 24 Red Roses with Baby's Breath | Diva Flowers", es: "Nube de Rosas — 24 Rosas Rojas con Gypsophila | Diva Flowers" },
      description: {
        en: "A dome of 24 red roses set in a cloud of baby's breath with eucalyptus. Same-day delivery on Long Island.",
        es: "Una cúpula de 24 rosas rojas en una nube de gypsophila con eucalipto. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-hydrangea-sky",
    slug: "hydrangea-sky",
    addedAt: "2026-10-22",
    title: { en: "Hydrangea Sky", es: "Cielo de Hortensias" },
    category: "arrangements",
    blurb: {
      en: "Blue hydrangea with pink roses, white cymbidium orchids, and purple lisianthus in a green glass vase.",
      es: "Hortensia azul con rosas rosadas, orquídeas cymbidium blancas y lisianthus morado en un jarrón de vidrio verde.",
    },
    description: {
      en: "A soft, sky-colored arrangement — blue hydrangea with blush-pink roses, white cymbidium orchids, purple lisianthus, and lime-green hydrangea, gathered in a green glass vase. Fresh and gentle for a birthday, Mother's Day, a new baby, or a thinking-of-you. Choose the size that fits the moment.",
      es: "Un arreglo suave en colores de cielo — hortensia azul con rosas rosadas, orquídeas cymbidium blancas, lisianthus morado e hortensia verde lima, en un jarrón de vidrio verde. Fresco y delicado para un cumpleaños, el Día de la Madre, un bebé o un pensando en ti. Elige el tamaño que va con el momento.",
    },
    images: [
      { src: "/products/hydrangea-sky.jpg", alt: { en: "Hydrangea Sky", es: "Cielo de Hortensias" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 8999 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 12499 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 17499 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "mothers-day", "thinking-of-you", "just-because", "thank-you", "get-well", "congrats", "graduation", "new-baby"],
    colorFamily: ["pastel", "mixed", "pink", "green"],
    active: true,
    seo: {
      title: { en: "Hydrangea Sky — Blue Hydrangea & Pink Rose Arrangement | Diva Flowers", es: "Cielo de Hortensias — Hortensia Azul y Rosas Rosadas | Diva Flowers" },
      description: {
        en: "Blue hydrangea with pink roses, white cymbidium orchids, and purple lisianthus in a green glass vase. Same-day delivery on Long Island.",
        es: "Hortensia azul con rosas rosadas, orquídeas cymbidium blancas y lisianthus morado en un jarrón de vidrio verde. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-autumn-sunflower",
    slug: "autumn-sunflower",
    addedAt: "2026-10-22",
    title: { en: "Autumn Sunflower", es: "Girasol de Otoño" },
    category: "arrangements",
    blurb: {
      en: "A fall arrangement of sunflowers with red, orange, and yellow roses, mums, and a raffia bow.",
      es: "Un arreglo de otoño de girasoles con rosas rojas, naranja y amarillas, crisantemos y lazo de rafia.",
    },
    description: {
      en: "Autumn in full color — sunflowers with red, orange, and yellow roses, burgundy chrysanthemums, golden solidago, and fresh greens, finished with a rustic raffia bow. A warm hello for a host, a neighbor, or anyone who loves the season.",
      es: "El otoño a todo color — girasoles con rosas rojas, naranja y amarillas, crisantemos burdeos, solidago dorado y follaje fresco, rematado con un lazo rústico de rafia. Un saludo cálido para quien te recibe, un vecino o quien ama la temporada.",
    },
    images: [
      { src: "/products/autumn-sunflower.jpg", alt: { en: "Autumn Sunflower", es: "Girasol de Otoño" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 9999 },
    ],
    tags: ["same-day", "seasonal"],
    occasions: [],
    colorFamily: ["mixed"],
    active: true,
    seasonMonths: [9, 10, 11],
    seo: {
      title: { en: "Autumn Sunflower — Fall Sunflower & Rose Arrangement | Diva Flowers", es: "Girasol de Otoño — Arreglo de Otoño con Girasoles y Rosas | Diva Flowers" },
      description: {
        en: "A fall arrangement of sunflowers with red, orange, and yellow roses, mums, and a raffia bow. Same-day delivery on Long Island.",
        es: "Un arreglo de otoño de girasoles con rosas rojas, naranja y amarillas, crisantemos y lazo de rafia. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-coral-orchid-garden",
    slug: "coral-orchid-garden",
    addedAt: "2026-10-22",
    title: { en: "Coral Orchid Garden", es: "Jardín de Orquídea Coral" },
    category: "arrangements",
    blurb: {
      en: "Pink and yellow roses with coral orchids, blush hydrangea, and white lisianthus.",
      es: "Rosas rosadas y amarillas con orquídeas coral, hortensia rubor y lisianthus blanco.",
    },
    description: {
      en: "A low, wide garden arrangement — pink and buttery-yellow roses with coral and orange orchids, blush hydrangea, white lisianthus, round allium, and a sweep of bear grass. Lush and joyful for a birthday, a congratulations, or a get-well wish. Choose the size that fits the moment.",
      es: "Un arreglo de jardín bajo y amplio — rosas rosadas y amarillo mantequilla con orquídeas coral y naranja, hortensia rubor, lisianthus blanco, allium redondo y un arco de bear grass. Frondoso y alegre para un cumpleaños, unas felicitaciones o un deseo de pronta recuperación. Elige el tamaño que va con el momento.",
    },
    images: [
      { src: "/products/coral-orchid-garden.jpg", alt: { en: "Coral Orchid Garden", es: "Jardín de Orquídea Coral" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 9999 },
      { id: "grand", label: { en: "Grand", es: "Grande" }, priceCents: 14999 },
      { id: "diva", label: { en: "Diva", es: "Diva" }, priceCents: 18999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "get-well", "congrats", "thinking-of-you"],
    colorFamily: ["mixed", "pink"],
    active: true,
    seo: {
      title: { en: "Coral Orchid Garden — Orchid & Rose Garden Arrangement | Diva Flowers", es: "Jardín de Orquídea Coral — Orquídeas y Rosas de Jardín | Diva Flowers" },
      description: {
        en: "Pink and yellow roses with coral orchids, blush hydrangea, and white lisianthus. Same-day delivery on Long Island.",
        es: "Rosas rosadas y amarillas con orquídeas coral, hortensia rubor y lisianthus blanco. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-autumn-fiesta",
    slug: "autumn-fiesta",
    addedAt: "2026-10-22",
    title: { en: "Autumn Fiesta", es: "Fiesta de Otoño" },
    category: "arrangements",
    blurb: {
      en: "A generous fall arrangement with orange gerberas, sunflowers, red roses, and lilac stock.",
      es: "Un arreglo de otoño generoso con gerberas naranja, girasoles, rosas rojas y alhelí lila.",
    },
    description: {
      en: "A wide, festive fall arrangement — orange gerbera daisies and sunflowers with red and orange roses, lilac stock, green hydrangea, and baby's breath. Bright and abundant for a birthday, a congratulations, or a thank-you table in autumn.",
      es: "Un arreglo de otoño amplio y festivo — gerberas naranja y girasoles con rosas rojas y naranja, alhelí lila, hortensia verde y nube. Luminoso y abundante para un cumpleaños, unas felicitaciones o una mesa de gracias en otoño.",
    },
    images: [
      { src: "/products/autumn-fiesta.jpg", alt: { en: "Autumn Fiesta", es: "Fiesta de Otoño" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 14999 },
    ],
    tags: ["same-day", "seasonal"],
    occasions: ["birthday", "congrats", "thank-you"],
    colorFamily: ["mixed", "green", "pastel"],
    active: true,
    seasonMonths: [9, 10, 11],
    seo: {
      title: { en: "Autumn Fiesta — Fall Gerbera & Sunflower Arrangement | Diva Flowers", es: "Fiesta de Otoño — Arreglo de Otoño con Gerberas y Girasoles | Diva Flowers" },
      description: {
        en: "A generous fall arrangement with orange gerberas, sunflowers, red roses, and lilac stock. Same-day delivery on Long Island.",
        es: "Un arreglo de otoño generoso con gerberas naranja, girasoles, rosas rojas y alhelí lila. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-chilides-garden",
    slug: "chilides-garden",
    addedAt: "2026-10-22",
    title: { en: "Chilides Garden", es: "Jardín de Chilides" },
    category: "arrangements",
    blurb: {
      en: "Yellow roses with purple stock, red gladiolus, white snapdragon, and a big golden bow.",
      es: "Rosas amarillas con alhelí morado, gladiolos rojos, boca de dragón blanca y un gran moño dorado.",
    },
    description: {
      en: "A wide, cheerful arrangement with yellow roses, purple stock, red gladiolus, white snapdragon, and green hydrangea, finished with a big golden polka-dot bow at its heart. Bright and celebratory for a birthday, a congratulations, or a thinking-of-you that should shine.",
      es: "Un arreglo amplio y alegre con rosas amarillas, alhelí morado, gladiolos rojos, boca de dragón blanca e hortensia verde, rematado con un gran moño dorado de lunares al centro. Luminoso y festivo para un cumpleaños, unas felicitaciones o un pensando en ti que debe brillar.",
    },
    images: [
      { src: "/products/chilides-garden.jpg", alt: { en: "Chilides Garden", es: "Jardín de Chilides" }, aspect: "4/5" },
      { src: "/products/chilides-garden-2.jpg", alt: { en: "Chilides Garden, view 2", es: "Jardín de Chilides, vista 2" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 14999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "congrats", "thinking-of-you"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Chilides Garden — Yellow Rose & Gladiolus Arrangement | Diva Flowers", es: "Jardín de Chilides — Rosas Amarillas y Gladiolos | Diva Flowers" },
      description: {
        en: "Yellow roses with purple stock, red gladiolus, white snapdragon, and a big golden bow. Same-day delivery on Long Island.",
        es: "Rosas amarillas con alhelí morado, gladiolos rojos, boca de dragón blanca y un gran moño dorado. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-bud-vase-garden",
    slug: "bud-vase-garden",
    addedAt: "2026-10-22",
    title: { en: "Bud Vase Garden", es: "Jardín de Floreros" },
    category: "arrangements",
    blurb: {
      en: "A set of nine bud vases with delphinium, white dahlias, anemones, green orchids, roses, and blue hydrangea.",
      es: "Un set de nueve floreritos con delphinium, dalias blancas, anémonas, orquídeas verdes, rosas e hortensia azul.",
    },
    description: {
      en: "Nine cut-glass bud vases, each with its own small arrangement — blue delphinium, white dahlias, purple anemones, lime cymbidium orchids, white roses and lisianthus, and blue hydrangea. Sold as a set of nine to run down a long table: made for birthday parties, bridal showers, graduations, and dinners that deserve a centerpiece.",
      es: "Nueve floreritos de vidrio tallado, cada uno con su pequeño arreglo — delphinium azul, dalias blancas, anémonas moradas, orquídeas cymbidium verde lima, rosas y lisianthus blancos e hortensia azul. Se venden como set de nueve para recorrer una mesa larga: hechos para fiestas de cumpleaños, bridal showers, graduaciones y cenas que merecen un centro de mesa.",
    },
    images: [
      { src: "/products/bud-vase-garden.jpg", alt: { en: "Bud Vase Garden", es: "Jardín de Floreros" }, aspect: "4/5" },
    ],
    variants: [
      { id: "set-9", label: { en: "Set of 9", es: "Set de 9" }, priceCents: 31499 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "graduation"],
    colorFamily: ["pastel", "white", "green"],
    active: true,
    seo: {
      title: { en: "Bud Vase Garden — Dahlia & Delphinium Centerpiece Set of 9 | Diva Flowers", es: "Jardín de Floreros — Set de 9 Centros con Dalias | Diva Flowers" },
      description: {
        en: "A set of nine bud vases with delphinium, white dahlias, anemones, green orchids, roses, and blue hydrangea. Same-day delivery on Long Island.",
        es: "Un set de nueve floreritos con delphinium, dalias blancas, anémonas, orquídeas verdes, rosas e hortensia azul. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-crimson-trio",
    slug: "crimson-trio",
    addedAt: "2026-10-22",
    title: { en: "Crimson Trio", es: "Trío Carmesí" },
    category: "arrangements",
    blurb: {
      en: "A trio of leaf-lined cubes with red roses and deep purple blooms, sold as a set of three.",
      es: "Un trío de cubos forrados de hoja con rosas rojas y flores moradas intensas, en set de tres.",
    },
    description: {
      en: "Three low, leaf-lined glass cubes filled with red roses and deep purple and burgundy blooms — sold as a set of three to dress a table for a birthday dinner, a celebration, or an event. Rich and coordinated, each piece works alone or together as a centerpiece.",
      es: "Tres cubos bajos de vidrio forrados de hoja con rosas rojas y flores moradas y burdeos intensas — se venden como set de tres para vestir la mesa de una cena de cumpleaños, una celebración o un evento. Intensos y coordinados, cada pieza funciona sola o juntas como centro de mesa.",
    },
    images: [
      { src: "/products/crimson-trio.jpg", alt: { en: "Crimson Trio", es: "Trío Carmesí" }, aspect: "4/5" },
    ],
    variants: [
      { id: "set-3", label: { en: "Set of 3", es: "Set de 3" }, priceCents: 22499 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "congrats"],
    colorFamily: ["red", "mixed", "green"],
    active: true,
    seo: {
      title: { en: "Crimson Trio — Red Rose Centerpiece Set of 3 | Diva Flowers", es: "Trío Carmesí — Set de 3 Centros de Rosas Rojas | Diva Flowers" },
      description: {
        en: "A trio of leaf-lined cubes with red roses and deep purple blooms, sold as a set of three. Same-day delivery on Long Island.",
        es: "Un trío de cubos forrados de hoja con rosas rojas y flores moradas intensas, en set de tres. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-pumpkin-patch",
    slug: "pumpkin-patch",
    addedAt: "2026-10-22",
    title: { en: "Pumpkin Patch", es: "Calabaza y Girasol" },
    category: "arrangements",
    blurb: {
      en: "A fall vase with sunflowers, orange gerberas, a little pumpkin, red roses, and mums.",
      es: "Un jarrón de otoño con girasoles, gerberas naranja, una calabacita, rosas rojas y crisantemos.",
    },
    description: {
      en: "A cheerful fall arrangement in a glass vase — sunflowers and orange gerbera daisies with a little orange pumpkin, red roses, rust chrysanthemums, and golden solidago. A sweet thank-you, a birthday hello, or a bit of autumn for the kitchen table.",
      es: "Un arreglo de otoño alegre en jarrón de vidrio — girasoles y gerberas naranja con una calabacita naranja, rosas rojas, crisantemos óxido y solidago dorado. Un gracias dulce, un saludo de cumpleaños o un poco de otoño para la mesa de la cocina.",
    },
    images: [
      { src: "/products/pumpkin-patch.jpg", alt: { en: "Pumpkin Patch", es: "Calabaza y Girasol" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 4999 },
    ],
    tags: ["same-day", "seasonal"],
    occasions: ["thank-you", "just-because", "birthday"],
    colorFamily: ["mixed", "green", "red"],
    active: true,
    seasonMonths: [9, 10, 11],
    seo: {
      title: { en: "Pumpkin Patch — Fall Sunflower & Gerbera Vase | Diva Flowers", es: "Calabaza y Girasol — Jarrón de Otoño con Girasoles | Diva Flowers" },
      description: {
        en: "A fall vase with sunflowers, orange gerberas, a little pumpkin, red roses, and mums. Same-day delivery on Long Island.",
        es: "Un jarrón de otoño con girasoles, gerberas naranja, una calabacita, rosas rojas y crisantemos. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-lavender-wrap",
    slug: "lavender-wrap",
    addedAt: "2026-10-22",
    title: { en: "Lavender Wrap", es: "Ramo Lavanda" },
    category: "bouquets",
    blurb: {
      en: "A bouquet wrapped in pink paper with purple hydrangea, lilac roses, orange gerberas, and stock.",
      es: "Un ramo en papel rosa con hortensia morada, rosas lila, gerberas naranja y alhelí.",
    },
    description: {
      en: "A hand-tied bouquet wrapped in soft pink paper — purple hydrangea, lilac roses, orange gerbera daisies, purple stock, and baby's breath. Easy to give and full of color for a birthday, Mother's Day, a congratulations, or a retirement send-off.",
      es: "Un ramo atado a mano en papel rosa suave — hortensia morada, rosas lila, gerberas naranja, alhelí morado y nube. Fácil de regalar y lleno de color para un cumpleaños, el Día de la Madre, unas felicitaciones o una despedida de jubilación.",
    },
    images: [
      { src: "/products/lavender-wrap.jpg", alt: { en: "Lavender Wrap", es: "Ramo Lavanda" }, aspect: "4/5" },
    ],
    variants: [
      { id: "bouquet", label: { en: "Bouquet", es: "Ramo" }, priceCents: 8999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "anniversary", "romance", "mothers-day", "just-because", "thank-you", "congrats", "get-well", "graduation", "thinking-of-you"],
    colorFamily: ["pastel", "mixed", "pink", "white", "green"],
    active: true,
    seo: {
      title: { en: "Lavender Wrap — Hydrangea & Lilac Rose Bouquet | Diva Flowers", es: "Ramo Lavanda — Ramo de Hortensia y Rosas Lila | Diva Flowers" },
      description: {
        en: "A bouquet wrapped in pink paper with purple hydrangea, lilac roses, orange gerberas, and stock. Same-day delivery on Long Island.",
        es: "Un ramo en papel rosa con hortensia morada, rosas lila, gerberas naranja y alhelí. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-sunshine-and-wine",
    slug: "sunshine-and-wine",
    addedAt: "2026-10-22",
    title: { en: "Sunshine & Wine", es: "Sol y Vino" },
    category: "arrangements",
    blurb: {
      en: "Yellow and pink roses with red spray roses and greens in a leaf-lined bowl.",
      es: "Rosas amarillas y rosadas con mini rosas rojas y follaje en un tazón forrado de hoja.",
    },
    description: {
      en: "Sunshine and wine in one arrangement — bright yellow and soft pink roses with deep red spray roses and fresh greens, set low in a leaf-lined glass bowl. A cheerful, easy gift for a birthday, an anniversary, or a just-because.",
      es: "Sol y vino en un solo arreglo — rosas amarillas y rosadas suaves con mini rosas rojas intensas y follaje fresco, bajo en un tazón de vidrio forrado de hoja. Un regalo alegre y fácil para un cumpleaños, un aniversario o un porque sí.",
    },
    images: [
      { src: "/products/sunshine-and-wine.jpg", alt: { en: "Sunshine & Wine", es: "Sol y Vino" }, aspect: "4/5" },
      { src: "/products/sunshine-and-wine-2.jpg", alt: { en: "Sunshine & Wine, view 2", es: "Sol y Vino, vista 2" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 7999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "anniversary", "just-because", "thank-you", "get-well", "romance", "congrats", "thinking-of-you", "graduation"],
    colorFamily: ["red", "mixed", "pink", "green"],
    active: true,
    seo: {
      title: { en: "Sunshine & Wine — Yellow & Red Rose Arrangement | Diva Flowers", es: "Sol y Vino — Arreglo de Rosas Amarillas y Rojas | Diva Flowers" },
      description: {
        en: "Yellow and pink roses with red spray roses and greens in a leaf-lined bowl. Same-day delivery on Long Island.",
        es: "Rosas amarillas y rosadas con mini rosas rojas y follaje en un tazón forrado de hoja. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-golden-harvest",
    slug: "golden-harvest",
    addedAt: "2026-10-22",
    title: { en: "Golden Harvest", es: "Cosecha Dorada" },
    category: "arrangements",
    blurb: {
      en: "A fall arrangement of sunflowers, orange and red roses, a little yellow pumpkin, and solidago.",
      es: "Un arreglo de otoño de girasoles, rosas naranja y rojas, una calabacita amarilla y solidago.",
    },
    description: {
      en: "A golden fall arrangement — sunflowers with orange and red roses, a little yellow pumpkin, golden solidago, and fresh greens. Small and sunny for a thank-you, a get-well wish, or a just-because in autumn.",
      es: "Un arreglo dorado de otoño — girasoles con rosas naranja y rojas, una calabacita amarilla, solidago dorado y follaje fresco. Pequeño y soleado para un gracias, un deseo de pronta recuperación o un porque sí en otoño.",
    },
    images: [
      { src: "/products/golden-harvest.jpg", alt: { en: "Golden Harvest", es: "Cosecha Dorada" }, aspect: "4/5" },
      { src: "/products/golden-harvest-2.jpg", alt: { en: "Golden Harvest, view 2", es: "Cosecha Dorada, vista 2" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 4999 },
    ],
    tags: ["same-day", "seasonal"],
    occasions: ["thank-you", "just-because", "get-well"],
    colorFamily: ["mixed", "red", "green"],
    active: true,
    seasonMonths: [9, 10, 11],
    seo: {
      title: { en: "Golden Harvest — Fall Sunflower & Rose Arrangement | Diva Flowers", es: "Cosecha Dorada — Arreglo de Otoño con Girasoles y Rosas | Diva Flowers" },
      description: {
        en: "A fall arrangement of sunflowers, orange and red roses, a little yellow pumpkin, and solidago. Same-day delivery on Long Island.",
        es: "Un arreglo de otoño de girasoles, rosas naranja y rojas, una calabacita amarilla y solidago. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-teddy-love-basket",
    slug: "teddy-love-basket",
    addedAt: "2026-10-22",
    title: { en: "Teddy Love Basket", es: "Canasta Osito de Amor" },
    category: "arrangements",
    blurb: {
      en: "A large basket of red roses, purple delphinium, and gladiolus with a pink teddy bear and red bow.",
      es: "Una gran canasta de rosas rojas, delphinium morado y gladiolos con un osito rosado y moño rojo.",
    },
    description: {
      en: "A grand gift basket overflowing with red roses, purple delphinium, gladiolus, and lush greens, finished with a red satin bow and long ribbons and a soft pink teddy bear tucked in front. A showstopper for an anniversary, a romantic surprise, a birthday, or a new baby.",
      es: "Una gran canasta de regalo llena de rosas rojas, delphinium morado, gladiolos y follaje frondoso, rematada con un moño de satín rojo, cintas largas y un osito de peluche rosado al frente. Una pieza de impacto para un aniversario, una sorpresa romántica, un cumpleaños o un bebé.",
    },
    images: [
      { src: "/products/teddy-love-basket.jpg", alt: { en: "Teddy Love Basket", es: "Canasta Osito de Amor" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 29999 },
    ],
    tags: ["same-day"],
    occasions: ["romance", "anniversary", "birthday", "just-because", "thank-you", "congrats", "new-baby", "get-well", "thinking-of-you", "mothers-day", "graduation"],
    colorFamily: ["red", "pink", "mixed", "green"],
    active: true,
    seo: {
      title: { en: "Teddy Love Basket — Red Rose Basket with Teddy Bear | Diva Flowers", es: "Canasta Osito de Amor — Rosas Rojas con Osito | Diva Flowers" },
      description: {
        en: "A large basket of red roses, purple delphinium, and gladiolus with a pink teddy bear and red bow. Same-day delivery on Long Island.",
        es: "Una gran canasta de rosas rojas, delphinium morado y gladiolos con un osito rosado y moño rojo. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-rose-heart",
    slug: "rose-heart",
    addedAt: "2026-10-22",
    title: { en: "Rose Heart", es: "Corazón de Rosas" },
    category: "arrangements",
    blurb: {
      en: "A heart of tightly packed red roses framed in white hydrangea.",
      es: "Un corazón de rosas rojas compactas enmarcado en hortensia blanca.",
    },
    description: {
      en: "A romantic heart of tightly packed red roses framed in a soft border of white hydrangea, with a light touch of bear grass at the top. A gift that says it all for an anniversary, a romantic surprise, Mother's Day, or Valentine's Day.",
      es: "Un corazón romántico de rosas rojas compactas enmarcado en un borde suave de hortensia blanca, con un toque de bear grass arriba. Un regalo que lo dice todo para un aniversario, una sorpresa romántica, el Día de la Madre o San Valentín.",
    },
    images: [
      { src: "/products/rose-heart.jpg", alt: { en: "Rose Heart", es: "Corazón de Rosas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 19999 },
    ],
    tags: ["same-day"],
    occasions: ["romance", "anniversary", "mothers-day", "just-because", "thinking-of-you", "valentines-day"],
    colorFamily: ["red", "white", "green"],
    active: true,
    seo: {
      title: { en: "Rose Heart — Red Rose Heart with White Hydrangea | Diva Flowers", es: "Corazón de Rosas — Corazón Rojo con Hortensia Blanca | Diva Flowers" },
      description: {
        en: "A heart of tightly packed red roses framed in white hydrangea. Same-day delivery on Long Island.",
        es: "Un corazón de rosas rojas compactas enmarcado en hortensia blanca. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-garden-bubble",
    slug: "garden-bubble",
    addedAt: "2026-10-22",
    title: { en: "Garden Bubble", es: "Burbuja de Jardín" },
    category: "arrangements",
    blurb: {
      en: "A yellow garden rose with peach roses, lilac stock, and hydrangea in a glass bubble vase.",
      es: "Una rosa de jardín amarilla con rosas melocotón, alhelí lila e hortensia en un florero de burbuja.",
    },
    description: {
      en: "A soft garden arrangement in a clear glass bubble vase — a buttery-yellow garden rose with peach and blush roses, lilac stock, and green, white, and pink hydrangea, with the stems visible through the glass. Fresh and pretty for a birthday, a congratulations, or a thank-you.",
      es: "Un arreglo de jardín suave en un florero de burbuja de vidrio transparente — una rosa de jardín amarillo mantequilla con rosas melocotón y rubor, alhelí lila e hortensia verde, blanca y rosa, con los tallos a la vista. Fresco y bonito para un cumpleaños, unas felicitaciones o un gracias.",
    },
    images: [
      { src: "/products/garden-bubble.jpg", alt: { en: "Garden Bubble", es: "Burbuja de Jardín" }, aspect: "4/5" },
      { src: "/products/garden-bubble-2.jpg", alt: { en: "Garden Bubble, view 2", es: "Burbuja de Jardín, vista 2" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 9999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday", "congrats", "thank-you"],
    colorFamily: ["pastel", "mixed", "pink", "green", "white"],
    active: true,
    seo: {
      title: { en: "Garden Bubble — Garden Rose & Hydrangea Bubble Vase | Diva Flowers", es: "Burbuja de Jardín — Rosa de Jardín e Hortensia en Burbuja | Diva Flowers" },
      description: {
        en: "A yellow garden rose with peach roses, lilac stock, and hydrangea in a glass bubble vase. Same-day delivery on Long Island.",
        es: "Una rosa de jardín amarilla con rosas melocotón, alhelí lila e hortensia en un florero de burbuja. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-velvet-dahlia",
    slug: "velvet-dahlia",
    addedAt: "2026-10-22",
    title: { en: "Velvet Dahlia", es: "Dalia de Terciopelo" },
    category: "arrangements",
    blurb: {
      en: "Red dahlias with purple anemones, red roses, lisianthus, and calla lilies in a leaf-lined cube.",
      es: "Dalias rojas con anémonas moradas, rosas rojas, lisianthus y calas en un cubo forrado de hoja.",
    },
    description: {
      en: "A velvety, romantic arrangement — deep red dahlias with purple anemones, red roses, purple lisianthus, and dark calla lilies in a leaf-lined glass cube. Rich and passionate for an anniversary, a romantic surprise, a birthday, or Valentine's Day.",
      es: "Un arreglo aterciopelado y romántico — dalias rojas intensas con anémonas moradas, rosas rojas, lisianthus morado y calas oscuras en un cubo de vidrio forrado de hoja. Intenso y apasionado para un aniversario, una sorpresa romántica, un cumpleaños o San Valentín.",
    },
    images: [
      { src: "/products/velvet-dahlia.jpg", alt: { en: "Velvet Dahlia", es: "Dalia de Terciopelo" }, aspect: "4/5" },
      { src: "/products/velvet-dahlia-2.jpg", alt: { en: "Velvet Dahlia, view 2", es: "Dalia de Terciopelo, vista 2" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 9999 },
    ],
    tags: ["same-day"],
    occasions: ["anniversary", "romance", "birthday", "thinking-of-you", "congrats", "just-because", "valentines-day"],
    colorFamily: ["red", "mixed", "green", "pink"],
    active: true,
    seo: {
      title: { en: "Velvet Dahlia — Red Dahlia & Anemone Arrangement | Diva Flowers", es: "Dalia de Terciopelo — Dalias Rojas y Anémonas | Diva Flowers" },
      description: {
        en: "Red dahlias with purple anemones, red roses, lisianthus, and calla lilies in a leaf-lined cube. Same-day delivery on Long Island.",
        es: "Dalias rojas con anémonas moradas, rosas rojas, lisianthus y calas en un cubo forrado de hoja. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-royal-dahlia",
    slug: "royal-dahlia",
    addedAt: "2026-10-22",
    title: { en: "Royal Dahlia", es: "Dalia Imperial" },
    category: "arrangements",
    blurb: {
      en: "Red dahlias with purple hydrangea, red roses, and lilac lisianthus in a leaf-lined cube.",
      es: "Dalias rojas con hortensia morada, rosas rojas y lisianthus lila en un cubo forrado de hoja.",
    },
    description: {
      en: "A regal arrangement in red and purple — deep red dahlias with purple hydrangea, red roses, lilac and white lisianthus, and a sweep of bear grass in a leaf-lined glass cube. Full and elegant for an anniversary, a romantic gesture, a birthday, or a congratulations.",
      es: "Un arreglo imperial en rojo y morado — dalias rojas intensas con hortensia morada, rosas rojas, lisianthus lila y blanco y un arco de bear grass en un cubo de vidrio forrado de hoja. Lleno y elegante para un aniversario, un gesto romántico, un cumpleaños o unas felicitaciones.",
    },
    images: [
      { src: "/products/royal-dahlia.jpg", alt: { en: "Royal Dahlia", es: "Dalia Imperial" }, aspect: "4/5" },
      { src: "/products/royal-dahlia-2.jpg", alt: { en: "Royal Dahlia, view 2", es: "Dalia Imperial, vista 2" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 15999 },
    ],
    tags: ["same-day"],
    occasions: ["anniversary", "romance", "birthday", "congrats", "thinking-of-you"],
    colorFamily: ["red", "mixed", "green", "pastel", "white"],
    active: true,
    seo: {
      title: { en: "Royal Dahlia — Red Dahlia & Purple Hydrangea Cube | Diva Flowers", es: "Dalia Imperial — Dalias Rojas e Hortensia Morada | Diva Flowers" },
      description: {
        en: "Red dahlias with purple hydrangea, red roses, and lilac lisianthus in a leaf-lined cube. Same-day delivery on Long Island.",
        es: "Dalias rojas con hortensia morada, rosas rojas y lisianthus lila en un cubo forrado de hoja. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-golden-autumn",
    slug: "golden-autumn",
    addedAt: "2026-10-22",
    title: { en: "Golden Autumn", es: "Otoño Dorado" },
    category: "arrangements",
    blurb: {
      en: "A fall arrangement with a pumpkin, a sunflower, purple mums, and rudbeckia.",
      es: "Un arreglo de otoño con calabaza, girasol, crisantemos morados y rudbeckia.",
    },
    description: {
      en: "A warm fall arrangement with a small orange pumpkin and a big sunflower among purple chrysanthemums, rudbeckia, golden solidago, and autumn greens. A cozy touch of the season for a host, a friend, or your own table.",
      es: "Un arreglo de otoño cálido con una calabacita naranja y un girasol grande entre crisantemos morados, rudbeckias, solidago dorado y follaje otoñal. Un toque acogedor de la temporada para quien te recibe, una amiga o tu propia mesa.",
    },
    images: [
      { src: "/products/golden-autumn.jpg", alt: { en: "Golden Autumn", es: "Otoño Dorado" }, aspect: "4/5" },
      { src: "/products/golden-autumn-2.jpg", alt: { en: "Golden Autumn, view 2", es: "Otoño Dorado, vista 2" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 6999 },
    ],
    tags: ["same-day", "seasonal"],
    occasions: [],
    colorFamily: ["mixed", "green", "pastel", "pink"],
    active: true,
    seasonMonths: [9, 10, 11],
    seo: {
      title: { en: "Golden Autumn — Fall Sunflower & Pumpkin Arrangement | Diva Flowers", es: "Otoño Dorado — Arreglo de Otoño con Girasol y Calabaza | Diva Flowers" },
      description: {
        en: "A fall arrangement with a pumpkin, a sunflower, purple mums, and rudbeckia. Same-day delivery on Long Island.",
        es: "Un arreglo de otoño con calabaza, girasol, crisantemos morados y rudbeckia. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-monstera-elegance",
    slug: "monstera-elegance",
    addedAt: "2026-10-22",
    title: { en: "Monstera Elegance", es: "Monstera Elegante" },
    category: "arrangements",
    blurb: {
      en: "A tall arrangement with monstera leaves, red roses, white dahlias, and white snapdragon.",
      es: "Un arreglo alto con hojas de monstera, rosas rojas, dalias blancas y boca de dragón blanca.",
    },
    description: {
      en: "A tall, elegant arrangement framed by sculptural monstera leaves — red roses with white dahlias, white snapdragon, seeded eucalyptus, and loops of bear grass. Striking and romantic for an anniversary, a congratulations, a birthday, or Valentine's Day.",
      es: "Un arreglo alto y elegante enmarcado por hojas esculturales de monstera — rosas rojas con dalias blancas, boca de dragón blanca, eucalipto y aros de bear grass. Impactante y romántico para un aniversario, unas felicitaciones, un cumpleaños o San Valentín.",
    },
    images: [
      { src: "/products/monstera-elegance.jpg", alt: { en: "Monstera Elegance", es: "Monstera Elegante" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 29999 },
    ],
    tags: ["same-day"],
    occasions: ["anniversary", "congrats", "romance", "birthday", "mothers-day", "thinking-of-you", "valentines-day"],
    colorFamily: ["red", "white", "green", "mixed"],
    active: true,
    seo: {
      title: { en: "Monstera Elegance — Red Rose & White Dahlia Arrangement | Diva Flowers", es: "Monstera Elegante — Rosas Rojas y Dalias Blancas | Diva Flowers" },
      description: {
        en: "A tall arrangement with monstera leaves, red roses, white dahlias, and white snapdragon. Same-day delivery on Long Island.",
        es: "Un arreglo alto con hojas de monstera, rosas rojas, dalias blancas y boca de dragón blanca. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-grand-tropical-basket",
    slug: "grand-tropical-basket",
    addedAt: "2026-10-22",
    title: { en: "Grand Tropical Basket", es: "Gran Canasta Tropical" },
    category: "arrangements",
    blurb: {
      en: "A grand basket of sunflowers, blue hydrangea, delphinium, orange gladiolus, and red roses.",
      es: "Una gran canasta de girasoles, hortensia azul, delphinium, gladiolos naranja y rosas rojas.",
    },
    description: {
      en: "A grand, bold basket — sunflowers with blue hydrangea and delphinium, orange gladiolus and calla lilies, red roses, and big tropical leaves. Strong colors and a generous size make it a favorite for a man's birthday, a big congratulations, or a celebration at the office.",
      es: "Una gran canasta atrevida — girasoles con hortensia y delphinium azules, gladiolos y calas naranja, rosas rojas y grandes hojas tropicales. Sus colores fuertes y su tamaño generoso la hacen ideal para el cumpleaños de un hombre, unas grandes felicitaciones o una celebración en la oficina.",
    },
    images: [
      { src: "/products/grand-tropical-basket.jpg", alt: { en: "Grand Tropical Basket", es: "Gran Canasta Tropical" }, aspect: "4/5" },
      { src: "/products/grand-tropical-basket-2.jpg", alt: { en: "Grand Tropical Basket, view 2", es: "Gran Canasta Tropical, vista 2" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 29999 },
    ],
    tags: ["same-day"],
    occasions: ["congrats", "birthday", "new-baby", "thinking-of-you", "just-because"],
    colorFamily: ["mixed", "green", "red"],
    active: true,
    seo: {
      title: { en: "Grand Tropical Basket — Sunflower & Hydrangea Basket | Diva Flowers", es: "Gran Canasta Tropical — Canasta de Girasoles e Hortensia | Diva Flowers" },
      description: {
        en: "A grand basket of sunflowers, blue hydrangea, delphinium, orange gladiolus, and red roses. Same-day delivery on Long Island.",
        es: "Una gran canasta de girasoles, hortensia azul, delphinium, gladiolos naranja y rosas rojas. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-midnight-roses",
    slug: "midnight-roses",
    addedAt: "2026-10-22",
    title: { en: "Midnight Roses", es: "Rosas de Medianoche" },
    category: "bouquets",
    blurb: {
      en: "A bouquet of 51 red roses with monstera leaves, wrapped in black paper with a red ribbon.",
      es: "Un ramo de 51 rosas rojas con hojas de monstera, envuelto en papel negro con cinta roja.",
    },
    description: {
      en: "Fifty-one red roses gathered into a full, round bouquet, framed by two glossy monstera leaves and wrapped in black paper with a red satin ribbon. Dramatic and unforgettable for an anniversary, a romantic surprise, a birthday, or Valentine's Day.",
      es: "Cincuenta y una rosas rojas reunidas en un ramo lleno y redondo, enmarcado por dos hojas brillantes de monstera y envuelto en papel negro con cinta de satín roja. Dramático e inolvidable para un aniversario, una sorpresa romántica, un cumpleaños o San Valentín.",
    },
    images: [
      { src: "/products/midnight-roses.jpg", alt: { en: "Midnight Roses", es: "Rosas de Medianoche" }, aspect: "4/5" },
      { src: "/products/midnight-roses-2.jpg", alt: { en: "Midnight Roses, view 2", es: "Rosas de Medianoche, vista 2" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "51 roses", es: "51 rosas" }, priceCents: 31999 },
    ],
    tags: ["same-day"],
    occasions: ["romance", "anniversary", "birthday", "mothers-day", "thinking-of-you", "congrats"],
    colorFamily: ["red", "green"],
    active: true,
    seo: {
      title: { en: "Midnight Roses — 51 Red Rose Bouquet | Diva Flowers", es: "Rosas de Medianoche — Ramo de 51 Rosas Rojas | Diva Flowers" },
      description: {
        en: "A bouquet of 51 red roses with monstera leaves, wrapped in black paper with a red ribbon. Same-day delivery on Long Island.",
        es: "Un ramo de 51 rosas rojas con hojas de monstera, envuelto en papel negro con cinta roja. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-autumn-embers",
    slug: "autumn-embers",
    addedAt: "2026-10-27",
    title: { en: "Autumn Embers", es: "Brasas de Otoño" },
    category: "arrangements",
    blurb: {
      en: "A fall arrangement of sunflowers, magenta dahlias, and red and orange roses in a glass cylinder.",
      es: "Un arreglo de otoño con girasoles, dalias magenta y rosas rojas y naranja en un cilindro de vidrio.",
    },
    description: {
      en: "Sunflowers, magenta dahlias, and red and orange roses gathered with bronze and burgundy chrysanthemums, golden setaria, and solidago, set in a tall glass cylinder. All the warmth of the season in one piece: perfect for a Thanksgiving table, a fall birthday, or a thank-you that feels like autumn. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Girasoles, dalias magenta y rosas rojas y naranja reunidos con crisantemos bronce y burdeos, setaria dorada y solidago, en un cilindro alto de vidrio. Todo el calor de la temporada en una sola pieza: perfecto para la mesa de Acción de Gracias, un cumpleaños en otoño o un agradecimiento con sabor a otoño. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/autumn-embers.jpg", alt: { en: "Fall arrangement of sunflowers, magenta dahlias, and red and orange roses in a glass cylinder", es: "Arreglo de otoño con girasoles, dalias magenta y rosas rojas y naranja en cilindro de vidrio" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 9999 },
    ],
    tags: ["seasonal"],
    occasions: [],
    colorFamily: ["mixed",  "green",  "red",  "pink"],
    active: true,
    seasonMonths: [9, 10, 11],
    seo: {
      title: { en: "Autumn Embers — Fall Sunflower & Dahlia Arrangement | Diva Flowers", es: "Brasas de Otoño — Arreglo de Otoño con Girasoles y Dalias | Diva Flowers" },
      description: {
        en: "A fall arrangement of sunflowers, magenta dahlias, and red and orange roses in a glass cylinder. Delivered across Long Island.",
        es: "Un arreglo de otoño con girasoles, dalias magenta y rosas rojas y naranja en un cilindro de vidrio. Entrega en todo Long Island.",
      },
    },
  },
  {
    id: "p-oct-pastel-orchid-garden",
    slug: "pastel-orchid-garden",
    addedAt: "2026-10-27",
    title: { en: "Pastel Orchid Garden", es: "Jardín Pastel de Orquídeas" },
    category: "arrangements",
    blurb: {
      en: "White hydrangea, pink and peach garden roses, and cymbidium orchids in a soft pastel arrangement.",
      es: "Hortensia blanca, rosas de jardín rosadas y melocotón y orquídeas cymbidium en un arreglo pastel.",
    },
    description: {
      en: "A soft, romantic garden of white hydrangea, pink and peach garden roses, pink and white cymbidium orchids, and lavender lisianthus with touches of lime-green hydrangea, set in a leaf-lined green cylinder. Gentle colors that suit a birthday, a congratulations, a get-well wish, or a simple I'm thinking of you. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Un jardín suave y romántico de hortensia blanca, rosas de jardín rosadas y melocotón, orquídeas cymbidium rosas y blancas y lisianthus lavanda, con toques de hortensia verde lima, en un cilindro verde forrado de hoja. Colores delicados para un cumpleaños, una felicitación, un deseo de pronta recuperación o un simple pienso en ti. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/pastel-orchid-garden.jpg", alt: { en: "Pastel arrangement of white hydrangea, pink garden roses, and pink and white cymbidium orchids in a green cylinder", es: "Arreglo pastel de hortensia blanca, rosas de jardín rosadas y orquídeas cymbidium rosas y blancas en cilindro verde" }, aspect: "4/5" },
      { src: "/products/pastel-orchid-garden-2.jpg", alt: { en: "Pastel arrangement of white hydrangea, pink garden roses, and pink and white cymbidium orchids in a green cylinder, second view", es: "Arreglo pastel de hortensia blanca, rosas de jardín rosadas y orquídeas cymbidium rosas y blancas en cilindro verde, segunda vista" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 16999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "congrats",  "get-well",  "thinking-of-you"],
    colorFamily: ["pastel",  "pink",  "green",  "mixed",  "white"],
    active: true,
    seo: {
      title: { en: "Pastel Orchid Garden — Hydrangea, Rose & Cymbidium Arrangement | Diva Flowers", es: "Jardín Pastel de Orquídeas — Hortensia, Rosas y Cymbidium | Diva Flowers" },
      description: {
        en: "White hydrangea, pink and peach garden roses, and cymbidium orchids in a soft pastel arrangement. Same-day delivery on Long Island.",
        es: "Hortensia blanca, rosas de jardín rosadas y melocotón y orquídeas cymbidium en un arreglo pastel. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-orchid-festival-basket",
    slug: "orchid-festival-basket",
    addedAt: "2026-10-27",
    title: { en: "Orchid Festival Basket", es: "Cesta Festival de Orquídeas" },
    category: "arrangements",
    blurb: {
      en: "A grand wicker basket of cymbidium orchids, gladiolus, dahlias, calla lilies, and bells of Ireland.",
      es: "Una gran cesta de mimbre con orquídeas cymbidium, gladiolos, dalias, calas y bells of Ireland.",
    },
    description: {
      en: "Our biggest exotic basket: pink and yellow cymbidium orchids rise over bells of Ireland, white delphinium, orange gladiolus, burgundy dahlias, lilac hydrangea, orange calla lilies, lavender roses, lilies, and stock, framed in monstera and willow in a generous wicker basket. A showstopper for a milestone birthday, an anniversary, Mother's Day, or a tribute for the service. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Nuestra cesta exótica más grande: orquídeas cymbidium rosas y amarillas sobre bells of Ireland, delphinium blanco, gladiolos naranja, dalias burdeos, hortensia lila, calas naranja, rosas lavanda, lirios y alhelí, enmarcados con monstera y sauce en una cesta de mimbre generosa. Una pieza impactante para un cumpleaños especial, un aniversario, el Día de la Madre o un homenaje para el servicio. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/orchid-festival-basket.jpg", alt: { en: "Large wicker basket of pink and yellow cymbidium orchids, gladiolus, dahlias, calla lilies, and bells of Ireland", es: "Gran cesta de mimbre con orquídeas cymbidium rosas y amarillas, gladiolos, dalias, calas y bells of Ireland" }, aspect: "4/5" },
      { src: "/products/orchid-festival-basket-2.jpg", alt: { en: "Large wicker basket of pink and yellow cymbidium orchids, gladiolus, dahlias, calla lilies, and bells of Ireland, second view", es: "Gran cesta de mimbre con orquídeas cymbidium rosas y amarillas, gladiolos, dalias, calas y bells of Ireland, segunda vista" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 34999 },
    ],
    tags: ["same-day"],
    occasions: ["mothers-day",  "sympathy",  "birthday",  "valentines-day",  "get-well",  "anniversary"],
    colorFamily: ["mixed",  "green",  "pink"],
    active: true,
    seo: {
      title: { en: "Orchid Festival Basket — Grand Cymbidium & Gladiolus Basket | Diva Flowers", es: "Cesta Festival de Orquídeas — Cymbidium y Gladiolos | Diva Flowers" },
      description: {
        en: "A grand wicker basket of cymbidium orchids, gladiolus, dahlias, calla lilies, and bells of Ireland. Same-day delivery on Long Island.",
        es: "Una gran cesta de mimbre con orquídeas cymbidium, gladiolos, dalias, calas y bells of Ireland. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-royal-orchid-spire",
    slug: "royal-orchid-spire",
    addedAt: "2026-10-27",
    title: { en: "Royal Orchid Spire", es: "Aguja Real de Orquídeas" },
    category: "arrangements",
    blurb: {
      en: "A tall exotic arrangement of pink cymbidium orchids, purple delphinium, and bells of Ireland.",
      es: "Un arreglo exótico alto de orquídeas cymbidium rosas, delphinium morado y bells of Ireland.",
    },
    description: {
      en: "A tall, regal spire of pink cymbidium orchids rising over purple delphinium, bells of Ireland, cream ornamental kale, white dendrobium orchids, and hydrangea, with arching bear grass, willow, monstera, and palm. Made to stand out in a lobby or a living room: a striking gift for a congratulations, a thank-you, or a birthday. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Una aguja alta y majestuosa de orquídeas cymbidium rosas sobre delphinium morado, bells of Ireland, col ornamental crema, orquídeas dendrobium blancas e hortensia, con bear grass en arco, sauce, monstera y palma. Hecha para destacar en un vestíbulo o una sala: un regalo llamativo para una felicitación, un agradecimiento o un cumpleaños. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/royal-orchid-spire.jpg", alt: { en: "Tall exotic arrangement of pink cymbidium orchids, purple delphinium, and bells of Ireland", es: "Arreglo exótico alto de orquídeas cymbidium rosas, delphinium morado y bells of Ireland" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 17499 },
    ],
    tags: ["same-day"],
    occasions: ["congrats",  "thank-you",  "thinking-of-you",  "birthday",  "get-well"],
    colorFamily: ["pink",  "mixed",  "green"],
    active: true,
    seo: {
      title: { en: "Royal Orchid Spire — Tall Pink Cymbidium & Delphinium | Diva Flowers", es: "Aguja Real de Orquídeas — Cymbidium Rosa y Delphinium Alto | Diva Flowers" },
      description: {
        en: "A tall exotic arrangement of pink cymbidium orchids, purple delphinium, and bells of Ireland. Same-day delivery on Long Island.",
        es: "Un arreglo exótico alto de orquídeas cymbidium rosas, delphinium morado y bells of Ireland. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-love-in-bloom",
    slug: "love-in-bloom",
    addedAt: "2026-10-27",
    title: { en: "Love in Bloom", es: "Amor en Flor" },
    category: "arrangements",
    blurb: {
      en: "A grand heart of more than 100 roses: pink roses framed in white baby's breath over a mass of red roses.",
      es: "Un gran corazón de más de 100 rosas: rosas rosadas con borde de gypsophila blanca sobre rosas rojas.",
    },
    description: {
      en: "More than 100 roses built into one unforgettable piece: a heart of pink roses outlined in a soft border of white baby's breath, rising from a full bed of red roses and finished with a red satin bow and trailing ribbons, in a silver cube. Decorative butterflies can be added on request. Because it is made to order, please order at least 24 hours ahead. Made for an anniversary, Valentine's Day, a big birthday, or Mother's Day. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Más de 100 rosas en una pieza inolvidable: un corazón de rosas rosadas con borde suave de gypsophila blanca, sobre una base llena de rosas rojas y terminado con moño y cintas de raso rojo, en un cubo plateado. Podemos añadir mariposas decorativas si lo pides. Como se hace por encargo, ordénalo con al menos 24 horas de anticipación. Hecho para un aniversario, San Valentín, un gran cumpleaños o el Día de la Madre. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/love-in-bloom.jpg", alt: { en: "Heart of pink roses with a white baby's breath border over a mass of red roses, with a red satin bow in a silver cube", es: "Corazón de rosas rosadas con borde de gypsophila blanca sobre rosas rojas, con moño de raso rojo en cubo plateado" }, aspect: "4/5" },
      { src: "/products/love-in-bloom-2.jpg", alt: { en: "Heart of pink roses with a white baby's breath border over a mass of red roses, with a red satin bow in a silver cube, second view", es: "Corazón de rosas rosadas con borde de gypsophila blanca sobre rosas rojas, con moño de raso rojo en cubo plateado, segunda vista" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "100+ roses", es: "Más de 100 rosas" }, priceCents: 59999 },
    ],
    tags: [],
    occasions: ["romance",  "anniversary",  "valentines-day",  "birthday",  "mothers-day",  "congrats"],
    colorFamily: ["red",  "pink",  "mixed",  "green"],
    active: true,
    seo: {
      title: { en: "Love in Bloom — 100+ Rose Heart Arrangement | Diva Flowers", es: "Amor en Flor — Corazón de Más de 100 Rosas | Diva Flowers" },
      description: {
        en: "A grand heart of more than 100 roses: pink roses framed in white baby's breath over a mass of red roses. Delivered across Long Island.",
        es: "Un gran corazón de más de 100 rosas: rosas rosadas con borde de gypsophila blanca sobre rosas rojas. Entrega en todo Long Island.",
      },
    },
  },
  {
    id: "p-oct-heart-of-devotion",
    slug: "heart-of-devotion",
    addedAt: "2026-10-27",
    title: { en: "Heart of Devotion", es: "Corazón de Devoción" },
    category: "sympathy",
    blurb: {
      en: "A standing funeral heart of 100 red roses with a cascade of white roses on an easel.",
      es: "Un corazón fúnebre en atril con 100 rosas rojas y una cascada de rosas blancas.",
    },
    description: {
      en: "A standing heart of 100 red roses, sprinkled with white waxflower and baby's breath, with a cascade of white roses and white spray roses trailing Italian ruscus from its point, over a base of aspidistra and fern on a natural wood easel. A deep, generous tribute of love for a funeral, wake, or memorial mass. Because it is made to order, please order at least 24 hours ahead; tell us the words for a ribbon in your card message. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Un corazón en atril de 100 rosas rojas, salpicado de waxflower y gypsophila blancas, con una cascada de rosas blancas y mini rosas blancas con ruscus italiano desde su punta, sobre una base de aspidistra y helecho en un atril de madera natural. Un homenaje de amor profundo y generoso para un funeral, velorio o misa memorial. Como se hace por encargo, ordénalo con al menos 24 horas de anticipación; escríbenos las palabras de la cinta en el mensaje de la tarjeta. Hecho a mano en nuestra tienda y entregado en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/heart-of-devotion.jpg", alt: { en: "Standing funeral heart of 100 red roses with a cascade of white roses on a wooden easel", es: "Corazón fúnebre de 100 rosas rojas con cascada de rosas blancas sobre atril de madera" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "100 roses", es: "100 rosas" }, priceCents: 69999 },
    ],
    tags: [],
    occasions: ["sympathy"],
    colorFamily: ["red",  "white",  "green"],
    active: true,
    seo: {
      title: { en: "Heart of Devotion — 100 Red Rose Funeral Heart | Diva Flowers", es: "Corazón de Devoción — Corazón Fúnebre de 100 Rosas Rojas | Diva Flowers" },
      description: {
        en: "A standing funeral heart of 100 red roses with a cascade of white roses on an easel. Delivered to funeral homes across Long Island.",
        es: "Un corazón fúnebre en atril con 100 rosas rojas y una cascada de rosas blancas. Entrega en funerarias de Long Island.",
      },
    },
  },
  {
    id: "p-oct-love-and-remembrance-heart",
    slug: "love-and-remembrance-heart",
    addedAt: "2026-10-27",
    title: { en: "Love and Remembrance Heart", es: "Corazón Amor y Memoria" },
    category: "sympathy",
    blurb: {
      en: "An open funeral heart split in two: red roses on one side, white orchids and roses on the other.",
      es: "Un corazón fúnebre abierto en dos mitades: rosas rojas de un lado y orquídeas y rosas blancas del otro.",
    },
    description: {
      en: "An open standing heart in two halves: on one side, red roses with burgundy spray roses and red hypericum for love; on the other, white phalaenopsis orchids, white roses, and white hydrangea among eucalyptus and monstera for peace, joined by a large white satin bow. Set on an easel for a funeral, wake, or memorial service. Because it is made to order, please order at least 24 hours ahead. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Un corazón abierto en atril con dos mitades: de un lado rosas rojas con mini rosas vino e hypericum rojo, por el amor; del otro, orquídeas phalaenopsis blancas, rosas blancas e hortensia blanca entre eucalipto y monstera, por la paz, unidas por un gran moño de raso blanco. Montado en atril para un funeral, velorio o servicio memorial. Como se hace por encargo, ordénalo con al menos 24 horas de anticipación. Hecho a mano en nuestra tienda y entregado en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/love-and-remembrance-heart.jpg", alt: { en: "Open funeral heart with a half of red roses and a half of white orchids and roses, with a white bow on an easel", es: "Corazón fúnebre abierto con una mitad de rosas rojas y otra de orquídeas y rosas blancas, con moño blanco en atril" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standing", label: { en: "Standing heart", es: "Corazón en atril" }, priceCents: 49999 },
    ],
    tags: [],
    occasions: ["sympathy"],
    colorFamily: ["red",  "white"],
    active: true,
    seo: {
      title: { en: "Love and Remembrance Heart — Rose & Orchid Funeral Heart | Diva Flowers", es: "Corazón Amor y Memoria — Corazón Fúnebre de Rosas y Orquídeas | Diva Flowers" },
      description: {
        en: "An open funeral heart split in two: red roses on one side, white orchids and roses on the other. Delivered to funeral homes across Long Island.",
        es: "Un corazón fúnebre abierto en dos mitades: rosas rojas de un lado y orquídeas y rosas blancas del otro. Entrega en funerarias de Long Island.",
      },
    },
  },
  {
    id: "p-oct-faithful-cross-wreath",
    slug: "faithful-cross-wreath",
    addedAt: "2026-10-27",
    title: { en: "Faithful Cross Wreath", es: "Corona Cruz de la Fe" },
    category: "sympathy",
    blurb: {
      en: "A standing wreath of red roses with a white carnation cross and a spray of white orchids.",
      es: "Una corona en atril de rosas rojas con una cruz de claveles blancos y un ramillete de orquídeas blancas.",
    },
    description: {
      en: "A round standing wreath of tightly packed red roses edged in white baby's breath, crossed by a tall cross of white carnations that rises above the ring, crowned with a spray of white phalaenopsis orchids and red roses, and finished with a plain white satin sash. A tribute of faith and love for a funeral, wake, or memorial mass. Because it is made to order, please order at least 24 hours ahead; tell us the words for the sash in your card message. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Una corona redonda en atril de rosas rojas muy juntas con borde de gypsophila blanca, atravesada por una cruz alta de claveles blancos que sobresale del aro, coronada con un ramillete de orquídeas phalaenopsis blancas y rosas rojas, y terminada con una banda lisa de raso blanco. Un homenaje de fe y amor para un funeral, velorio o misa memorial. Como se hace por encargo, ordénalo con al menos 24 horas de anticipación; escríbenos las palabras de la banda en el mensaje de la tarjeta. Hecho a mano en nuestra tienda y entregado en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/faithful-cross-wreath.jpg", alt: { en: "Standing funeral wreath of red roses with a white carnation cross and white orchids on an easel", es: "Corona fúnebre en atril de rosas rojas con cruz de claveles blancos y orquídeas blancas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standing", label: { en: "Standing wreath", es: "Corona en atril" }, priceCents: 69999 },
    ],
    tags: [],
    occasions: ["sympathy"],
    colorFamily: ["red",  "white",  "green",  "pastel",  "mixed"],
    active: true,
    seo: {
      title: { en: "Faithful Cross Wreath — Red Rose Funeral Wreath with Cross | Diva Flowers", es: "Corona Cruz de la Fe — Corona Fúnebre de Rosas con Cruz | Diva Flowers" },
      description: {
        en: "A standing wreath of red roses with a white carnation cross and a spray of white orchids. Delivered to funeral homes across Long Island.",
        es: "Una corona en atril de rosas rojas con una cruz de claveles blancos y un ramillete de orquídeas blancas. Entrega en funerarias de Long Island.",
      },
    },
  },
  {
    id: "p-oct-cymbidium-cascade",
    slug: "cymbidium-cascade",
    addedAt: "2026-10-27",
    title: { en: "Cymbidium Cascade", es: "Cascada de Cymbidium" },
    category: "arrangements",
    blurb: {
      en: "Tall green cymbidium orchids over a dome of orange roses and blue vanda in a glass cube.",
      es: "Orquídeas cymbidium verdes altas sobre una cúpula de rosas naranja y vanda azul en un cubo de vidrio.",
    },
    description: {
      en: "Tall green cymbidium orchids cascade over a dome of orange roses, blue-violet vanda orchids, and green hydrangea, with branches for height, in a leaf-lined glass cube. Fresh and modern, a beautiful choice for a birthday, an anniversary, a congratulations, or a get-well wish. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Orquídeas cymbidium verdes altas caen sobre una cúpula de rosas naranja, orquídeas vanda azul violeta e hortensia verde, con ramas para dar altura, en un cubo de vidrio forrado de hoja. Fresco y moderno, una gran opción para un cumpleaños, un aniversario, una felicitación o un deseo de pronta recuperación. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/cymbidium-cascade.jpg", alt: { en: "Green cymbidium orchids over orange roses and blue vanda orchids in a glass cube", es: "Orquídeas cymbidium verdes sobre rosas naranja y vanda azul en cubo de vidrio" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 22499 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "anniversary",  "congrats",  "get-well"],
    colorFamily: ["mixed",  "green",  "pastel"],
    active: true,
    seo: {
      title: { en: "Cymbidium Cascade — Green Orchid & Orange Rose Arrangement | Diva Flowers", es: "Cascada de Cymbidium — Arreglo de Orquídeas Verdes y Rosas | Diva Flowers" },
      description: {
        en: "Tall green cymbidium orchids over a dome of orange roses and blue vanda in a glass cube. Same-day delivery on Long Island.",
        es: "Orquídeas cymbidium verdes altas sobre una cúpula de rosas naranja y vanda azul en un cubo de vidrio. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-carnival-sky",
    slug: "carnival-sky",
    addedAt: "2026-10-27",
    title: { en: "Carnival Sky", es: "Cielo de Carnaval" },
    category: "arrangements",
    blurb: {
      en: "Yellow cymbidium orchids, blue roses, red heliconia, and ginger in a glass cube.",
      es: "Orquídeas cymbidium amarillas, rosas azules, heliconia roja y ginger en un cubo de vidrio.",
    },
    description: {
      en: "A festival of color: yellow cymbidium orchids with vivid blue roses, red heliconia, red ginger, a pink oriental lily, lilac vanda orchids, and green hydrangea, in a glass cube. Bold and joyful for a birthday, an anniversary, a congratulations, or a thank-you. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Un festival de color: orquídeas cymbidium amarillas con rosas azul intenso, heliconia roja, ginger rojo, un lirio oriental rosado, orquídeas vanda lila e hortensia verde, en un cubo de vidrio. Atrevido y alegre para un cumpleaños, un aniversario, una felicitación o un agradecimiento. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/carnival-sky.jpg", alt: { en: "Exotic arrangement of yellow cymbidium orchids, blue roses, red heliconia, and ginger in a glass cube", es: "Arreglo exótico de orquídeas cymbidium amarillas, rosas azules, heliconia roja y ginger en cubo de vidrio" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 14999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "anniversary",  "congrats",  "thank-you"],
    colorFamily: ["mixed",  "green",  "pink"],
    active: true,
    seo: {
      title: { en: "Carnival Sky — Cymbidium, Blue Rose & Heliconia | Diva Flowers", es: "Cielo de Carnaval — Cymbidium, Rosas Azules y Heliconia | Diva Flowers" },
      description: {
        en: "Yellow cymbidium orchids, blue roses, red heliconia, and ginger in a glass cube. Same-day delivery on Long Island.",
        es: "Orquídeas cymbidium amarillas, rosas azules, heliconia roja y ginger en un cubo de vidrio. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-green-cathedral",
    slug: "green-cathedral",
    addedAt: "2026-10-27",
    title: { en: "Green Cathedral", es: "Catedral Verde" },
    category: "arrangements",
    blurb: {
      en: "Green and yellow cymbidium orchids with white calla lilies and bells of Ireland.",
      es: "Orquídeas cymbidium verdes y amarillas con calas blancas y bells of Ireland.",
    },
    description: {
      en: "A tall, architectural piece of green and yellow cymbidium orchids with white calla lilies and bells of Ireland, accented by purple stock, red hypericum, white hydrangea, and a touch of pink cymbidium, all wrapped in lush leaves. Elegant for a birthday, an anniversary, a congratulations, or a thank-you. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Una pieza alta y arquitectónica de orquídeas cymbidium verdes y amarillas con calas blancas y bells of Ireland, con acentos de alhelí morado, hypericum rojo, hortensia blanca y un toque de cymbidium rosado, todo envuelto en hojas abundantes. Elegante para un cumpleaños, un aniversario, una felicitación o un agradecimiento. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/green-cathedral.jpg", alt: { en: "Tall arrangement of green cymbidium orchids, white calla lilies, and bells of Ireland", es: "Arreglo alto de orquídeas cymbidium verdes, calas blancas y bells of Ireland" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 22999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "anniversary",  "congrats",  "thank-you",  "just-because"],
    colorFamily: ["green",  "mixed",  "pastel"],
    active: true,
    seo: {
      title: { en: "Green Cathedral — Cymbidium & Calla Lily Arrangement | Diva Flowers", es: "Catedral Verde — Arreglo de Cymbidium y Calas | Diva Flowers" },
      description: {
        en: "Green and yellow cymbidium orchids with white calla lilies and bells of Ireland. Same-day delivery on Long Island.",
        es: "Orquídeas cymbidium verdes y amarillas con calas blancas y bells of Ireland. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-cobalt-reverie",
    slug: "cobalt-reverie",
    addedAt: "2026-10-27",
    title: { en: "Cobalt Reverie", es: "Ensueño Cobalto" },
    category: "arrangements",
    blurb: {
      en: "Red amaryllis, white calla lilies, fuchsia roses, and white cymbidium in a cobalt-blue bowl.",
      es: "Amaryllis rojo, calas blancas, rosas fucsia y cymbidium blanco en un cuenco azul cobalto.",
    },
    description: {
      en: "Red amaryllis and white calla lilies over fuchsia roses, purple stock, a pink lily, and white cymbidium orchids with eucalyptus, in a glossy cobalt-blue ceramic bowl that stays as a keepsake. Rich and dramatic for a birthday, an anniversary, or a thank-you. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Amaryllis rojo y calas blancas sobre rosas fucsia, alhelí morado, un lirio rosado y orquídeas cymbidium blancas con eucalipto, en un cuenco de cerámica azul cobalto brillante que se queda de recuerdo. Rico y dramático para un cumpleaños, un aniversario o un agradecimiento. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/cobalt-reverie.jpg", alt: { en: "Red amaryllis, white calla lilies, and fuchsia roses in a cobalt-blue ceramic bowl", es: "Amaryllis rojo, calas blancas y rosas fucsia en cuenco de cerámica azul cobalto" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 34999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "anniversary",  "thank-you",  "just-because"],
    colorFamily: ["mixed",  "green",  "pastel",  "pink"],
    active: true,
    seo: {
      title: { en: "Cobalt Reverie — Amaryllis & Calla Lily in Blue Bowl | Diva Flowers", es: "Ensueño Cobalto — Amaryllis y Calas en Cuenco Azul | Diva Flowers" },
      description: {
        en: "Red amaryllis, white calla lilies, fuchsia roses, and white cymbidium in a cobalt-blue bowl. Same-day delivery on Long Island.",
        es: "Amaryllis rojo, calas blancas, rosas fucsia y cymbidium blanco en un cuenco azul cobalto. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-safari-basket",
    slug: "safari-basket",
    addedAt: "2026-10-27",
    title: { en: "Safari Basket", es: "Cesta Safari" },
    category: "arrangements",
    blurb: {
      en: "A wicker basket of yellow cymbidium orchids, orange roses, fuchsia peonies, and bamboo.",
      es: "Una cesta de mimbre con orquídeas cymbidium amarillas, rosas naranja, peonías fucsia y bambú.",
    },
    description: {
      en: "A wild, sunny basket: yellow cymbidium orchids over a dome of orange-red roses with fuchsia peonies, purple dendrobium and yellow mokara orchids, white lilies, monstera, and bamboo canes, in a natural wicker basket. A generous gift for a birthday, an anniversary, a congratulations, or a thank-you. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Una cesta salvaje y soleada: orquídeas cymbidium amarillas sobre una cúpula de rosas naranja rojizo con peonías fucsia, orquídeas dendrobium moradas y mokara amarillas, lirios blancos, monstera y cañas de bambú, en una cesta de mimbre natural. Un regalo generoso para un cumpleaños, un aniversario, una felicitación o un agradecimiento. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/safari-basket.jpg", alt: { en: "Wicker basket of yellow cymbidium orchids, orange roses, fuchsia peonies, and bamboo", es: "Cesta de mimbre con orquídeas cymbidium amarillas, rosas naranja, peonías fucsia y bambú" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 34999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "anniversary",  "congrats",  "thank-you"],
    colorFamily: ["mixed",  "green",  "pastel",  "red",  "pink"],
    active: true,
    seo: {
      title: { en: "Safari Basket — Cymbidium, Rose & Peony Basket | Diva Flowers", es: "Cesta Safari — Cesta de Cymbidium, Rosas y Peonías | Diva Flowers" },
      description: {
        en: "A wicker basket of yellow cymbidium orchids, orange roses, fuchsia peonies, and bamboo. Same-day delivery on Long Island.",
        es: "Una cesta de mimbre con orquídeas cymbidium amarillas, rosas naranja, peonías fucsia y bambú. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-green-obelisk",
    slug: "green-obelisk",
    addedAt: "2026-10-27",
    title: { en: "Green Obelisk", es: "Obelisco Verde" },
    category: "sympathy",
    blurb: {
      en: "A tall white and green sympathy piece of green cymbidium orchids and white roses.",
      es: "Una pieza de condolencias alta en blanco y verde con orquídeas cymbidium verdes y rosas blancas.",
    },
    description: {
      en: "A serene, tall tribute of green cymbidium orchids rising over white roses and white dendrobium orchids among glossy leaves, on a silver base. Quiet and dignified for a funeral, a wake, or flowers sent to the family's home. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Un homenaje sereno y alto de orquídeas cymbidium verdes sobre rosas blancas y orquídeas dendrobium blancas entre hojas brillantes, en una base plateada. Discreto y digno para un funeral, un velorio o flores enviadas a la casa de la familia. Hecho a mano en nuestra tienda y entregado en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/green-obelisk.jpg", alt: { en: "Tall sympathy arrangement of green cymbidium orchids and white roses on a silver base", es: "Arreglo de condolencias alto de orquídeas cymbidium verdes y rosas blancas en base plateada" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 19999 },
    ],
    tags: ["same-day"],
    occasions: ["sympathy"],
    colorFamily: ["green",  "white"],
    active: true,
    seo: {
      title: { en: "Green Obelisk — Cymbidium & White Rose Sympathy | Diva Flowers", es: "Obelisco Verde — Condolencias de Cymbidium y Rosas Blancas | Diva Flowers" },
      description: {
        en: "A tall white and green sympathy piece of green cymbidium orchids and white roses. Delivered to funeral homes across Long Island.",
        es: "Una pieza de condolencias alta en blanco y verde con orquídeas cymbidium verdes y rosas blancas. Entrega en funerarias de Long Island.",
      },
    },
  },
  {
    id: "p-oct-jewelbox-bouquet",
    slug: "jewelbox-bouquet",
    addedAt: "2026-10-27",
    title: { en: "Jewelbox", es: "Joyero" },
    category: "arrangements",
    blurb: {
      en: "A compact, jewel-toned arrangement of fuchsia peonies, red roses, and green cymbidium orchids.",
      es: "Un arreglo compacto en tonos joya con peonías fucsia, rosas rojas y orquídeas cymbidium verdes.",
    },
    description: {
      en: "A round, compact arrangement packed like a jewel box: fuchsia peonies, red roses, green cymbidium orchids, white and pink lisianthus, white hydrangea, and red hypericum. Lovely from every angle and easy to place on a table, for a birthday, an anniversary, a romantic surprise, or just because. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Un arreglo redondo y compacto lleno como un joyero: peonías fucsia, rosas rojas, orquídeas cymbidium verdes, lisianthus blanco y rosa, hortensia blanca e hypericum rojo. Bonito desde todos los ángulos y fácil de poner en una mesa, para un cumpleaños, un aniversario, una sorpresa romántica o porque sí. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/jewelbox-bouquet.jpg", alt: { en: "Compact arrangement of fuchsia peonies, red roses, and green cymbidium orchids seen from above", es: "Arreglo compacto de peonías fucsia, rosas rojas y orquídeas cymbidium verdes visto desde arriba" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 14999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "anniversary",  "congrats",  "thank-you",  "just-because",  "romance"],
    colorFamily: ["red",  "pink",  "white",  "green",  "mixed"],
    active: true,
    seo: {
      title: { en: "Jewelbox — Peony, Rose & Cymbidium Arrangement | Diva Flowers", es: "Joyero — Arreglo de Peonías, Rosas y Cymbidium | Diva Flowers" },
      description: {
        en: "A compact, jewel-toned arrangement of fuchsia peonies, red roses, and green cymbidium orchids. Same-day delivery on Long Island.",
        es: "Un arreglo compacto en tonos joya con peonías fucsia, rosas rojas y orquídeas cymbidium verdes. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-tropic-ember",
    slug: "tropic-ember",
    addedAt: "2026-10-27",
    title: { en: "Tropic Ember", es: "Brasa Tropical" },
    category: "arrangements",
    blurb: {
      en: "Tall green cymbidium orchids over a dome of orange-red roses and white dendrobium.",
      es: "Orquídeas cymbidium verdes altas sobre una cúpula de rosas naranja rojizo y dendrobium blanco.",
    },
    description: {
      en: "Tall green cymbidium orchids over a dome of orange-red roses, white dendrobium orchids, and white hydrangea, with arching bear grass and ruscus, in a low dark bowl. Warm and modern for a birthday, an anniversary, a congratulations, or a thank-you. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Orquídeas cymbidium verdes altas sobre una cúpula de rosas naranja rojizo, orquídeas dendrobium blancas e hortensia blanca, con bear grass en arco y ruscus, en un cuenco bajo oscuro. Cálido y moderno para un cumpleaños, un aniversario, una felicitación o un agradecimiento. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/tropic-ember.jpg", alt: { en: "Green cymbidium orchids over orange-red roses and white dendrobium in a low dark bowl", es: "Orquídeas cymbidium verdes sobre rosas naranja rojizo y dendrobium blanco en cuenco bajo oscuro" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 24999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "anniversary",  "congrats",  "thank-you",  "just-because"],
    colorFamily: ["mixed",  "green",  "red",  "pastel"],
    active: true,
    seo: {
      title: { en: "Tropic Ember — Cymbidium & Orange Rose Arrangement | Diva Flowers", es: "Brasa Tropical — Arreglo de Cymbidium y Rosas Naranja | Diva Flowers" },
      description: {
        en: "Tall green cymbidium orchids over a dome of orange-red roses and white dendrobium. Same-day delivery on Long Island.",
        es: "Orquídeas cymbidium verdes altas sobre una cúpula de rosas naranja rojizo y dendrobium blanco. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-golden-wild",
    slug: "golden-wild",
    addedAt: "2026-10-27",
    title: { en: "Golden Wild", es: "Dorado Salvaje" },
    category: "arrangements",
    blurb: {
      en: "Sunflowers, red and orange roses, lilies, and purple dendrobium orchids on a golden base.",
      es: "Girasoles, rosas rojas y naranja, lirios y orquídeas dendrobium moradas en una base dorada.",
    },
    description: {
      en: "Sunflowers with red and orange roses, lilies, purple dendrobium orchids, and white hydrangea among golden leaves, on a leaf-wrapped golden base. Bright and generous for a birthday, an anniversary, a congratulations, or a thank-you. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Girasoles con rosas rojas y naranja, lirios, orquídeas dendrobium moradas e hortensia blanca entre hojas doradas, sobre una base dorada envuelta en hoja. Luminoso y generoso para un cumpleaños, un aniversario, una felicitación o un agradecimiento. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/golden-wild.jpg", alt: { en: "Arrangement of sunflowers, red and orange roses, lilies, and purple dendrobium orchids on a golden base", es: "Arreglo de girasoles, rosas rojas y naranja, lirios y orquídeas dendrobium moradas en base dorada" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 19999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "anniversary",  "congrats",  "thank-you",  "just-because"],
    colorFamily: ["mixed",  "green",  "pink"],
    active: true,
    seo: {
      title: { en: "Golden Wild — Sunflower, Rose & Dendrobium Arrangement | Diva Flowers", es: "Dorado Salvaje — Arreglo de Girasoles, Rosas y Dendrobium | Diva Flowers" },
      description: {
        en: "Sunflowers, red and orange roses, lilies, and purple dendrobium orchids on a golden base. Same-day delivery on Long Island.",
        es: "Girasoles, rosas rojas y naranja, lirios y orquídeas dendrobium moradas en una base dorada. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-onyx-garden",
    slug: "onyx-garden",
    addedAt: "2026-10-27",
    title: { en: "Onyx Garden", es: "Jardín Ónix" },
    category: "arrangements",
    blurb: {
      en: "Green cymbidium orchids, white calla lilies, red roses, and bamboo in a glossy black bowl.",
      es: "Orquídeas cymbidium verdes, calas blancas, rosas rojas y bambú en un cuenco negro brillante.",
    },
    description: {
      en: "Green cymbidium orchids with white calla lilies, red roses, purple and white dendrobium orchids, white hydrangea, eucalyptus, and bamboo canes, set low in a glossy black bowl. Sophisticated and striking for an anniversary, a romantic gesture, Valentine's Day, Mother's Day, or a birthday. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Orquídeas cymbidium verdes con calas blancas, rosas rojas, orquídeas dendrobium moradas y blancas, hortensia blanca, eucalipto y cañas de bambú, en un cuenco bajo negro brillante. Sofisticado e impactante para un aniversario, un gesto romántico, San Valentín, el Día de la Madre o un cumpleaños. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/onyx-garden.jpg", alt: { en: "Green cymbidium orchids, white calla lilies, and red roses with bamboo in a glossy black bowl", es: "Orquídeas cymbidium verdes, calas blancas y rosas rojas con bambú en cuenco negro brillante" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 49999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "anniversary",  "congrats",  "thank-you",  "just-because",  "mothers-day",  "romance",  "valentines-day"],
    colorFamily: ["mixed",  "green",  "red"],
    active: true,
    seo: {
      title: { en: "Onyx Garden — Cymbidium, Calla & Red Rose Arrangement | Diva Flowers", es: "Jardín Ónix — Arreglo de Cymbidium, Calas y Rosas Rojas | Diva Flowers" },
      description: {
        en: "Green cymbidium orchids, white calla lilies, red roses, and bamboo in a glossy black bowl. Same-day delivery on Long Island.",
        es: "Orquídeas cymbidium verdes, calas blancas, rosas rojas y bambú en un cuenco negro brillante. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-amaryllis-rise",
    slug: "amaryllis-rise",
    addedAt: "2026-10-27",
    title: { en: "Amaryllis Rise", es: "Amaryllis Ascendente" },
    category: "arrangements",
    blurb: {
      en: "Tall white amaryllis over red and yellow cymbidium orchids, red roses, and calla lilies.",
      es: "Amaryllis blanco alto sobre orquídeas cymbidium rojas y amarillas, rosas rojas y calas.",
    },
    description: {
      en: "Tall white amaryllis rise over red and yellow cymbidium orchids, purple and white dendrobium orchids, white hydrangea, red roses, and calla lilies, in a low dark bowl. A grand, elegant gift for a birthday, an anniversary, Mother's Day, or a congratulations. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Amaryllis blanco alto sobre orquídeas cymbidium rojas y amarillas, orquídeas dendrobium moradas y blancas, hortensia blanca, rosas rojas y calas, en un cuenco bajo oscuro. Un regalo grande y elegante para un cumpleaños, un aniversario, el Día de la Madre o una felicitación. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/amaryllis-rise.jpg", alt: { en: "Tall white amaryllis with red and yellow cymbidium orchids and red roses in a low dark bowl", es: "Amaryllis blanco alto con orquídeas cymbidium rojas y amarillas y rosas rojas en cuenco bajo oscuro" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 49999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "anniversary",  "congrats",  "thank-you",  "just-because",  "mothers-day"],
    colorFamily: ["mixed"],
    active: true,
    seo: {
      title: { en: "Amaryllis Rise — White Amaryllis & Cymbidium | Diva Flowers", es: "Amaryllis Ascendente — Amaryllis Blanco y Cymbidium | Diva Flowers" },
      description: {
        en: "Tall white amaryllis over red and yellow cymbidium orchids, red roses, and calla lilies. Same-day delivery on Long Island.",
        es: "Amaryllis blanco alto sobre orquídeas cymbidium rojas y amarillas, rosas rojas y calas. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-orchid-fan",
    slug: "orchid-fan",
    addedAt: "2026-10-27",
    title: { en: "Orchid Fan", es: "Abanico de Orquídeas" },
    category: "arrangements",
    blurb: {
      en: "A fan of pink and white cymbidium orchids with pink gerberas and roses.",
      es: "Un abanico de orquídeas cymbidium rosas y blancas con gerberas y rosas rosadas.",
    },
    description: {
      en: "Pink and white cymbidium orchids open like a fan over pink gerberas, white and pink roses, white dendrobium orchids, and white hydrangea, on a low leaf-covered base. Soft and feminine for Mother's Day, an anniversary, a birthday, or a romantic surprise. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Orquídeas cymbidium rosas y blancas se abren como un abanico sobre gerberas rosadas, rosas blancas y rosadas, orquídeas dendrobium blancas e hortensia blanca, en una base baja cubierta de hojas. Suave y femenino para el Día de la Madre, un aniversario, un cumpleaños o una sorpresa romántica. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/orchid-fan.jpg", alt: { en: "Fan of pink and white cymbidium orchids with pink gerberas and roses", es: "Abanico de orquídeas cymbidium rosas y blancas con gerberas y rosas rosadas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 49999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "anniversary",  "congrats",  "thank-you",  "just-because",  "romance",  "mothers-day",  "valentines-day",  "thinking-of-you"],
    colorFamily: ["pink",  "pastel"],
    active: true,
    seo: {
      title: { en: "Orchid Fan — Pink & White Cymbidium with Gerberas | Diva Flowers", es: "Abanico de Orquídeas — Cymbidium Rosa y Blanco con Gerberas | Diva Flowers" },
      description: {
        en: "A fan of pink and white cymbidium orchids with pink gerberas and roses. Same-day delivery on Long Island.",
        es: "Un abanico de orquídeas cymbidium rosas y blancas con gerberas y rosas rosadas. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-ginger-jewel",
    slug: "ginger-jewel",
    addedAt: "2026-10-27",
    title: { en: "Ginger Jewel", es: "Jengibre Joya" },
    category: "arrangements",
    blurb: {
      en: "A wicker basket of red ginger, pink cymbidium orchids, roses, and lavender hydrangea.",
      es: "Una cesta de mimbre con ginger rojo, orquídeas cymbidium rosas, rosas e hortensia lavanda.",
    },
    description: {
      en: "Red ginger and pink cymbidium orchids over pink and red roses, lavender hydrangea, red hypericum, purple statice, and a lily, in a natural wicker basket. Tropical and romantic for a birthday, an anniversary, Valentine's Day, or Mother's Day. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Ginger rojo y orquídeas cymbidium rosas sobre rosas rosadas y rojas, hortensia lavanda, hypericum rojo, statice morado y un lirio, en una cesta de mimbre natural. Tropical y romántica para un cumpleaños, un aniversario, San Valentín o el Día de la Madre. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/ginger-jewel.jpg", alt: { en: "Wicker basket of red ginger, pink cymbidium orchids, pink and red roses, and lavender hydrangea", es: "Cesta de mimbre con ginger rojo, orquídeas cymbidium rosas, rosas rosadas y rojas e hortensia lavanda" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 29999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "anniversary",  "congrats",  "thank-you",  "just-because",  "romance",  "mothers-day",  "valentines-day"],
    colorFamily: ["pink",  "mixed",  "red",  "pastel",  "green"],
    active: true,
    seo: {
      title: { en: "Ginger Jewel — Ginger, Cymbidium & Rose Basket | Diva Flowers", es: "Jengibre Joya — Cesta de Ginger, Cymbidium y Rosas | Diva Flowers" },
      description: {
        en: "A wicker basket of red ginger, pink cymbidium orchids, roses, and lavender hydrangea. Same-day delivery on Long Island.",
        es: "Una cesta de mimbre con ginger rojo, orquídeas cymbidium rosas, rosas e hortensia lavanda. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-copper-orchid",
    slug: "copper-orchid",
    addedAt: "2026-10-27",
    title: { en: "Copper Orchid", es: "Orquídea Cobre" },
    category: "arrangements",
    blurb: {
      en: "Tall copper-peach cymbidium orchids with orange roses and a red gerbera.",
      es: "Orquídeas cymbidium altas color cobre melocotón con rosas naranja y una gerbera roja.",
    },
    description: {
      en: "Tall copper-peach cymbidium orchids over orange roses, a red gerbera, yellow cymbidium, white dendrobium orchids, green hydrangea, and monstera. Warm, unusual color for a birthday, a congratulations, a thank-you, or a get-well wish. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Orquídeas cymbidium altas color cobre melocotón sobre rosas naranja, una gerbera roja, cymbidium amarillo, orquídeas dendrobium blancas, hortensia verde y monstera. Un color cálido y poco común para un cumpleaños, una felicitación, un agradecimiento o un deseo de pronta recuperación. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/copper-orchid.jpg", alt: { en: "Tall copper cymbidium orchids with orange roses and a red gerbera", es: "Orquídeas cymbidium altas color cobre con rosas naranja y una gerbera roja" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 24999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "congrats",  "thank-you",  "just-because",  "get-well",  "anniversary"],
    colorFamily: ["mixed",  "pastel",  "green"],
    active: true,
    seo: {
      title: { en: "Copper Orchid — Copper Cymbidium & Orange Rose | Diva Flowers", es: "Orquídea Cobre — Cymbidium Cobre y Rosas Naranja | Diva Flowers" },
      description: {
        en: "Tall copper-peach cymbidium orchids with orange roses and a red gerbera. Same-day delivery on Long Island.",
        es: "Orquídeas cymbidium altas color cobre melocotón con rosas naranja y una gerbera roja. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-heliconia-bowl",
    slug: "heliconia-bowl",
    addedAt: "2026-10-27",
    title: { en: "Heliconia Bowl", es: "Cuenco Heliconia" },
    category: "arrangements",
    blurb: {
      en: "White phalaenopsis orchids, red and yellow heliconia, and bird of paradise in a tropical bowl.",
      es: "Orquídeas phalaenopsis blancas, heliconia roja y amarilla y ave del paraíso en un cuenco tropical.",
    },
    description: {
      en: "A tall white phalaenopsis orchid over red and yellow heliconia, bird of paradise, orange cymbidium and orange roses, purple hydrangea, and pink cymbidium. A true tropical statement for a birthday, an anniversary, Mother's Day, or a congratulations. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Una orquídea phalaenopsis blanca alta sobre heliconia roja y amarilla, ave del paraíso, cymbidium y rosas naranja, hortensia morada y cymbidium rosa. Una verdadera pieza tropical para un cumpleaños, un aniversario, el Día de la Madre o una felicitación. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/heliconia-bowl.jpg", alt: { en: "Tropical arrangement of white phalaenopsis orchids, red and yellow heliconia, and bird of paradise", es: "Arreglo tropical de orquídeas phalaenopsis blancas, heliconia roja y amarilla y ave del paraíso" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 49999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "anniversary",  "congrats",  "thank-you",  "just-because",  "mothers-day",  "valentines-day",  "romance",  "get-well",  "thinking-of-you"],
    colorFamily: ["mixed",  "white",  "green",  "pink"],
    active: true,
    seo: {
      title: { en: "Heliconia Bowl — Phalaenopsis & Bird of Paradise | Diva Flowers", es: "Cuenco Heliconia — Phalaenopsis y Ave del Paraíso | Diva Flowers" },
      description: {
        en: "White phalaenopsis orchids, red and yellow heliconia, and bird of paradise in a tropical bowl. Same-day delivery on Long Island.",
        es: "Orquídeas phalaenopsis blancas, heliconia roja y amarilla y ave del paraíso en un cuenco tropical. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-snow-amaryllis",
    slug: "snow-amaryllis",
    addedAt: "2026-10-27",
    title: { en: "Snow Amaryllis", es: "Amaryllis Nieve" },
    category: "arrangements",
    blurb: {
      en: "White amaryllis and white orchids with red roses in an oval white bowl.",
      es: "Amaryllis blanco y orquídeas blancas con rosas rojas en un cuenco blanco ovalado.",
    },
    description: {
      en: "White amaryllis in bud with white cymbidium and white dendrobium orchids, red roses, and hydrangea, in an oval white bowl. Pure and elegant, it suits an anniversary, a birthday, Mother's Day, a winter celebration, or a gentle tribute of sympathy. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Amaryllis blanco en botón con orquídeas cymbidium y dendrobium blancas, rosas rojas e hortensia, en un cuenco blanco ovalado. Puro y elegante, sirve para un aniversario, un cumpleaños, el Día de la Madre, una celebración de invierno o un homenaje sereno de condolencias. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/snow-amaryllis.jpg", alt: { en: "White amaryllis and white orchids with red roses in an oval white bowl", es: "Amaryllis blanco y orquídeas blancas con rosas rojas en cuenco blanco ovalado" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 64999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "anniversary",  "congrats",  "thank-you",  "just-because",  "romance",  "mothers-day",  "sympathy",  "valentines-day",  "get-well"],
    colorFamily: ["white",  "red",  "mixed",  "green"],
    active: true,
    seo: {
      title: { en: "Snow Amaryllis — White Amaryllis & Orchid Arrangement | Diva Flowers", es: "Amaryllis Nieve — Arreglo de Amaryllis y Orquídeas Blancas | Diva Flowers" },
      description: {
        en: "White amaryllis and white orchids with red roses in an oval white bowl. Same-day delivery on Long Island.",
        es: "Amaryllis blanco y orquídeas blancas con rosas rojas en un cuenco blanco ovalado. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-winter-green",
    slug: "winter-green",
    addedAt: "2026-10-27",
    title: { en: "Winter Green", es: "Verde Invierno" },
    category: "arrangements",
    blurb: {
      en: "A low white and green arrangement of cymbidium orchids, calla lilies, and lilies.",
      es: "Un arreglo bajo en blanco y verde con orquídeas cymbidium, calas y lirios.",
    },
    description: {
      en: "A low white and green arrangement of green cymbidium orchids, white calla lilies, white dendrobium orchids, white lilies, and green hydrangea, in a white rectangular container. Fresh and calm all year, lovely as a Christmas table piece, and fitting for a birthday, a thank-you, a get-well wish, or sympathy. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Un arreglo bajo en blanco y verde de orquídeas cymbidium verdes, calas blancas, orquídeas dendrobium blancas, lirios blancos e hortensia verde, en un recipiente blanco rectangular. Fresco y sereno todo el año, precioso como centro de mesa navideño y adecuado para un cumpleaños, un agradecimiento, una pronta recuperación o condolencias. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/winter-green.jpg", alt: { en: "Low white and green arrangement of cymbidium orchids, calla lilies, and lilies in a white container", es: "Arreglo bajo blanco y verde de orquídeas cymbidium, calas y lirios en recipiente blanco" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 24999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "anniversary",  "congrats",  "thank-you",  "just-because",  "sympathy",  "get-well"],
    colorFamily: ["white",  "green",  "mixed"],
    active: true,
    seo: {
      title: { en: "Winter Green — White Cymbidium & Calla Lily Centerpiece | Diva Flowers", es: "Verde Invierno — Centro de Cymbidium y Calas Blancas | Diva Flowers" },
      description: {
        en: "A low white and green arrangement of cymbidium orchids, calla lilies, and lilies. Same-day delivery on Long Island.",
        es: "Un arreglo bajo en blanco y verde con orquídeas cymbidium, calas y lirios. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-orchid-duet",
    slug: "orchid-duet",
    addedAt: "2026-10-27",
    title: { en: "Orchid Duet", es: "Dúo de Orquídeas" },
    category: "arrangements",
    blurb: {
      en: "White and magenta cymbidium orchids with purple vanda and a blush peony.",
      es: "Orquídeas cymbidium blancas y magenta con vanda morada y una peonía rosa pálido.",
    },
    description: {
      en: "A duet of white and magenta cymbidium orchids with purple vanda orchids, a blush peony, green cymbidium, dendrobium orchids, and monstera. Graceful for an anniversary, Mother's Day, a birthday, a romantic gesture, or a tribute of sympathy. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Un dúo de orquídeas cymbidium blancas y magenta con orquídeas vanda moradas, una peonía rosa pálido, cymbidium verde, orquídeas dendrobium y monstera. Elegante para un aniversario, el Día de la Madre, un cumpleaños, un gesto romántico o un homenaje de condolencias. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/orchid-duet.jpg", alt: { en: "Arrangement of white and magenta cymbidium orchids with purple vanda and a blush peony", es: "Arreglo de orquídeas cymbidium blancas y magenta con vanda morada y una peonía rosa pálido" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 44999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "anniversary",  "congrats",  "thank-you",  "just-because",  "romance",  "mothers-day",  "sympathy"],
    colorFamily: ["pink",  "white",  "mixed"],
    active: true,
    seo: {
      title: { en: "Orchid Duet — White & Magenta Cymbidium with Peony | Diva Flowers", es: "Dúo de Orquídeas — Cymbidium Blanco y Magenta con Peonía | Diva Flowers" },
      description: {
        en: "White and magenta cymbidium orchids with purple vanda and a blush peony. Same-day delivery on Long Island.",
        es: "Orquídeas cymbidium blancas y magenta con vanda morada y una peonía rosa pálido. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-sunlit-cymbidium",
    slug: "sunlit-cymbidium",
    addedAt: "2026-10-27",
    title: { en: "Sunlit Cymbidium", es: "Cymbidium al Sol" },
    category: "arrangements",
    blurb: {
      en: "Two stems of yellow cymbidium orchids with red and orange roses and heliconia.",
      es: "Dos varas de orquídeas cymbidium amarillas con rosas rojas y naranja y heliconia.",
    },
    description: {
      en: "Two stems of yellow cymbidium orchids over red and orange roses, a white lily, heliconia, white dendrobium orchids, and white hydrangea, in a low light-gray bowl. Sunny and cheerful for a birthday, a get-well wish, an anniversary, or a thank-you. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Dos varas de orquídeas cymbidium amarillas sobre rosas rojas y naranja, un lirio blanco, heliconia, orquídeas dendrobium blancas e hortensia blanca, en un cuenco bajo gris claro. Soleado y alegre para un cumpleaños, una pronta recuperación, un aniversario o un agradecimiento. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/sunlit-cymbidium.jpg", alt: { en: "Yellow cymbidium orchids with red and orange roses and heliconia in a light-gray bowl", es: "Orquídeas cymbidium amarillas con rosas rojas y naranja y heliconia en cuenco gris claro" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 39999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "anniversary",  "congrats",  "thank-you",  "just-because",  "romance",  "get-well",  "valentines-day",  "thinking-of-you",  "mothers-day"],
    colorFamily: ["mixed",  "green",  "red",  "white"],
    active: true,
    seo: {
      title: { en: "Sunlit Cymbidium — Yellow Orchid & Rose Arrangement | Diva Flowers", es: "Cymbidium al Sol — Arreglo de Orquídeas Amarillas y Rosas | Diva Flowers" },
      description: {
        en: "Two stems of yellow cymbidium orchids with red and orange roses and heliconia. Same-day delivery on Long Island.",
        es: "Dos varas de orquídeas cymbidium amarillas con rosas rojas y naranja y heliconia. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-calla-sculpture",
    slug: "calla-sculpture",
    addedAt: "2026-10-27",
    title: { en: "Calla Sculpture", es: "Escultura de Calas" },
    category: "arrangements",
    blurb: {
      en: "White and purple calla lilies with white cymbidium orchids on a bamboo structure.",
      es: "Calas blancas y moradas con orquídeas cymbidium blancas sobre una estructura de bambú.",
    },
    description: {
      en: "A sculptural piece of white and purple calla lilies and white cymbidium orchids on a crossed bamboo and moss structure, with green-yellow cymbidium, white and green hydrangea, fuchsia roses, blue hyacinth, white dendrobium orchids, and monstera, in a low gray-green bowl. A work of art for an anniversary, a birthday, Mother's Day, or a congratulations. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Una pieza escultural de calas blancas y moradas y orquídeas cymbidium blancas sobre una estructura cruzada de bambú y musgo, con cymbidium verde amarillo, hortensia blanca y verde, rosas fucsia, jacinto azul, orquídeas dendrobium blancas y monstera, en un cuenco bajo gris verdoso. Una obra de arte para un aniversario, un cumpleaños, el Día de la Madre o una felicitación. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/calla-sculpture.jpg", alt: { en: "Sculptural arrangement of white and purple calla lilies and white cymbidium orchids on bamboo", es: "Arreglo escultural de calas blancas y moradas y orquídeas cymbidium blancas sobre bambú" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 64999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "anniversary",  "congrats",  "thank-you",  "just-because",  "romance",  "valentines-day",  "mothers-day",  "thinking-of-you",  "get-well"],
    colorFamily: ["mixed",  "green",  "red",  "white",  "pink"],
    active: true,
    seo: {
      title: { en: "Calla Sculpture — Calla Lily & Cymbidium on Bamboo | Diva Flowers", es: "Escultura de Calas — Cymbidium y Calas Moradas sobre Bambú | Diva Flowers" },
      description: {
        en: "White and purple calla lilies with white cymbidium orchids on a bamboo structure. Same-day delivery on Long Island.",
        es: "Calas blancas y moradas con orquídeas cymbidium blancas sobre una estructura de bambú. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-lavender-cascade",
    slug: "lavender-cascade",
    addedAt: "2026-10-27",
    title: { en: "Lavender Cascade", es: "Cascada Lavanda" },
    category: "arrangements",
    blurb: {
      en: "Tall lavender-pink cymbidium orchids with pink and fuchsia roses in a white vase.",
      es: "Orquídeas cymbidium altas lavanda rosado con rosas rosadas y fucsia en un jarrón blanco.",
    },
    description: {
      en: "Two tall stems of lavender-pink cymbidium orchids over pink and fuchsia roses, lilac stock, green viburnum, white hydrangea, purple mokara orchids, and statice, in a white vase. Romantic and soft for Mother's Day, an anniversary, a birthday, or Valentine's Day. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Dos varas altas de orquídeas cymbidium lavanda rosado sobre rosas rosadas y fucsia, alhelí lila, viburnum verde, hortensia blanca, orquídeas mokara moradas y statice, en un jarrón blanco. Romántico y suave para el Día de la Madre, un aniversario, un cumpleaños o San Valentín. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/lavender-cascade.jpg", alt: { en: "Tall lavender cymbidium orchids with pink and fuchsia roses in a white vase", es: "Orquídeas cymbidium altas lavanda con rosas rosadas y fucsia en jarrón blanco" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 59999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "anniversary",  "congrats",  "thank-you",  "just-because",  "romance",  "get-well",  "valentines-day",  "mothers-day",  "thinking-of-you"],
    colorFamily: ["pastel",  "pink",  "mixed",  "green",  "red"],
    active: true,
    seo: {
      title: { en: "Lavender Cascade — Lavender Cymbidium & Rose Vase | Diva Flowers", es: "Cascada Lavanda — Jarrón de Cymbidium Lavanda y Rosas | Diva Flowers" },
      description: {
        en: "Tall lavender-pink cymbidium orchids with pink and fuchsia roses in a white vase. Same-day delivery on Long Island.",
        es: "Orquídeas cymbidium altas lavanda rosado con rosas rosadas y fucsia en un jarrón blanco. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-orchid-torch",
    slug: "orchid-torch",
    addedAt: "2026-10-27",
    title: { en: "Orchid Torch", es: "Antorcha de Orquídea" },
    category: "arrangements",
    blurb: {
      en: "A tall magenta cymbidium orchid with red anthurium and red roses in a plastic dish.",
      es: "Una orquídea cymbidium magenta alta con anthurium rojo y rosas rojas en un plato plástico.",
    },
    description: {
      en: "A tall magenta cymbidium orchid rises like a torch over red anthurium, red roses, white hydrangea, yellow mokara orchids, and white lilies, framed in aspidistra and monstera and arranged in a plastic dish. Vivid and passionate for an anniversary, Valentine's Day, a birthday, or a congratulations. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Una orquídea cymbidium magenta alta se alza como una antorcha sobre anthurium rojo, rosas rojas, hortensia blanca, orquídeas mokara amarillas y lirios blancos, enmarcada con aspidistra y monstera y arreglada en un plato plástico. Vivo y apasionado para un aniversario, San Valentín, un cumpleaños o una felicitación. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/orchid-torch.jpg", alt: { en: "Tall magenta cymbidium orchid with red anthurium and red roses", es: "Orquídea cymbidium magenta alta con anthurium rojo y rosas rojas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 19999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "congrats",  "thank-you",  "just-because",  "thinking-of-you",  "anniversary",  "romance",  "valentines-day",  "get-well",  "mothers-day"],
    colorFamily: ["red",  "mixed",  "pink",  "green"],
    active: true,
    seo: {
      title: { en: "Orchid Torch — Magenta Cymbidium & Red Anthurium | Diva Flowers", es: "Antorcha de Orquídea — Cymbidium Magenta y Anthurium Rojo | Diva Flowers" },
      description: {
        en: "A tall magenta cymbidium orchid with red anthurium and red roses in a plastic dish. Same-day delivery on Long Island.",
        es: "Una orquídea cymbidium magenta alta con anthurium rojo y rosas rojas en un plato plástico. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-mokara-vase",
    slug: "mokara-vase",
    addedAt: "2026-10-27",
    title: { en: "Mokara Vase", es: "Jarrón Mokara" },
    category: "arrangements",
    blurb: {
      en: "Purple dendrobium, yellow mokara orchids, and red roses in a tall glass vase.",
      es: "Dendrobium morado, orquídeas mokara amarillas y rosas rojas en un jarrón alto de vidrio.",
    },
    description: {
      en: "Purple dendrobium and yellow mokara orchids with red roses, a pink lily, white hydrangea, willow branches, and monstera, in a tall glass vase. Colorful and easy to love for a birthday, a congratulations, a thank-you, or a get-well wish. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Orquídeas dendrobium moradas y mokara amarillas con rosas rojas, un lirio rosado, hortensia blanca, ramas de sauce y monstera, en un jarrón alto de vidrio. Colorido y fácil de querer para un cumpleaños, una felicitación, un agradecimiento o una pronta recuperación. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/mokara-vase.jpg", alt: { en: "Purple dendrobium and yellow mokara orchids with red roses in a tall glass vase", es: "Orquídeas dendrobium moradas y mokara amarillas con rosas rojas en jarrón alto de vidrio" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 19999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "congrats",  "thank-you",  "just-because",  "thinking-of-you",  "get-well"],
    colorFamily: ["mixed",  "red",  "green",  "pastel"],
    active: true,
    seo: {
      title: { en: "Mokara Vase — Dendrobium, Mokara & Rose in Glass | Diva Flowers", es: "Jarrón Mokara — Dendrobium, Mokara y Rosas en Vidrio | Diva Flowers" },
      description: {
        en: "Purple dendrobium, yellow mokara orchids, and red roses in a tall glass vase. Same-day delivery on Long Island.",
        es: "Dendrobium morado, orquídeas mokara amarillas y rosas rojas en un jarrón alto de vidrio. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-scarlet-amaryllis",
    slug: "scarlet-amaryllis",
    addedAt: "2026-10-27",
    title: { en: "Scarlet Amaryllis", es: "Amaryllis Escarlata" },
    category: "arrangements",
    blurb: {
      en: "Red and white amaryllis with green cymbidium orchids, a sunflower, and red roses in a glass cube.",
      es: "Amaryllis rojo y blanco con orquídeas cymbidium verdes, un girasol y rosas rojas en un cubo de vidrio.",
    },
    description: {
      en: "Red and white amaryllis with green cymbidium orchids, a sunflower, red roses, purple hyacinth, orange mokara orchids, and white hydrangea, with aspidistra, monstera, and willow, in a leaf-lined glass cube. Bold and festive for a birthday, an anniversary, Valentine's Day, or a congratulations. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Amaryllis rojo y blanco con orquídeas cymbidium verdes, un girasol, rosas rojas, jacinto morado, orquídeas mokara naranja e hortensia blanca, con aspidistra, monstera y sauce, en un cubo de vidrio forrado de hoja. Atrevido y festivo para un cumpleaños, un aniversario, San Valentín o una felicitación. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/scarlet-amaryllis.jpg", alt: { en: "Red and white amaryllis with green cymbidium orchids, a sunflower, and red roses in a glass cube", es: "Amaryllis rojo y blanco con orquídeas cymbidium verdes, un girasol y rosas rojas en cubo de vidrio" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 19999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "anniversary",  "congrats",  "thank-you",  "just-because",  "romance",  "mothers-day",  "get-well",  "thinking-of-you",  "valentines-day"],
    colorFamily: ["red",  "mixed",  "green"],
    active: true,
    seo: {
      title: { en: "Scarlet Amaryllis — Red Amaryllis, Cymbidium & Sunflower | Diva Flowers", es: "Amaryllis Escarlata — Amaryllis, Cymbidium y Girasol | Diva Flowers" },
      description: {
        en: "Red and white amaryllis with green cymbidium orchids, a sunflower, and red roses in a glass cube. Same-day delivery on Long Island.",
        es: "Amaryllis rojo y blanco con orquídeas cymbidium verdes, un girasol y rosas rojas en un cubo de vidrio. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-emerald-ember",
    slug: "emerald-ember",
    addedAt: "2026-10-27",
    title: { en: "Emerald Ember", es: "Brasa Esmeralda" },
    category: "arrangements",
    blurb: {
      en: "Green and white cymbidium orchids with a pink peony and orange roses, a Thanksgiving centerpiece.",
      es: "Orquídeas cymbidium verdes y blancas con una peonía rosa y rosas naranja, un centro de mesa de Acción de Gracias.",
    },
    description: {
      en: "Tall green and white cymbidium orchids over a pink peony, orange roses, red anthurium, orange mokara orchids, white and green hydrangea, and purple dendrobium, with monstera and willow, in a lilac-gray ceramic bowl. A beautiful centerpiece for the Thanksgiving table, and a gift for a birthday, an anniversary, or a thank-you. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Orquídeas cymbidium verdes y blancas altas sobre una peonía rosa, rosas naranja, anthurium rojo, orquídeas mokara naranja, hortensia blanca y verde y dendrobium morado, con monstera y sauce, en un cuenco de cerámica gris lila. Un hermoso centro de mesa para Acción de Gracias, y un regalo para un cumpleaños, un aniversario o un agradecimiento. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/emerald-ember.jpg", alt: { en: "Centerpiece of green and white cymbidium orchids, a pink peony, and orange roses in a ceramic bowl", es: "Centro de mesa de orquídeas cymbidium verdes y blancas, una peonía rosa y rosas naranja en cuenco de cerámica" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 39999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "anniversary",  "congrats",  "thank-you",  "just-because",  "romance",  "mothers-day",  "valentines-day",  "get-well",  "thinking-of-you"],
    colorFamily: ["mixed",  "green",  "white"],
    active: true,
    seo: {
      title: { en: "Emerald Ember — Cymbidium & Peony Thanksgiving Centerpiece | Diva Flowers", es: "Brasa Esmeralda — Centro de Cymbidium y Peonía | Diva Flowers" },
      description: {
        en: "Green and white cymbidium orchids with a pink peony and orange roses, a Thanksgiving centerpiece. Same-day delivery on Long Island.",
        es: "Orquídeas cymbidium verdes y blancas con una peonía rosa y rosas naranja, un centro de mesa de Acción de Gracias. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-orchid-wing",
    slug: "orchid-wing",
    addedAt: "2026-10-27",
    title: { en: "Orchid Wing", es: "Ala de Orquídea" },
    category: "arrangements",
    blurb: {
      en: "An arching pink cymbidium orchid with a pink lily, a peony, and red roses in a plastic dish.",
      es: "Una orquídea cymbidium rosa en arco con un lirio rosado, una peonía y rosas rojas en un plato plástico.",
    },
    description: {
      en: "A tall pink cymbidium orchid arches like a wing over a pink lily, a pink peony, red roses, purple dendrobium, white hydrangea, and mokara orchids, with aspidistra, monstera, and branches, arranged in a plastic dish. Graceful for Mother's Day, an anniversary, a birthday, or Valentine's Day. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Una orquídea cymbidium rosa alta se curva como un ala sobre un lirio rosado, una peonía rosa, rosas rojas, dendrobium morado, hortensia blanca y orquídeas mokara, con aspidistra, monstera y ramas, arreglada en un plato plástico. Elegante para el Día de la Madre, un aniversario, un cumpleaños o San Valentín. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/orchid-wing.jpg", alt: { en: "Arching pink cymbidium orchid with a pink lily, a peony, and red roses", es: "Orquídea cymbidium rosa en arco con un lirio rosado, una peonía y rosas rojas" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 19999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "anniversary",  "congrats",  "thank-you",  "just-because",  "romance",  "mothers-day",  "valentines-day",  "get-well"],
    colorFamily: ["pink",  "mixed",  "white",  "green"],
    active: true,
    seo: {
      title: { en: "Orchid Wing — Pink Cymbidium, Lily & Peony | Diva Flowers", es: "Ala de Orquídea — Cymbidium Rosa, Lirio y Peonía | Diva Flowers" },
      description: {
        en: "An arching pink cymbidium orchid with a pink lily, a peony, and red roses in a plastic dish. Same-day delivery on Long Island.",
        es: "Una orquídea cymbidium rosa en arco con un lirio rosado, una peonía y rosas rojas en un plato plástico. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-anthurium-flame",
    slug: "anthurium-flame",
    addedAt: "2026-10-27",
    title: { en: "Anthurium Flame", es: "Llama de Anthurium" },
    category: "arrangements",
    blurb: {
      en: "Pink cymbidium orchids, red anthurium, and pink lilies in a leaf-lined glass cylinder.",
      es: "Orquídeas cymbidium rosas, anthurium rojo y lirios rosados en un cilindro de vidrio forrado de hoja.",
    },
    description: {
      en: "Pink cymbidium orchids with red anthurium, pink lilies, yellow mokara orchids, red roses, white hydrangea, and green cymbidium, with aspidistra, monstera, and willow, in a leaf-lined glass cylinder. Warm and lively for a birthday, an anniversary, Valentine's Day, or a get-well wish. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Orquídeas cymbidium rosas con anthurium rojo, lirios rosados, orquídeas mokara amarillas, rosas rojas, hortensia blanca y cymbidium verde, con aspidistra, monstera y sauce, en un cilindro de vidrio forrado de hoja. Cálido y vivo para un cumpleaños, un aniversario, San Valentín o una pronta recuperación. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/anthurium-flame.jpg", alt: { en: "Pink cymbidium orchids with red anthurium and pink lilies in a glass cylinder", es: "Orquídeas cymbidium rosas con anthurium rojo y lirios rosados en cilindro de vidrio" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 17499 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "anniversary",  "congrats",  "thank-you",  "just-because",  "romance",  "get-well",  "thinking-of-you",  "mothers-day",  "valentines-day"],
    colorFamily: ["red",  "mixed",  "green"],
    active: true,
    seo: {
      title: { en: "Anthurium Flame — Cymbidium & Red Anthurium in Glass | Diva Flowers", es: "Llama de Anthurium — Cymbidium y Anthurium Rojo en Vidrio | Diva Flowers" },
      description: {
        en: "Pink cymbidium orchids, red anthurium, and pink lilies in a leaf-lined glass cylinder. Same-day delivery on Long Island.",
        es: "Orquídeas cymbidium rosas, anthurium rojo y lirios rosados en un cilindro de vidrio forrado de hoja. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-bamboo-sunrise",
    slug: "bamboo-sunrise",
    addedAt: "2026-10-27",
    title: { en: "Bamboo Sunrise", es: "Amanecer de Bambú" },
    category: "arrangements",
    blurb: {
      en: "Tall yellow cymbidium orchids on a bamboo structure with gerberas and roses in a wicker basket.",
      es: "Orquídeas cymbidium amarillas altas sobre estructura de bambú con gerberas y rosas en cesta de mimbre.",
    },
    description: {
      en: "Tall yellow cymbidium orchids on a bamboo and moss structure, over a fuchsia gerbera, red and orange roses, pink lilies, orange mokara orchids, green cymbidium, and variegated pittosporum, in a wicker basket. A sunny, sculptural gift for a birthday, an anniversary, Mother's Day, or a congratulations. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Orquídeas cymbidium amarillas altas sobre una estructura de bambú y musgo, con una gerbera fucsia, rosas rojas y naranja, lirios rosados, orquídeas mokara naranja, cymbidium verde y pittosporum variegado, en una cesta de mimbre. Un regalo soleado y escultural para un cumpleaños, un aniversario, el Día de la Madre o una felicitación. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/bamboo-sunrise.jpg", alt: { en: "Yellow cymbidium orchids on bamboo with gerberas and roses in a wicker basket", es: "Orquídeas cymbidium amarillas sobre bambú con gerberas y rosas en cesta de mimbre" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 49999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "anniversary",  "congrats",  "thank-you",  "just-because",  "romance",  "mothers-day",  "get-well",  "valentines-day"],
    colorFamily: ["mixed",  "green",  "red",  "pink"],
    active: true,
    seo: {
      title: { en: "Bamboo Sunrise — Yellow Cymbidium Basket on Bamboo | Diva Flowers", es: "Amanecer de Bambú — Cesta de Cymbidium Amarillo con Bambú | Diva Flowers" },
      description: {
        en: "Tall yellow cymbidium orchids on a bamboo structure with gerberas and roses in a wicker basket. Same-day delivery on Long Island.",
        es: "Orquídeas cymbidium amarillas altas sobre estructura de bambú con gerberas y rosas en cesta de mimbre. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-tropical-blush",
    slug: "tropical-blush",
    addedAt: "2026-10-27",
    title: { en: "Tropical Blush", es: "Rubor Tropical" },
    category: "arrangements",
    blurb: {
      en: "A tall pink cymbidium orchid with red roses, yellow and green cymbidium, and white lilies.",
      es: "Una orquídea cymbidium rosa alta con rosas rojas, cymbidium amarillo y verde y lirios blancos.",
    },
    description: {
      en: "A tall pink cymbidium orchid over red roses, yellow and green cymbidium, orange mokara orchids, white lilies, white hydrangea, and monstera. Bright and warm for a birthday, an anniversary, Mother's Day, a get-well wish, or a gentle tribute of sympathy. Made by hand in our Albertson shop and delivered across Long Island.",
      es: "Una orquídea cymbidium rosa alta sobre rosas rojas, cymbidium amarillo y verde, orquídeas mokara naranja, lirios blancos, hortensia blanca y monstera. Luminoso y cálido para un cumpleaños, un aniversario, el Día de la Madre, una pronta recuperación o un homenaje sereno de condolencias. Hecho a mano en nuestra tienda de Albertson y entregado en todo Long Island.",
    },
    images: [
      { src: "/products/tropical-blush.jpg", alt: { en: "Tall pink cymbidium orchid with red roses, yellow cymbidium, and white lilies", es: "Orquídea cymbidium rosa alta con rosas rojas, cymbidium amarillo y lirios blancos" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 39999 },
    ],
    tags: ["same-day"],
    occasions: ["birthday",  "anniversary",  "congrats",  "thank-you",  "just-because",  "romance",  "mothers-day",  "get-well",  "valentines-day",  "thinking-of-you",  "sympathy"],
    colorFamily: ["pink",  "red",  "green",  "mixed"],
    active: true,
    seo: {
      title: { en: "Tropical Blush — Pink Cymbidium & Red Rose Arrangement | Diva Flowers", es: "Rubor Tropical — Arreglo de Cymbidium Rosa y Rosas Rojas | Diva Flowers" },
      description: {
        en: "A tall pink cymbidium orchid with red roses, yellow and green cymbidium, and white lilies. Same-day delivery on Long Island.",
        es: "Una orquídea cymbidium rosa alta con rosas rojas, cymbidium amarillo y verde y lirios blancos. Entrega el mismo día en Long Island.",
      },
    },
  },
  {
    id: "p-oct-signature-exotic",
    slug: "signature-exotic",
    addedAt: "2026-10-27",
    title: { en: "Signature Exotic", es: "Exótica Insignia" },
    category: "sympathy",
    blurb: {
      en: "Green cymbidium and white phalaenopsis orchids with blush roses and fan palm in a white container.",
      es: "Orquídeas cymbidium verdes y phalaenopsis blancas con rosas rosa pálido y palma en abanico en un recipiente blanco.",
    },
    description: {
      en: "Green cymbidium and white phalaenopsis orchids with blush roses and green hydrangea, framed by fan palm, mossed bamboo canes, and ruscus, in a white container. Calm and refined for sympathy flowers sent to the family's home or the service, and for an anniversary. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Orquídeas cymbidium verdes y phalaenopsis blancas con rosas rosa pálido e hortensia verde, enmarcadas con palma en abanico, cañas de bambú con musgo y ruscus, en un recipiente blanco. Sereno y refinado para flores de condolencias enviadas a la casa de la familia o al servicio, y para un aniversario. Hecho a mano en nuestra tienda y entregado en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/signature-exotic.jpg", alt: { en: "Green cymbidium and white phalaenopsis orchids with blush roses and fan palm in a white container", es: "Orquídeas cymbidium verdes y phalaenopsis blancas con rosas rosa pálido y palma en abanico en recipiente blanco" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standard", label: { en: "Standard", es: "Estándar" }, priceCents: 29999 },
    ],
    tags: ["same-day"],
    occasions: ["sympathy",  "anniversary"],
    colorFamily: ["white",  "green",  "mixed",  "pastel"],
    active: true,
    seo: {
      title: { en: "Signature Exotic — Cymbidium & Phalaenopsis Sympathy | Diva Flowers", es: "Exótica Insignia — Condolencias de Cymbidium y Phalaenopsis | Diva Flowers" },
      description: {
        en: "Green cymbidium and white phalaenopsis orchids with blush roses and fan palm in a white container. Delivered to funeral homes across Long Island.",
        es: "Orquídeas cymbidium verdes y phalaenopsis blancas con rosas rosa pálido y palma en abanico en un recipiente blanco. Entrega en funerarias de Long Island.",
      },
    },
  },
  {
    id: "p-dec-rosary-cross",
    slug: "rosary-cross",
    addedAt: "2026-12-02",
    title: { en: "Rosary Cross", es: "Cruz del Rosario" },
    category: "sympathy",
    blurb: {
      en: "A standing cross of white carnations wrapped in a rosary of red roses, crowned with a white dove.",
      es: "Una cruz en atril de claveles blancos rodeada por un rosario de rosas rojas y coronada con una paloma blanca.",
    },
    description: {
      en: "A tall standing cross of white carnations and baby's breath, wound from top to foot with a rosary of red roses that ends in a small cross of red roses set with crystals, and crowned with a white feathered dove. The easel is dressed with two large white bows edged in black and gold. A tribute of faith and peace for a funeral, wake, or memorial mass. Because it is made to order, please order at least 24 hours ahead. Made by hand in our shop and delivered to the funeral home, church, or home anywhere on Long Island.",
      es: "Una cruz alta en atril de claveles blancos y gypsophila, recorrida de arriba abajo por un rosario de rosas rojas que termina en una pequeña cruz de rosas rojas con cristales, y coronada con una paloma blanca de plumas. El atril lleva dos grandes moños blancos con borde negro y dorado. Un homenaje de fe y paz para un funeral, velorio o misa memorial. Como se hace por encargo, ordénala con al menos 24 horas de anticipación. Hecha a mano en nuestra tienda y entregada en la funeraria, iglesia o casa en cualquier punto de Long Island.",
    },
    images: [
      { src: "/products/rosary-cross.jpg", alt: { en: "Standing funeral cross of white carnations with a rosary of red roses and a white dove on an easel", es: "Cruz fúnebre en atril de claveles blancos con un rosario de rosas rojas y una paloma blanca" }, aspect: "4/5" },
    ],
    variants: [
      { id: "standing", label: { en: "Standing cross", es: "Cruz de pie" }, priceCents: 49900 },
    ],
    tags: [],
    occasions: ["sympathy"],
    colorFamily: ["white", "red"],
    active: true,
    seo: {
      title: { en: "Rosary Cross — White Carnation Funeral Cross with Red Roses | Diva Flowers", es: "Cruz del Rosario — Cruz Fúnebre de Claveles y Rosas Rojas | Diva Flowers" },
      description: {
        en: "A standing cross of white carnations wrapped in a rosary of red roses, crowned with a white dove. Delivered to funeral homes across Long Island.",
        es: "Una cruz en atril de claveles blancos rodeada por un rosario de rosas rojas y coronada con una paloma blanca. Entrega en funerarias de Long Island.",
      },
    },
  },
  // ─── TEST PRODUCT — $1 for end-to-end checkout validation. DELETE AFTER TESTING. ─────
  {
    id: "p-test-1usd",
    slug: "test-1-dollar",
    addedAt: "2026-05-11",
    title: { en: "Test product — DO NOT BUY", es: "Producto de prueba — NO COMPRAR" },
    category: "gifts",
    giftExtra: true,
    blurb: {
      en: "Internal test product for end-to-end checkout validation. Not for customer purchase.",
      es: "Producto interno de prueba para validar el checkout. No para compra de clientes.",
    },
    description: {
      en: "Internal test product. If you see this on the live site, please contact support — it should not be reachable from the public catalog.",
      es: "Producto interno de prueba. Si lo ves en el sitio público, contacta a soporte — no debería ser accesible desde el catálogo.",
    },
    images: [
      {
        src: "https://picsum.photos/seed/test-1usd/1200/1500",
        alt: { en: "Test product placeholder", es: "Imagen de producto de prueba" },
        aspect: "4/5",
      },
    ],
    variants: [
      { id: "default", label: { en: "Default", es: "Predeterminado" }, priceCents: 100 },
    ],
    tags: [],
    occasions: [],
    colorFamily: [],
    active: true,
    seo: {
      title: { en: "Test product (internal)", es: "Producto de prueba (interno)" },
      description: { en: "Internal test product.", es: "Producto interno de prueba." },
    },
  },
];

export function getProductBySlug(slug: string): Product | undefined {
  return PRODUCTS.find((p) => p.slug === slug);
}

export function getProductsByCategory(cat: string): Product[] {
  return PRODUCTS.filter((p) => p.active && !p.giftExtra && p.category === cat);
}

export function getPairsWith(product: Product): Product[] {
  if (product.pairsWith && product.pairsWith.length > 0) {
    return product.pairsWith
      .map((id) => PRODUCTS.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p && p.active));
  }
  return PRODUCTS.filter(
    (p) => p.active && p.id !== product.id && p.category === product.category,
  ).slice(0, 4);
}
