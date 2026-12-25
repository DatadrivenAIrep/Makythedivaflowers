// data/local-seo.ts
//
// The town × occasion landing pages. Modelled on how flowersbymikeny.com wins
// local search — every page names a town — but with one hard rule: nothing on
// these pages is boilerplate with the town name swapped in. Google calls that a
// doorway page and demotes the whole set. Each city carries its own ZIPs,
// neighbours, real drive distance from 1077 Willis Ave and a specific delivery
// note; each occasion carries substantive guidance that stands on its own.
//
// ZIP codes, village/hamlet status and named institutions (Nassau County
// courthouse, NYU Langone Hospital — Long Island, Adelphi) are verified public
// facts. The operational sentences in each `note` — routing, cutoffs, how we
// handle a given town — are DRAFTS written to plausible florist practice and
// must be confirmed by the owner before they are treated as promises.
// Distances are straight-line from the shop scaled for the street grid, stated
// as approximate on the page — never as a promise.

export type LocalCity = {
  slug: string;
  name: string;
  /** "village" | "hamlet" | "incorporated village cluster" — affects the copy. */
  kind: "village" | "hamlet" | "cluster";
  zips: string[];
  neighbors: string[];
  miles: number;
  driveMinutes: number;
  /** One true, specific thing about delivering here. Never generic. */
  note: { en: string; es: string };
};

export const LOCAL_CITIES: LocalCity[] = [
  {
    // The shop's own town. Added 2026-12 — Search Console showed people
    // searching "diva florist albertson" with no page to land on.
    slug: "albertson-ny",
    name: "Albertson",
    kind: "hamlet",
    zips: ["11507"],
    neighbors: ["Williston Park", "Roslyn Heights", "Searingtown", "East Williston"],
    miles: 0.5,
    driveMinutes: 3,
    note: {
      en: "Albertson is home: the studio is at 1077 Willis Avenue, so this is our shortest delivery run and our lowest delivery fee. You can also skip delivery altogether — order online or by phone, choose pickup, and collect your arrangement from the shop the same day.",
      es: "Albertson es nuestra casa: el taller está en 1077 Willis Avenue, así que este es nuestro recorrido más corto y nuestra tarifa de entrega más baja. También puedes prescindir de la entrega — pide en línea o por teléfono, elige recoger en tienda y pasa por tu arreglo el mismo día.",
    },
  },
  {
    slug: "roslyn-ny",
    name: "Roslyn",
    kind: "village",
    zips: ["11576", "11577"],
    neighbors: ["Roslyn Heights", "Roslyn Harbor", "East Hills", "Greenvale"],
    miles: 2.4,
    driveMinutes: 7,
    note: {
      en: "Roslyn is our closest neighbour to the north — straight up Willis Avenue. Orders placed before our 2:00 PM cutoff almost always land the same afternoon, and we can hand-carry tall arrangements down the hill to Roslyn Harbor without transferring them between vehicles.",
      es: "Roslyn es nuestro vecino más cercano al norte — subiendo por Willis Avenue. Los pedidos antes de las 2:00 PM casi siempre llegan esa misma tarde, y podemos llevar a mano los arreglos altos hasta Roslyn Harbor sin trasladarlos entre vehículos.",
    },
  },
  {
    slug: "manhasset-ny",
    name: "Manhasset",
    kind: "hamlet",
    zips: ["11030"],
    neighbors: ["Plandome", "Munsey Park", "Flower Hill", "Strathmore"],
    miles: 4.0,
    driveMinutes: 11,
    note: {
      en: "Manhasset runs about eleven minutes west of the studio. Northern Boulevard backs up badly between 4:00 and 6:30 PM, so for Manhasset addresses we schedule same-day runs before the afternoon crush rather than promising an evening window we would have to break.",
      es: "Manhasset queda a unos once minutos al oeste del estudio. Northern Boulevard se congestiona entre las 4:00 y 6:30 PM, así que para direcciones en Manhasset programamos las entregas del mismo día antes de la hora pico en lugar de prometer una ventana nocturna que tendríamos que incumplir.",
    },
  },
  {
    slug: "great-neck-ny",
    name: "Great Neck",
    kind: "cluster",
    zips: ["11020", "11021", "11023", "11024"],
    neighbors: ["Great Neck Plaza", "Kings Point", "Russell Gardens", "Great Neck Estates"],
    miles: 5.9,
    driveMinutes: 16,
    note: {
      en: "Great Neck is nine separate incorporated villages sharing one name, and several have their own gate or doorman procedures. Give us the village — Kings Point, Great Neck Plaza, Russell Gardens — and not just \"Great Neck\", and we can clear building access before the driver leaves rather than after they arrive.",
      es: "Great Neck son nueve pueblos incorporados distintos que comparten un nombre, y varios tienen sus propios procedimientos de acceso o portería. Dinos el pueblo — Kings Point, Great Neck Plaza, Russell Gardens — y no solo «Great Neck», y resolvemos el acceso antes de que salga el conductor.",
    },
  },
  {
    slug: "port-washington-ny",
    name: "Port Washington",
    kind: "hamlet",
    zips: ["11050"],
    neighbors: ["Sands Point", "Manorhaven", "Baxter Estates", "Port Washington North"],
    miles: 5.8,
    driveMinutes: 16,
    note: {
      en: "Port Washington is our longest regular run at roughly sixteen minutes, and the peninsula means there is no second route in. We build Port Washington arrangements with a deeper water reservoir and mechanics that hold on the drive out to Sands Point.",
      es: "Port Washington es nuestro recorrido habitual más largo, unos dieciséis minutos, y por ser península no hay una segunda ruta de entrada. Construimos los arreglos para Port Washington con más reserva de agua y una mecánica que aguanta el trayecto hasta Sands Point.",
    },
  },
  {
    slug: "garden-city-ny",
    name: "Garden City",
    kind: "village",
    zips: ["11530"],
    neighbors: ["Stewart Manor", "Mineola", "Franklin Square", "Hempstead"],
    miles: 4.3,
    driveMinutes: 12,
    note: {
      en: "Garden City is our busiest corporate destination — the Adelphi campus, the county offices and the hotel corridor all sit within a few minutes of each other. Those buildings have staffed front desks that accept deliveries all day, which makes Garden City one of the few addresses where a late-afternoon drop is genuinely reliable.",
      es: "Garden City es nuestro destino corporativo más activo — el campus de Adelphi, las oficinas del condado y el corredor hotelero están a pocos minutos entre sí. Esos edificios tienen recepciones atendidas que reciben entregas todo el día, lo que hace de Garden City una de las pocas direcciones donde una entrega a última hora sí es fiable.",
    },
  },
  {
    slug: "mineola-ny",
    name: "Mineola",
    kind: "village",
    zips: ["11501"],
    neighbors: ["Williston Park", "Carle Place", "Garden City Park", "Albertson"],
    miles: 2.2,
    driveMinutes: 6,
    note: {
      en: "Mineola is six minutes south and holds the Nassau County courthouse complex and NYU Langone Hospital — Long Island. Hospital deliveries need a patient room number and are left at the front desk; ask us for a low, unscented arrangement, since many units restrict anything tall or strongly scented.",
      es: "Mineola queda a seis minutos al sur y alberga el complejo judicial del condado de Nassau y NYU Langone Hospital — Long Island. Las entregas hospitalarias necesitan número de habitación y se dejan en recepción; pídenos un arreglo bajo y sin perfume, ya que muchas unidades restringen lo alto o muy aromático.",
    },
  },
  {
    slug: "williston-park-ny",
    name: "Williston Park",
    kind: "village",
    zips: ["11596"],
    neighbors: ["Albertson", "East Williston", "Mineola", "Herricks"],
    miles: 1.5,
    driveMinutes: 6,
    note: {
      en: "Williston Park is the next village down Willis Avenue — close enough that walk-in pickup is usually faster than delivery. If you order before noon we can often have it ready by the time you have driven over, and Hillside Avenue orders go out on the first run of the day.",
      es: "Williston Park es el siguiente pueblo bajando por Willis Avenue — tan cerca que recoger en tienda suele ser más rápido que la entrega. Si pides antes del mediodía solemos tenerlo listo para cuando llegues, y los pedidos de Hillside Avenue salen en el primer recorrido del día.",
    },
  },
  // Added 2026-12: the nine towns that already had their own delivery fee in
  // data/delivery-zones.ts but no page. ZIPs come from that table; the
  // operational sentences are drafts for the owner to confirm, like the rest.
  {
    slug: "carle-place-ny",
    name: "Carle Place",
    kind: "hamlet",
    zips: ["11514"],
    neighbors: ["Westbury", "Mineola", "Garden City", "Old Westbury"],
    miles: 3.3,
    driveMinutes: 9,
    note: {
      en: "Carle Place sits between Mineola and Westbury along Old Country Road, about nine minutes from the studio. Most of our Carle Place orders go to homes on the side streets rather than the shopping strip, so a house number and a phone number for the recipient are what get flowers to the right door the first time.",
      es: "Carle Place queda entre Mineola y Westbury sobre Old Country Road, a unos nueve minutos del taller. La mayoría de nuestros pedidos para Carle Place van a casas en las calles laterales y no a la zona comercial, así que el número de la casa y un teléfono de quien recibe son lo que lleva las flores a la puerta correcta a la primera.",
    },
  },
  {
    slug: "westbury-ny",
    name: "Westbury",
    kind: "village",
    zips: ["11590"],
    neighbors: ["New Cassel", "Old Westbury", "Carle Place", "Salisbury"],
    miles: 4.4,
    driveMinutes: 12,
    note: {
      en: "Westbury is about twelve minutes east of the studio, with Post Avenue as its main street. Many of our Westbury customers order in Spanish, and so can you: call or text us in either language, and the card message is written exactly as you dictate it, accents included.",
      es: "Westbury queda a unos doce minutos al este del taller, con Post Avenue como calle principal. Muchos de nuestros clientes de Westbury piden en español, y tú también puedes: llámanos o escríbenos en cualquiera de los dos idiomas, y el mensaje de la tarjeta se escribe tal como lo dictas, con sus acentos.",
    },
  },
  {
    slug: "old-westbury-ny",
    name: "Old Westbury",
    kind: "village",
    zips: ["11568"],
    neighbors: ["Westbury", "Roslyn Heights", "East Hills", "Jericho"],
    miles: 3.6,
    driveMinutes: 10,
    note: {
      en: "Old Westbury is about ten minutes east, and it is a village of long driveways: many houses sit far back from the road behind a gate. Give us the gate code or a number that will be answered, and tell us whether to leave flowers with staff at the house — otherwise the driver is standing at an intercom with nobody on the other end.",
      es: "Old Westbury queda a unos diez minutos al este, y es un pueblo de entradas largas: muchas casas están muy retiradas de la calle, detrás de un portón. Danos el código del portón o un teléfono que sí contesten, y dinos si dejamos las flores con el personal de la casa — de lo contrario el conductor queda frente a un intercomunicador sin nadie al otro lado.",
    },
  },
  {
    slug: "greenvale-ny",
    name: "Greenvale",
    kind: "hamlet",
    zips: ["11548"],
    neighbors: ["Roslyn Harbor", "East Hills", "Glen Head", "Old Brookville"],
    miles: 3.7,
    driveMinutes: 10,
    note: {
      en: "Greenvale is a small hamlet where Northern Boulevard meets Glen Cove Road, about ten minutes north of the studio. It is on the way to everything else we deliver on the North Shore, so Greenvale orders ride along on the Roslyn and Glen Head runs and rarely wait for a vehicle of their own.",
      es: "Greenvale es un hamlet pequeño donde Northern Boulevard se cruza con Glen Cove Road, a unos diez minutos al norte del taller. Queda de camino a todo lo demás que entregamos en la costa norte, así que los pedidos de Greenvale viajan en los recorridos de Roslyn y Glen Head y rara vez esperan un vehículo propio.",
    },
  },
  {
    slug: "glen-head-ny",
    name: "Glen Head",
    kind: "hamlet",
    zips: ["11545"],
    neighbors: ["Sea Cliff", "Glenwood Landing", "Old Brookville", "Greenvale"],
    miles: 5.8,
    driveMinutes: 16,
    note: {
      en: "Glen Head is roughly sixteen minutes north of the studio, past Greenvale on Glen Cove Road. We group Glen Head with Sea Cliff and Glenwood Landing on one North Shore run, so the earlier in the day you order, the more choice you have over when it arrives.",
      es: "Glen Head queda a unos dieciséis minutos al norte del taller, pasando Greenvale por Glen Cove Road. Agrupamos Glen Head con Sea Cliff y Glenwood Landing en un solo recorrido de la costa norte, así que cuanto más temprano pidas, más puedes elegir a qué hora llega.",
    },
  },
  {
    slug: "sea-cliff-ny",
    name: "Sea Cliff",
    kind: "village",
    zips: ["11579"],
    neighbors: ["Glen Cove", "Glen Head", "Glenwood Landing", "Roslyn Harbor"],
    miles: 6.8,
    driveMinutes: 19,
    note: {
      en: "Sea Cliff is one of our longer runs, close to twenty minutes, and the village is about a square mile of steep, narrow streets above Hempstead Harbor. Many of its Victorian houses have steps up from the road, so we build Sea Cliff arrangements to be carried by hand and keep the tallest pieces well secured for the climb.",
      es: "Sea Cliff es uno de nuestros recorridos más largos, cerca de veinte minutos, y el pueblo es más o menos una milla cuadrada de calles empinadas y angostas sobre Hempstead Harbor. Muchas de sus casas victorianas tienen escalones desde la calle, así que armamos los arreglos de Sea Cliff para llevarlos a mano y aseguramos bien las piezas más altas para la subida.",
    },
  },
  {
    slug: "glenwood-landing-ny",
    name: "Glenwood Landing",
    kind: "hamlet",
    zips: ["11547"],
    neighbors: ["Glen Head", "Sea Cliff", "Roslyn Harbor", "Greenvale"],
    miles: 5.2,
    driveMinutes: 14,
    note: {
      en: "Glenwood Landing is a small hamlet on the east shore of Hempstead Harbor, about fourteen minutes from the studio. It shares a run with Glen Head and Sea Cliff. House numbers here can be hard to spot from the road, so a description of the house or a phone number for the recipient helps more than you would expect.",
      es: "Glenwood Landing es un hamlet pequeño en la orilla este de Hempstead Harbor, a unos catorce minutos del taller. Comparte recorrido con Glen Head y Sea Cliff. Aquí los números de las casas a veces cuestan de ver desde la calle, así que una descripción de la casa o un teléfono de quien recibe ayuda más de lo que uno pensaría.",
    },
  },
  {
    slug: "floral-park-ny",
    name: "Floral Park",
    kind: "village",
    zips: ["11001"],
    neighbors: ["Bellerose", "Stewart Manor", "New Hyde Park", "Elmont"],
    miles: 5.8,
    driveMinutes: 16,
    note: {
      en: "Floral Park is about sixteen minutes southwest, on the Queens line. The village was named for the seed and flower business that once grew here, and many of its streets still carry flower names — so please give us the full street name and house number, because Tulip, Carnation and Violet are easier to confuse than you might think.",
      es: "Floral Park queda a unos dieciséis minutos al suroeste, en el límite con Queens. El pueblo debe su nombre al negocio de semillas y flores que alguna vez creció aquí, y muchas de sus calles todavía llevan nombres de flores — así que danos el nombre completo de la calle y el número, porque Tulip, Carnation y Violet se confunden más fácil de lo que parece.",
    },
  },
  {
    slug: "elmont-ny",
    name: "Elmont",
    kind: "hamlet",
    zips: ["11003"],
    neighbors: ["Franklin Square", "Valley Stream", "Floral Park", "North Valley Stream"],
    miles: 7.8,
    driveMinutes: 21,
    note: {
      en: "Elmont is our longest named run, a little over twenty minutes down to the Queens border, and Hempstead Turnpike is busy most of the day. On event days at Belmont Park and the arena the traffic doubles, so tell us early if your delivery falls on one — we will send it out ahead of the crowd.",
      es: "Elmont es nuestro recorrido con nombre más largo, poco más de veinte minutos hasta el límite con Queens, y Hempstead Turnpike va cargada casi todo el día. Los días de evento en Belmont Park y en la arena el tráfico se duplica, así que avísanos temprano si tu entrega cae en uno — la sacamos antes de que llegue la multitud.",
    },
  },
];

export type LocalOccasion = {
  slug: string;
  /** Used in titles: "Wedding Flowers in Roslyn, NY" */
  label: { en: string; es: string };
  /** The keyword head: "wedding flowers", "funeral flowers". */
  keyword: { en: string; es: string };
  /** Which /shop category or landing page this funnels into. */
  shopHref: string;
  leadIn: { en: string; es: string };
  /** Substantive, occasion-specific guidance. This is what keeps the set out of
   *  doorway-page territory — it is useful whether or not you buy from us. */
  guidance: { heading: { en: string; es: string }; body: { en: string; es: string } }[];
};

export const LOCAL_OCCASIONS: LocalOccasion[] = [
  {
    slug: "wedding",
    label: { en: "Wedding Flowers", es: "Flores de Boda" },
    keyword: { en: "wedding flowers", es: "flores de boda" },
    shopHref: "/weddings",
    leadIn: {
      en: "Bridal bouquets, ceremony pieces, centrepieces and boutonnières, designed in the studio and delivered on the morning of the wedding.",
      es: "Ramos de novia, piezas de ceremonia, centros de mesa y boutonnières, diseñados en el estudio y entregados la mañana de la boda.",
    },
    guidance: [
      {
        heading: { en: "Book six to nine months out — but call us anyway", es: "Reserva con seis a nueve meses — pero llámanos igual" },
        body: {
          en: "Six to nine months is the comfortable window for a full wedding order. It is not a hard requirement. We regularly take on bouquets inside of two weeks, and we have rebuilt a bridal bouquet the night before when another florist let a couple down. What changes with short notice is not whether we can do it, but how specific we can be about particular stems.",
          es: "De seis a nueve meses es la ventana cómoda para un pedido completo de boda. No es un requisito estricto. Aceptamos ramos con menos de dos semanas de aviso, y hemos rehecho un ramo de novia la noche anterior cuando otra floristería falló. Con poco aviso no cambia si podemos hacerlo, sino cuán específicos podemos ser con tallos concretos.",
        },
      },
      {
        heading: { en: "What actually drives the cost", es: "Lo que de verdad determina el costo" },
        body: {
          en: "Not the number of guests — the number of pieces that need individual construction. Twenty centrepieces of the same design cost less per head than eight bespoke arrangements. Bridal party items, ceremony structures and anything installed on site are where a wedding budget concentrates. Bring us the number, and we will tell you honestly where to spend and where it will not show in photographs.",
          es: "No la cantidad de invitados, sino la cantidad de piezas que requieren construcción individual. Veinte centros del mismo diseño cuestan menos por persona que ocho arreglos únicos. El presupuesto se concentra en las piezas del cortejo, las estructuras de ceremonia y todo lo que se instala en el lugar. Danos la cifra y te diremos con honestidad dónde gastar y dónde no se notará en las fotos.",
        },
      },
      {
        heading: { en: "Seasonality is real", es: "La temporada importa" },
        body: {
          en: "Peonies run roughly May into June. Garden roses and dahlias hold through the autumn. Anything forced out of season arrives smaller, costs more, and travels worse. If your date falls outside a flower you love, we will show you what reads the same way in a photograph for less.",
          es: "Las peonías van aproximadamente de mayo a junio. Las rosas de jardín y las dalias aguantan hasta el otoño. Todo lo forzado fuera de temporada llega más pequeño, cuesta más y viaja peor. Si tu fecha cae fuera de una flor que amas, te mostraremos qué se ve igual en una foto por menos.",
        },
      },
    ],
  },
  {
    slug: "sympathy",
    label: { en: "Sympathy & Funeral Flowers", es: "Flores de Condolencia y Funerales" },
    keyword: { en: "funeral and sympathy flowers", es: "flores fúnebres y de condolencia" },
    shopHref: "/sympathy",
    leadIn: {
      en: "Standing sprays, casket pieces and arrangements for the home — built the same day when a service is tomorrow, and delivered directly to the funeral home.",
      es: "Coronas de pie, piezas para féretro y arreglos para el hogar — hechos el mismo día cuando el servicio es mañana, y entregados directamente a la funeraria.",
    },
    guidance: [
      {
        heading: { en: "To the service, or to the house?", es: "¿Al servicio o a la casa?" },
        body: {
          en: "They are different orders. Flowers for a service are large, one-sided and built to read from across a room — standing sprays and casket pieces. Flowers for the home are smaller, low enough to sit on a table someone is eating at, and should last the fortnight after everyone has gone home. If you are unsure which moment you are sending to, tell us and we will ask the right questions.",
          es: "Son pedidos distintos. Las flores para un servicio son grandes, de una sola cara y pensadas para verse desde el otro lado de la sala — coronas de pie y piezas de féretro. Las flores para el hogar son más pequeñas, bajas para una mesa donde se come, y deben durar las dos semanas siguientes. Si no sabes a cuál momento envías, dínoslo y haremos las preguntas correctas.",
        },
      },
      {
        heading: { en: "Send to the funeral home, not the family", es: "Envía a la funeraria, no a la familia" },
        body: {
          en: "For a viewing or service, flowers go to the funeral home with the deceased's name and the service time — the family is rarely home to receive anything. We confirm the delivery window directly with the funeral director, so nothing arrives after the room has been cleared. Send to the house afterwards, in the quiet week when the visitors have stopped coming.",
          es: "Para un velatorio o servicio, las flores van a la funeraria con el nombre del difunto y la hora del servicio — la familia rara vez está en casa para recibir. Confirmamos la ventana de entrega directamente con el director funerario, para que nada llegue después de vaciar la sala. Envía a la casa después, en la semana silenciosa cuando ya no llegan visitas.",
        },
      },
      {
        heading: { en: "On timing and short notice", es: "Sobre los tiempos y el aviso corto" },
        body: {
          en: "Sympathy work is the one thing we will always try to turn around same-day, cutoff or not. Ring the studio rather than ordering online if the service is within twenty-four hours — the phone gets you a real answer about what can be built and when it can be there.",
          es: "El trabajo de condolencia es lo único que siempre intentamos resolver el mismo día, haya o no pasado el horario límite. Llama al estudio en lugar de pedir en línea si el servicio es en menos de veinticuatro horas — por teléfono obtienes una respuesta real sobre qué se puede hacer y cuándo puede estar allí.",
        },
      },
    ],
  },
  {
    slug: "birthday",
    label: { en: "Birthday Flowers", es: "Flores de Cumpleaños" },
    keyword: { en: "birthday flowers", es: "flores de cumpleaños" },
    shopHref: "/shop/bouquets",
    leadIn: {
      en: "Hand-tied bouquets and arrangements delivered the same day, with a handwritten card — order before 2:00 PM and it arrives that afternoon.",
      es: "Ramos atados a mano y arreglos entregados el mismo día, con tarjeta escrita a mano — pide antes de las 2:00 PM y llega esa tarde.",
    },
    guidance: [
      {
        heading: { en: "The 2:00 PM cutoff, honestly explained", es: "El límite de las 2:00 PM, explicado con honestidad" },
        body: {
          en: "Two o'clock is when the afternoon route is loaded, not an arbitrary deadline. Order at 1:45 PM and you make the run. Order at 2:30 PM and we will usually still try — call us and we will tell you straight whether it goes today or first thing tomorrow, rather than taking the order and hoping.",
          es: "Las dos de la tarde es cuando se carga la ruta vespertina, no un límite arbitrario. Pide a la 1:45 PM y entras en el recorrido. Pide a las 2:30 PM y normalmente igual lo intentaremos — llámanos y te diremos claramente si sale hoy o a primera hora mañana, en lugar de aceptar el pedido y cruzar los dedos.",
        },
      },
      {
        heading: { en: "Sending to an office or a school", es: "Enviar a una oficina o escuela" },
        body: {
          en: "Workplaces need a delivery before 4:00 PM and a floor or suite number. Schools usually will not interrupt a class — the flowers sit at the front office until the end of the day, which is fine for a bouquet and hard on anything in water. For a workplace surprise, tell us the recipient's hours and we will aim for the middle of them.",
          es: "Las oficinas necesitan entrega antes de las 4:00 PM y número de piso o suite. Las escuelas normalmente no interrumpen una clase — las flores esperan en recepción hasta el final del día, lo cual está bien para un ramo y mal para algo en agua. Para una sorpresa en el trabajo, dinos el horario de la persona y apuntamos a la mitad.",
        },
      },
    ],
  },
  {
    slug: "anniversary",
    label: { en: "Anniversary Flowers", es: "Flores de Aniversario" },
    keyword: { en: "anniversary flowers", es: "flores de aniversario" },
    shopHref: "/shop/roses",
    leadIn: {
      en: "Roses by the dozen and by the hundred, and arrangements built around the flower for the year — same-day where the count allows.",
      es: "Rosas por docena y por cien, y arreglos construidos alrededor de la flor del año — el mismo día cuando la cantidad lo permite.",
    },
    guidance: [
      {
        heading: { en: "The flower for the year", es: "La flor de cada año" },
        body: {
          en: "The traditional list is worth knowing: carnations for the first, lily of the valley for the second, sunflowers for the third, roses for the fifteenth, and yellow roses or daffodils for the fiftieth. It is a lovely thing to name in a card even when the arrangement itself is something else entirely — tell us the year and we will work the flower in somewhere.",
          es: "Vale la pena conocer la lista tradicional: claveles para el primero, muguete para el segundo, girasoles para el tercero, rosas para el decimoquinto, y rosas amarillas o narcisos para el cincuenta. Es un detalle hermoso para mencionar en la tarjeta aunque el arreglo sea otra cosa — dinos el año y trabajamos esa flor en algún lugar.",
        },
      },
      {
        heading: { en: "Large rose counts need a day", es: "Las cantidades grandes de rosas necesitan un día" },
        body: {
          en: "A dozen goes out same-day. Fifty, a hundred, or a specific colour we do not hold that week needs twenty-four hours so we can bring the stems in properly rather than substituting on the spot. If you want a hundred red roses on a Saturday, Thursday is the call to make.",
          es: "Una docena sale el mismo día. Cincuenta, cien, o un color específico que no tengamos esa semana necesita veinticuatro horas para traer los tallos como corresponde en lugar de sustituir sobre la marcha. Si quieres cien rosas rojas un sábado, la llamada es el jueves.",
        },
      },
    ],
  },
  {
    // Added 2026-12 for Valentine's 2027. The lead-in and guidance are drafts
    // for the owner to confirm, like the rest of this file.
    slug: "valentines",
    label: { en: "Valentine's Day Flowers", es: "Flores de San Valentín" },
    keyword: { en: "Valentine's Day flowers", es: "flores de San Valentín" },
    shopHref: "/shop/valentines",
    leadIn: {
      en: "Roses, mixed arrangements and orchids for February 14, designed in our Albertson studio and delivered by us — order early, because the day fills up.",
      es: "Rosas, arreglos mixtos y orquídeas para el 14 de febrero, diseñados en nuestro taller de Albertson y entregados por nosotros — pide temprano, porque el día se llena.",
    },
    guidance: [
      {
        heading: { en: "Order in the first week of February", es: "Pide en la primera semana de febrero" },
        body: {
          en: "Valentine's Day is the one date when every florist is working with the same limited supply of roses. Ordering a week or more ahead means your stems are set aside for you; ordering on the 13th means choosing from what is left. We keep taking orders for as long as we have flowers and delivery slots, but neither lasts through the afternoon of February 14.",
          es: "San Valentín es la única fecha en que todas las floristerías trabajan con la misma oferta limitada de rosas. Pedir con una semana o más de anticipación significa que tus tallos quedan apartados; pedir el 13 significa elegir entre lo que queda. Seguimos tomando pedidos mientras tengamos flores y cupos de entrega, pero ninguno de los dos dura hasta la tarde del 14 de febrero.",
        },
      },
      {
        heading: { en: "Why February 13 can be the better day", es: "Por qué el 13 de febrero puede ser mejor día" },
        body: {
          en: "Flowers delivered the day before have a night to open, so they look their best on the 14th itself. The delivery is calmer, the recipient is easier to find, and the surprise comes a day before anyone expects it. When the 14th falls on a weekend, as it does in 2027, flowers for a workplace should go on the last working day before it, and flowers for a home can still arrive on the day.",
          es: "Las flores entregadas el día anterior tienen una noche para abrir, así que se ven mejor el propio 14. La entrega es más tranquila, es más fácil encontrar a quien recibe, y la sorpresa llega un día antes de lo esperado. Cuando el 14 cae en fin de semana, como en 2027, las flores para un trabajo deben ir el último día laboral anterior, y las flores para una casa pueden llegar el mismo día.",
        },
      },
    ],
  },
];

export const getCity = (slug: string) => LOCAL_CITIES.find((c) => c.slug === slug);
export const getOccasion = (slug: string) => LOCAL_OCCASIONS.find((o) => o.slug === slug);

/**
 * Town × occasion notes — the paragraph that exists only at this intersection.
 *
 * Without these, every "sympathy" page shared ~55% of its text with the other
 * six, which is the shape Google demotes as doorway pages. Each note is written
 * from the town's verified geography and the occasion's real logistics; none of
 * them asserts an inventory item, a price, or a third-party business's policy.
 *
 * Keyed `${citySlug}:${occasionSlug}`.
 */
export const LOCAL_INTERSECTIONS: Record<string, { en: string; es: string }> = {
  "albertson-ny:wedding": {
    en: "For an Albertson wedding the studio is minutes from wherever you are getting ready, and that changes how we work: the personal flowers — bridal bouquet, boutonnières, corsages — can be collected from the shop or delivered that same morning, finished as late as possible so they are at their freshest. Come by beforehand and choose with real flowers in front of you rather than from photos.",
    es: "Para una boda en Albertson el taller queda a minutos de donde te estés arreglando, y eso cambia cómo trabajamos: las flores personales — ramo de novia, boutonnières, corsages — se pueden recoger en la tienda o entregar esa misma mañana, terminadas lo más tarde posible para que estén en su punto. Pasa antes y elige con flores reales delante, no con fotos.",
  },
  "albertson-ny:sympathy": {
    en: "When the service or the family home is in Albertson we are already in town, so there is no long drive between our bench and the door. Tell us whether the piece goes to the funeral home, the church or the house, and what time the visitation starts — sympathy flowers should be in place before the family arrives, not carried in while they are receiving people.",
    es: "Cuando el servicio o la casa de la familia está en Albertson ya estamos en el pueblo, así que no hay un trayecto largo entre nuestra mesa de trabajo y la puerta. Dinos si la pieza va a la funeraria, a la iglesia o a la casa, y a qué hora empieza la velación — las flores de condolencias deben estar colocadas antes de que llegue la familia, no entrar mientras recibe a la gente.",
  },
  "albertson-ny:birthday": {
    en: "A birthday in Albertson is the simplest order we take: the address is minutes from the studio, the delivery fee is the lowest we charge, and if the plan changes you can pick the arrangement up at 1077 Willis Avenue instead. Order before the cutoff for same-day delivery, or stop by the shop and tell us what the birthday person loves.",
    es: "Un cumpleaños en Albertson es el pedido más sencillo que recibimos: la dirección está a minutos del taller, la tarifa de entrega es la más baja que cobramos y, si cambian los planes, puedes recoger el arreglo en 1077 Willis Avenue. Pide antes de la hora límite para entrega el mismo día, o pasa por la tienda y cuéntanos qué le gusta a quien cumple años.",
  },
  "albertson-ny:anniversary": {
    en: "For an anniversary in Albertson you have an option most of our customers do not: collect the flowers yourself on the way home and hand them over in person. Call ahead with the time you will pass 1077 Willis Avenue and we will have them wrapped and waiting — or let us deliver, at the lowest fee we charge anywhere.",
    es: "Para un aniversario en Albertson tienes una opción que la mayoría de nuestros clientes no tiene: recoger las flores tú mismo camino a casa y entregarlas en persona. Llama antes con la hora a la que pasarás por 1077 Willis Avenue y las tendremos envueltas y listas — o deja que las entreguemos, con la tarifa más baja que cobramos.",
  },
  // ---- Roslyn ----------------------------------------------------------
  "roslyn-ny:wedding": {
    en: "Roslyn weddings tend to split between the harbour and the hill, and the two want different things. Waterfront ceremonies get wind off the water, so we build bouquets with a tighter binding point and skip the top-heavy focal flowers that look magnificent indoors and shred outside. For the country club and estate sites up the hill, we can deliver, install and be gone before a morning ceremony because we are seven minutes away — no staging trip the day before.",
    es: "Las bodas en Roslyn se dividen entre el puerto y la colina, y cada zona pide cosas distintas. Las ceremonias frente al agua reciben viento, así que atamos los ramos con un punto de amarre más ajustado y evitamos las flores focales pesadas que lucen magníficas en interiores y se deshacen afuera. Para los clubes y fincas de la colina podemos entregar, instalar e irnos antes de una ceremonia matinal porque estamos a siete minutos — sin viaje de montaje el día anterior.",
  },
  "roslyn-ny:sympathy": {
    en: "Because Roslyn is our closest neighbour, sympathy orders here are the ones we can most often turn around for a service the next morning. If you are arranging from out of state and do not know which funeral home is handling things yet, call us anyway — give us the family name and the town and we will hold the design while you confirm, rather than making you place the order twice.",
    es: "Como Roslyn es nuestro vecino más cercano, los pedidos de condolencia aquí son los que más a menudo podemos resolver para un servicio a la mañana siguiente. Si estás organizando desde otro estado y aún no sabes qué funeraria lo lleva, llámanos igual — danos el apellido de la familia y el pueblo y reservamos el diseño mientras confirmas, en vez de hacerte pedir dos veces.",
  },
  "roslyn-ny:birthday": {
    en: "Roslyn is close enough that a birthday order placed at lunchtime is genuinely a surprise that afternoon, not an evening delivery that arrives after the dinner it was meant for. If the address is in Roslyn Estates or up toward East Hills, the long private drives mean the doorbell is a fair distance from the road — a phone number for the recipient matters more here than the note on the card.",
    es: "Roslyn está lo bastante cerca como para que un pedido de cumpleaños hecho al mediodía sea una sorpresa real esa tarde, y no una entrega nocturna que llega después de la cena para la que era. Si la dirección está en Roslyn Estates o hacia East Hills, los accesos privados largos dejan el timbre lejos de la calle — aquí el teléfono de quien recibe importa más que la nota de la tarjeta.",
  },
  "roslyn-ny:anniversary": {
    en: "Anniversary orders to Roslyn are our most common standing arrangement — the same date every year, often the same design. If you tell us the year and the date once, we will keep the record and call you the week before rather than waiting for you to remember. Large rose counts still need the twenty-four hours, even seven minutes away.",
    es: "Los pedidos de aniversario a Roslyn son nuestro encargo fijo más común — la misma fecha cada año, a menudo el mismo diseño. Si nos dices el año y la fecha una vez, guardamos el registro y te llamamos la semana anterior en lugar de esperar a que te acuerdes. Las cantidades grandes de rosas siguen necesitando veinticuatro horas, aunque estemos a siete minutos.",
  },

  // ---- Manhasset -------------------------------------------------------
  "manhasset-ny:wedding": {
    en: "The thing that catches Manhasset weddings out is not the flowers, it is Northern Boulevard. A 4:00 PM ceremony means the delivery window collides with the worst of the traffic, so we load Manhasset weddings early and hold the pieces cool on site rather than gambling on the drive. Tell us the ceremony time first and we will work backwards from it.",
    es: "Lo que complica las bodas en Manhasset no son las flores, es Northern Boulevard. Una ceremonia a las 4:00 PM hace que la ventana de entrega choque con lo peor del tráfico, así que cargamos las bodas de Manhasset temprano y mantenemos las piezas frescas en el lugar en vez de apostar al trayecto. Dinos primero la hora de la ceremonia y trabajamos hacia atrás desde ahí.",
  },
  "manhasset-ny:sympathy": {
    en: "For a Manhasset service, the delivery time is set by the funeral home's viewing schedule, not by us — most run afternoon and evening viewings with a gap between. We confirm that gap with the director before we load, so the piece is standing when the room opens rather than being carried in past seated mourners.",
    es: "Para un servicio en Manhasset, la hora de entrega la marca el horario de velatorio de la funeraria, no nosotros — la mayoría hace velatorios de tarde y de noche con un intervalo entre ambos. Confirmamos ese intervalo con el director antes de cargar, para que la pieza esté colocada cuando abra la sala y no se lleve entre los asistentes ya sentados.",
  },
  "manhasset-ny:birthday": {
    en: "Manhasset birthday deliveries to a home address are best aimed at late morning — the Northern Boulevard crawl starts around four and a bouquet sitting in a warm van is a bouquet losing a day of its life. If you want an after-work surprise, ordering the day before and scheduling a morning drop beats a same-day rush.",
    es: "Las entregas de cumpleaños a domicilios en Manhasset conviene apuntarlas a media mañana — el atasco de Northern Boulevard empieza sobre las cuatro y un ramo esperando en una furgoneta caliente pierde un día de vida. Si quieres una sorpresa al salir del trabajo, pedir el día anterior y programar una entrega matinal supera a la prisa del mismo día.",
  },
  "manhasset-ny:anniversary": {
    en: "Manhasset addresses in Plandome and Munsey Park are set back from the road behind mature planting, which is lovely and makes a doorstep delivery easy to miss. For an anniversary, where the surprise is the point, we would rather hand it to someone than leave it on a step — give us a phone number and we will call from the kerb.",
    es: "Las direcciones de Manhasset en Plandome y Munsey Park están retiradas de la calle detrás de vegetación madura, lo cual es precioso y hace fácil que una entrega en la puerta pase desapercibida. Para un aniversario, donde la sorpresa es el punto, preferimos entregarlo en mano antes que dejarlo en un escalón — danos un teléfono y llamamos desde la acera.",
  },

  // ---- Great Neck ------------------------------------------------------
  "great-neck-ny:wedding": {
    en: "Great Neck weddings almost always involve a building or a village with its own access rules — a doorman, a gate, a certificate of insurance for the venue. We would rather sort that paperwork three weeks out than discover it on the morning. When you book, tell us the exact village and venue name and we will make the calls ourselves.",
    es: "Las bodas en Great Neck casi siempre implican un edificio o un pueblo con normas de acceso propias — portero, verja, un certificado de seguro para el lugar. Preferimos resolver ese papeleo tres semanas antes que descubrirlo la misma mañana. Al reservar, dinos el pueblo y el nombre exacto del lugar y hacemos las llamadas nosotros.",
  },
  "great-neck-ny:sympathy": {
    en: "Great Neck has a large observant community, and that changes the timing of sympathy work more than anything else about the town. Where a funeral follows quickly and a shiva begins straight after, flowers to the house during shiva are often more welcome than flowers at the service — and in some households flowers are not the custom at all. Tell us the family and we will ask the right question rather than guessing.",
    es: "Great Neck tiene una amplia comunidad observante, y eso cambia los tiempos del trabajo de condolencia más que ninguna otra cosa del pueblo. Cuando el funeral es rápido y la shivá empieza justo después, las flores a la casa durante la shivá suelen ser más bienvenidas que en el servicio — y en algunos hogares las flores no son la costumbre. Dinos de qué familia se trata y haremos la pregunta correcta en lugar de suponer.",
  },
  "great-neck-ny:birthday": {
    en: "Much of Great Neck Plaza is apartment buildings with a doorman, which is the easiest delivery there is — the flowers are received, logged and kept out of the sun. Kings Point and the estate villages are the opposite: private roads, gates, and often nobody home midday. For those addresses, an evening or weekend window is worth the wait.",
    es: "Gran parte de Great Neck Plaza son edificios con portero, que es la entrega más fácil que existe — las flores se reciben, se registran y se guardan del sol. Kings Point y los pueblos residenciales son lo contrario: calles privadas, verjas y a menudo nadie en casa al mediodía. Para esas direcciones, una ventana nocturna o de fin de semana vale la espera.",
  },
  "great-neck-ny:anniversary": {
    en: "Sixteen minutes each way makes Great Neck our longest anniversary run, which matters when you want a hundred roses delivered at a specific hour. Book the count twenty-four hours ahead and give us a one-hour window rather than a single time, and we will hit it — a fixed minute on a Saturday afternoon across Northern Boulevard is a promise no honest florist should make.",
    es: "Dieciséis minutos por trayecto hacen de Great Neck nuestro recorrido de aniversario más largo, lo que importa cuando quieres cien rosas a una hora concreta. Reserva la cantidad con veinticuatro horas y danos una ventana de una hora en lugar de una hora exacta, y la cumpliremos — un minuto fijo un sábado por la tarde cruzando Northern Boulevard es una promesa que ninguna floristería honesta debería hacer.",
  },

  // ---- Port Washington -------------------------------------------------
  "port-washington-ny:wedding": {
    en: "Port Washington weddings are waterfront weddings, and salt air and wind are the design constraint. We build for it: lower profiles, tighter mechanics, and hardier stems in anything that will stand outside for an hour before guests arrive. For a Sands Point ceremony we schedule a single delivery with everything on it, because the drive out and back is long enough that a forgotten boutonnière is a real problem.",
    es: "Las bodas en Port Washington son bodas frente al agua, y el aire salino y el viento son la restricción de diseño. Construimos para eso: perfiles más bajos, mecánica más ajustada y tallos más resistentes en todo lo que vaya a estar afuera una hora antes de que lleguen los invitados. Para una ceremonia en Sands Point programamos una sola entrega con todo incluido, porque el trayecto de ida y vuelta es lo bastante largo como para que una boutonnière olvidada sea un problema real.",
  },
  "port-washington-ny:sympathy": {
    en: "The peninsula means one road in and one road out, so a sympathy delivery to Port Washington has no alternative route if something goes wrong. We build in a margin for it and leave earlier than the distance strictly requires — a standing spray that arrives after the service has started is worse than no flowers at all.",
    es: "La península implica una vía de entrada y una de salida, así que una entrega de condolencia a Port Washington no tiene ruta alternativa si algo falla. Incluimos un margen y salimos antes de lo que la distancia estrictamente exige — una corona que llega después de empezado el servicio es peor que no enviar flores.",
  },
  "port-washington-ny:birthday": {
    en: "Port Washington is the one town on our list where we would gently push you toward ordering the day before. Sixteen minutes out plus sixteen back is most of an hour, so it goes on a planned route rather than squeezed into a gap — order Tuesday for Wednesday and you get a guaranteed morning window instead of a hopeful afternoon.",
    es: "Port Washington es el único pueblo de nuestra lista donde te sugeriríamos con suavidad pedir el día anterior. Dieciséis minutos de ida más dieciséis de vuelta son casi una hora, así que va en una ruta planificada y no encajado en un hueco — pide el martes para el miércoles y tienes una ventana matinal garantizada en vez de una tarde con esperanza.",
  },
  "port-washington-ny:anniversary": {
    en: "If the anniversary dinner is at one of the Port Washington harbour restaurants, sending flowers to the house that morning works far better than trying to have them meet you at the table. Restaurants are not set up to store an arrangement through a service, and the flowers spend the evening in a back corridor. Morning to the house, then dinner.",
    es: "Si la cena de aniversario es en uno de los restaurantes del puerto de Port Washington, enviar las flores a casa esa mañana funciona mucho mejor que intentar que te esperen en la mesa. Los restaurantes no están preparados para guardar un arreglo durante todo el servicio, y las flores pasan la noche en un pasillo trasero. Por la mañana a casa, y luego la cena.",
  },

  // ---- Garden City -----------------------------------------------------
  "garden-city-ny:wedding": {
    en: "Garden City weddings are frequently hotel weddings, which is the most forgiving setup we work with: a loading entrance, a banquet manager who knows what time the room flips, and somewhere cool to hold pieces. Get us the banquet contact when you book. That one phone number removes most of what usually goes wrong on a wedding morning.",
    es: "Las bodas en Garden City suelen ser bodas de hotel, que es el montaje más cómodo con el que trabajamos: una entrada de carga, un jefe de banquetes que sabe a qué hora se cambia el salón, y un sitio fresco donde guardar las piezas. Danos el contacto de banquetes al reservar. Ese único teléfono elimina casi todo lo que suele salir mal la mañana de una boda.",
  },
  "garden-city-ny:sympathy": {
    en: "Garden City sympathy orders are often placed by a colleague or an office rather than by family, and a company name on the card without a note reads coldly. We will help you word it — a single specific sentence about the person is worth more than a formal condolence line, and we would rather spend a minute on the phone getting it right.",
    es: "Los pedidos de condolencia en Garden City suelen hacerlos un colega o una oficina más que la familia, y un nombre de empresa en la tarjeta sin mensaje se lee con frialdad. Te ayudamos a redactarlo — una sola frase concreta sobre la persona vale más que una línea formal de pésame, y preferimos dedicar un minuto al teléfono a acertar.",
  },
  "garden-city-ny:birthday": {
    en: "This is the one town where a late-afternoon birthday delivery is genuinely dependable, because the offices and hotels have staffed desks that will take a delivery at 4:30 PM and hold it. For a residential Garden City address the usual rule still applies: before four, or nobody is home.",
    es: "Este es el único pueblo donde una entrega de cumpleaños a última hora de la tarde es de verdad fiable, porque las oficinas y hoteles tienen recepciones atendidas que aceptan una entrega a las 4:30 PM y la guardan. Para una dirección residencial en Garden City sigue valiendo la regla de siempre: antes de las cuatro, o no habrá nadie.",
  },
  "garden-city-ny:anniversary": {
    en: "If you are staying the night as part of the anniversary, flowers waiting in the room beat flowers handed over at dinner. Garden City hotels will place an arrangement before check-in if it arrives that morning with the reservation name — book the room first, then call us with the name and the date and we will coordinate it with the front desk.",
    es: "Si vais a pasar la noche como parte del aniversario, unas flores esperando en la habitación superan a unas flores entregadas en la cena. Los hoteles de Garden City colocan un arreglo antes del check-in si llega esa mañana con el nombre de la reserva — reserva la habitación primero, luego llámanos con el nombre y la fecha y lo coordinamos con recepción.",
  },

  // ---- Mineola ---------------------------------------------------------
  "mineola-ny:wedding": {
    en: "A good number of Mineola weddings start at the village hall or the courthouse — small, quick ceremonies where the whole flower order is a bouquet and two boutonnières. We are six minutes away and happy to do exactly that, with no minimum. A courthouse wedding deserves a properly built bouquet as much as a four-hundred-guest reception does.",
    es: "Buena parte de las bodas de Mineola empiezan en el ayuntamiento o el juzgado — ceremonias pequeñas y rápidas donde todo el pedido floral es un ramo y dos boutonnières. Estamos a seis minutos y encantados de hacer justo eso, sin mínimo. Una boda en el juzgado merece un ramo tan bien construido como una recepción de cuatrocientos invitados.",
  },
  "mineola-ny:sympathy": {
    en: "Mineola sympathy work often follows a stay at the hospital, and the family is frequently still in and out of the building. In that situation the useful thing is not a large piece at the service but something small that survives being moved between a hospital room, a car and a house. Tell us that is the situation and we will build for it.",
    es: "El trabajo de condolencia en Mineola suele venir después de una estancia hospitalaria, y la familia a menudo sigue entrando y saliendo del edificio. En esa situación lo útil no es una pieza grande en el servicio sino algo pequeño que aguante moverse entre una habitación de hospital, un coche y una casa. Dinos que ese es el caso y lo construimos así.",
  },
  "mineola-ny:birthday": {
    en: "A birthday spent in hospital is the order we get most often from Mineola, and it has rules: no strong scent, nothing tall enough to block a monitor, and a patient room number or it will not get past the desk. Some units decline flowers entirely — intensive care usually does. Ring the ward before you order, and we will build to whatever they tell you.",
    es: "Un cumpleaños pasado en el hospital es el pedido que más nos llega desde Mineola, y tiene reglas: sin perfume fuerte, nada tan alto que tape un monitor, y número de habitación o no pasará de recepción. Algunas unidades no aceptan flores — cuidados intensivos normalmente no. Llama a la planta antes de pedir y lo construimos según lo que te digan.",
  },
  "mineola-ny:anniversary": {
    en: "Six minutes means a Mineola anniversary can be genuinely last-minute — a dozen roses ordered at one o'clock is on the doorstep by three. What we cannot compress is a hundred-stem order or an unusual colour; those need the day regardless of how close you are. Everything else, call us and we will tell you honestly.",
    es: "Seis minutos significan que un aniversario en Mineola puede ser de verdad de último momento — una docena de rosas pedida a la una está en la puerta a las tres. Lo que no podemos comprimir es un pedido de cien tallos o un color inusual; esos necesitan el día, estés donde estés. Para todo lo demás, llámanos y te diremos la verdad.",
  },

  // ---- Williston Park --------------------------------------------------
  "williston-park-ny:wedding": {
    en: "Williston Park is a mile and a half from the studio, which changes what is possible on a wedding morning: we can hold the bouquets in the cooler until an hour before you need them instead of building early and hoping. For a local wedding we will bring the bridal bouquet last, at the time you ask for, rather than dropping everything at eight in the morning.",
    es: "Williston Park está a poco más de dos kilómetros del estudio, lo que cambia lo posible en la mañana de una boda: podemos mantener los ramos en cámara hasta una hora antes de que los necesites en vez de construirlos temprano y confiar. Para una boda local traemos el ramo de novia al final, a la hora que pidas, y no lo dejamos todo a las ocho de la mañana.",
  },
  "williston-park-ny:sympathy": {
    en: "For a Williston Park family we can usually get a piece to a service the same day it is ordered, even late. We are the next village over — if a service was arranged overnight and you have woken up to a morning viewing, call the studio rather than assuming it is too late. It usually is not.",
    es: "Para una familia de Williston Park normalmente podemos llevar una pieza a un servicio el mismo día en que se pide, incluso tarde. Somos el pueblo de al lado — si un servicio se organizó de un día para otro y te has despertado con un velatorio matinal, llama al estudio en vez de dar por hecho que es tarde. Normalmente no lo es.",
  },
  "williston-park-ny:birthday": {
    en: "For Williston Park, pickup is usually the better answer. You will be in the shop in under six minutes, you get to see the bouquet before it goes, and we can adjust it in front of you — which is worth more on a birthday than a delivery fee. Order in the morning and it will be wrapped and waiting.",
    es: "Para Williston Park, recoger en tienda suele ser la mejor respuesta. Estarás en la tienda en menos de seis minutos, verás el ramo antes de que salga y podemos ajustarlo delante de ti — lo cual vale más en un cumpleaños que una tarifa de entrega. Pide por la mañana y estará envuelto y esperando.",
  },
  "williston-park-ny:anniversary": {
    en: "Being this close means we can do the thing that is otherwise impossible: deliver at a specific minute. If you want roses to arrive while you are both at the table, tell us the time and for Williston Park we can actually hold to it. That is a promise we would not make to Port Washington.",
    es: "Estar tan cerca nos permite hacer lo que de otro modo es imposible: entregar a un minuto concreto. Si quieres que las rosas lleguen mientras estáis los dos en la mesa, dinos la hora y para Williston Park sí podemos cumplirla. Esa es una promesa que no haríamos para Port Washington.",
  },
  "carle-place-ny:wedding": {
    en: "A Carle Place wedding usually means a ceremony in one town and a reception in another, with Old Country Road in between. Give us both addresses and both times when you book: we plan the bouquets, the ceremony pieces and the centrepieces as separate deliveries so nothing waits in a warm car while the photographs are being taken.",
    es: "Una boda en Carle Place suele significar ceremonia en un pueblo y recepción en otro, con Old Country Road en medio. Danos las dos direcciones y las dos horas al reservar: planificamos los ramos, las piezas de ceremonia y los centros de mesa como entregas separadas para que nada espere en un auto caliente mientras se toman las fotos.",
  },
  "carle-place-ny:sympathy": {
    en: "For a sympathy order in Carle Place, tell us first where the family is receiving people — the funeral home, the church or the house — because each one takes a different kind of piece. Standing sprays and wreaths belong at the service; a low arrangement or a plant is kinder for a home that will be full of visitors all week.",
    es: "Para un pedido de condolencias en Carle Place, dinos primero dónde recibe la familia — la funeraria, la iglesia o la casa — porque cada lugar pide una pieza distinta. Los sprays de pie y las coronas van al servicio; un arreglo bajo o una planta es más considerado para una casa que estará llena de visitas toda la semana.",
  },
  "carle-place-ny:birthday": {
    en: "Birthday flowers for Carle Place leave on the same run as Mineola and Westbury, so an order placed before the cutoff is normally there that afternoon. If the birthday person works on Old Country Road, send to the workplace with the business name and a contact number — a desk delivery at midday is a better surprise than a doorstep at six.",
    es: "Las flores de cumpleaños para Carle Place salen en el mismo recorrido que Mineola y Westbury, así que un pedido antes de la hora límite normalmente llega esa tarde. Si quien cumple años trabaja en Old Country Road, envía al trabajo con el nombre del negocio y un teléfono — una entrega en el escritorio al mediodía sorprende más que una en la puerta a las seis.",
  },
  "carle-place-ny:anniversary": {
    en: "For an anniversary in Carle Place, decide whether the flowers should be waiting at home or arrive while you are both there, and tell us which. We can deliver earlier in the day so they are on the table when you walk in, or you can collect them from the studio on Willis Avenue and carry them through the door yourself.",
    es: "Para un aniversario en Carle Place, decide si las flores deben estar esperando en casa o llegar cuando estén los dos, y dinos cuál. Podemos entregar más temprano para que estén en la mesa cuando entren, o puedes recogerlas en el taller de Willis Avenue y cruzar la puerta con ellas en la mano.",
  },
  "westbury-ny:wedding": {
    en: "Westbury weddings often bring two families and two traditions to the same room, and the flowers have to speak to both. Tell us what matters at home — a colour, a flower your mother carried, a saint's day — and we build it into the bouquet and the church pieces instead of handing you a standard package.",
    es: "Las bodas en Westbury suelen reunir a dos familias y dos tradiciones en un mismo salón, y las flores tienen que hablarle a las dos. Cuéntanos qué importa en casa — un color, una flor que llevó tu mamá, el día de un santo — y lo incorporamos al ramo y a las piezas de la iglesia en lugar de darte un paquete estándar.",
  },
  "westbury-ny:sympathy": {
    en: "When a family in Westbury is grieving, relatives often order from far away and in a hurry. We take sympathy orders by phone in English or Spanish, write the ribbon or card in the language the family reads, and confirm the service time with you before the piece leaves, so it arrives ahead of the visitation and not after it.",
    es: "Cuando una familia de Westbury está de luto, los parientes suelen pedir desde lejos y con prisa. Tomamos pedidos de condolencias por teléfono en inglés o español, escribimos la cinta o la tarjeta en el idioma que lee la familia y confirmamos contigo la hora del servicio antes de que salga la pieza, para que llegue antes de la velación y no después.",
  },
  "westbury-ny:birthday": {
    en: "For a birthday in Westbury, the card matters as much as the flowers. Dictate the message in whichever language the birthday person grew up with and we will print it exactly that way. Orders placed before the cutoff go out the same afternoon; for a quinceañera or a big family party, call a few days ahead instead.",
    es: "Para un cumpleaños en Westbury, la tarjeta importa tanto como las flores. Dicta el mensaje en el idioma con el que creció quien cumple años y lo imprimimos tal cual. Los pedidos antes de la hora límite salen esa misma tarde; para una quinceañera o una fiesta familiar grande, mejor llama con unos días de anticipación.",
  },
  "westbury-ny:anniversary": {
    en: "An anniversary delivery to Westbury works best with a time window rather than just a date. Tell us when someone will be home, or send to the workplace on Post Avenue or Old Country Road with the business name. Roses are the usual request, but ask what came in that morning — the best stems of the day are rarely the obvious ones.",
    es: "Una entrega de aniversario en Westbury funciona mejor con una franja horaria y no solo una fecha. Dinos cuándo habrá alguien en casa, o envía al trabajo en Post Avenue u Old Country Road con el nombre del negocio. Las rosas son lo habitual, pero pregunta qué llegó esa mañana — los mejores tallos del día rara vez son los obvios.",
  },
  "old-westbury-ny:wedding": {
    en: "Old Westbury weddings are often held on private grounds, which means there is no venue coordinator to receive the flowers. We need one named person on site, the gate arrangements and the exact spot for each piece before the day. Outdoor ceremonies also change the design: stems are chosen for sun and wind, and installed pieces are weighted to stay put.",
    es: "Las bodas en Old Westbury suelen hacerse en terrenos privados, lo que significa que no hay un coordinador del lugar que reciba las flores. Necesitamos una persona concreta en el sitio, el acceso por el portón y el punto exacto de cada pieza antes del día. Las ceremonias al aire libre también cambian el diseño: elegimos tallos que aguanten sol y viento, y las piezas instaladas llevan peso para no moverse.",
  },
  "old-westbury-ny:sympathy": {
    en: "For a sympathy delivery to a home in Old Westbury, access is the thing to settle first. Send us the gate code or the name of whoever is answering the door that week, and we will bring the arrangement up to the house rather than leaving it at the road. A low piece or an orchid plant suits a household that is receiving visitors.",
    es: "Para una entrega de condolencias a una casa en Old Westbury, lo primero es resolver el acceso. Envíanos el código del portón o el nombre de quien abre la puerta esa semana, y llevamos el arreglo hasta la casa en lugar de dejarlo en la calle. Una pieza baja o una orquídea en maceta va bien en un hogar que está recibiendo visitas.",
  },
  "old-westbury-ny:birthday": {
    en: "A birthday order for Old Westbury needs one extra line that other towns do not: how the driver gets in. With a gate code or a contact number we deliver to the front door the same day; if the birthday is on one of the college campuses in the village, give us the building and the recipient's mobile number instead.",
    es: "Un pedido de cumpleaños para Old Westbury necesita un dato extra que otros pueblos no piden: cómo entra el conductor. Con el código del portón o un teléfono de contacto entregamos en la puerta principal el mismo día; si el cumpleaños es en uno de los campus universitarios del pueblo, danos el edificio y el celular de quien recibe.",
  },
  "old-westbury-ny:anniversary": {
    en: "For an anniversary in Old Westbury we would rather plan than rush. Larger arrangements for an entrance hall or a dining table are built to the size of the space, so tell us where the piece will stand and roughly how tall the ceiling is. Order a day or two ahead and we will source the stems for it specifically.",
    es: "Para un aniversario en Old Westbury preferimos planear antes que correr. Los arreglos grandes para un recibidor o una mesa de comedor se construyen a la medida del espacio, así que dinos dónde irá la pieza y más o menos qué altura tiene el techo. Pide con uno o dos días de anticipación y conseguimos los tallos pensando en ella.",
  },
  "greenvale-ny:wedding": {
    en: "For a wedding in or near Greenvale, the question we ask first is where the photographs happen, because that is where the bouquet has to look its best. We deliver personal flowers to wherever the couple is getting ready and take the ceremony and reception pieces straight to the venue, timed so each one is set before guests arrive.",
    es: "Para una boda en Greenvale o cerca, lo primero que preguntamos es dónde se toman las fotos, porque ahí es donde el ramo tiene que verse mejor. Entregamos las flores personales donde la pareja se esté arreglando y llevamos las piezas de ceremonia y recepción directo al lugar, a tiempo para que cada una esté colocada antes de que lleguen los invitados.",
  },
  "greenvale-ny:sympathy": {
    en: "Sympathy flowers for Greenvale travel a short, direct route from our studio, so a piece ordered in the morning can normally be delivered the same day. Tell us the name of the person who has died as well as the family's name — funeral homes file arrangements under the first, and that one detail prevents most misdeliveries.",
    es: "Las flores de condolencias para Greenvale recorren una ruta corta y directa desde nuestro taller, así que una pieza pedida en la mañana normalmente se entrega el mismo día. Dinos el nombre de la persona fallecida además del apellido de la familia — las funerarias registran los arreglos con el primero, y ese solo dato evita la mayoría de las entregas equivocadas.",
  },
  "greenvale-ny:birthday": {
    en: "Greenvale birthdays are often student birthdays, with the university campus just up Northern Boulevard. For a residence hall we need the building name and the student's mobile number, since flowers cannot be left at a locked door. For a home address in Greenvale, an order before the cutoff arrives the same afternoon.",
    es: "Los cumpleaños en Greenvale muchas veces son de estudiantes, con el campus universitario a un paso por Northern Boulevard. Para una residencia necesitamos el nombre del edificio y el celular del estudiante, porque las flores no se pueden dejar en una puerta cerrada. Para una casa en Greenvale, un pedido antes de la hora límite llega esa misma tarde.",
  },
  "greenvale-ny:anniversary": {
    en: "An anniversary in Greenvale often ends at a table on Northern Boulevard or Glen Cove Road. If you would like flowers waiting at the restaurant, call them first to make sure they will accept a delivery, then give us the reservation name and time. Otherwise we deliver to the house earlier in the day.",
    es: "Un aniversario en Greenvale muchas veces termina en una mesa sobre Northern Boulevard o Glen Cove Road. Si quieres que las flores esperen en el restaurante, llámalos primero para confirmar que aceptan la entrega y luego danos el nombre y la hora de la reserva. Si no, entregamos en la casa más temprano ese día.",
  },
  "glen-head-ny:wedding": {
    en: "For a Glen Head wedding we plan the drive as carefully as the design. Bouquets travel upright in water and are finished at the last moment; centrepieces go separately to the reception. Tell us the ceremony time and where the wedding party is dressing, and we work backwards from there so the flowers are never the thing running late.",
    es: "Para una boda en Glen Head planificamos el trayecto con el mismo cuidado que el diseño. Los ramos viajan de pie y en agua, y se terminan a último momento; los centros de mesa van aparte a la recepción. Dinos la hora de la ceremonia y dónde se viste el cortejo, y trabajamos hacia atrás desde ahí para que las flores nunca sean lo que llega tarde.",
  },
  "glen-head-ny:sympathy": {
    en: "When we deliver sympathy flowers to Glen Head, we ask for the service schedule before anything else. A piece for the first evening of visitation has to be there well ahead of the family; one for the house can follow a day or two later, when the first rush of visitors has passed and the gesture is noticed more.",
    es: "Cuando entregamos flores de condolencias en Glen Head, antes que nada pedimos el horario del servicio. Una pieza para la primera noche de velación tiene que estar ahí mucho antes que la familia; una para la casa puede llegar uno o dos días después, cuando ya pasó la primera oleada de visitas y el gesto se nota más.",
  },
  "glen-head-ny:birthday": {
    en: "A birthday order for Glen Head is best placed in the morning. The North Shore run leaves once the day's arrangements are built, and orders in before it goes are delivered that afternoon. Tell us if nobody will be home: we would rather agree a neighbour or a later time with you than leave flowers on a step.",
    es: "Un pedido de cumpleaños para Glen Head conviene hacerlo en la mañana. El recorrido de la costa norte sale cuando los arreglos del día están listos, y los pedidos que entran antes se entregan esa tarde. Avísanos si no habrá nadie en casa: preferimos acordar contigo un vecino o una hora más tarde antes que dejar flores en un escalón.",
  },
  "glen-head-ny:anniversary": {
    en: "For an anniversary in Glen Head, tell us the year you are marking. It changes what we suggest — a first anniversary and a fortieth do not call for the same flowers — and it gives us something true to design around. Order a day ahead if you want a particular rose colour held for you.",
    es: "Para un aniversario en Glen Head, dinos qué año celebran. Cambia lo que sugerimos — un primer aniversario y un cuadragésimo no piden las mismas flores — y nos da algo verdadero sobre lo cual diseñar. Pide con un día de anticipación si quieres que te apartemos un color de rosa en particular.",
  },
  "sea-cliff-ny:wedding": {
    en: "A Sea Cliff wedding usually has the harbour in the background, and wind off the water in the foreground. We design for it: bouquets wired a little more firmly, ceremony pieces weighted, nothing so delicate that an hour outdoors will undo it. Tell us whether the ceremony is on the water side of the village when you book.",
    es: "Una boda en Sea Cliff suele tener el puerto de fondo y el viento del agua en primer plano. Diseñamos para eso: ramos con un poco más de alambre, piezas de ceremonia con peso, nada tan delicado que una hora al aire libre lo deshaga. Al reservar, dinos si la ceremonia es del lado del agua.",
  },
  "sea-cliff-ny:sympathy": {
    en: "For sympathy flowers going to Sea Cliff, a house delivery is often the most appreciated: it is a small village and neighbours tend to gather at the home. We suggest something that needs no arranging on arrival — a finished piece in its own vessel — and we carry it up to the door rather than leaving it at the kerb.",
    es: "Para flores de condolencias que van a Sea Cliff, la entrega en la casa suele ser la más apreciada: es un pueblo pequeño y los vecinos tienden a reunirse en el hogar. Sugerimos algo que no haya que acomodar al llegar — una pieza terminada en su propio recipiente — y la subimos hasta la puerta en lugar de dejarla en la acera.",
  },
  "sea-cliff-ny:birthday": {
    en: "Birthday flowers for Sea Cliff should be ordered early in the day, because it sits at the far end of our North Shore run. Give us a phone number for the recipient: on streets this narrow the driver may need to call from the corner, and a two-minute conversation saves a card left in the door.",
    es: "Las flores de cumpleaños para Sea Cliff conviene pedirlas temprano, porque queda al final de nuestro recorrido de la costa norte. Danos un teléfono de quien recibe: en calles tan angostas el conductor a veces tiene que llamar desde la esquina, y una conversación de dos minutos evita una tarjeta dejada en la puerta.",
  },
  "sea-cliff-ny:anniversary": {
    en: "For an anniversary in Sea Cliff we like to send something with a longer life than a single evening — orchids, or an arrangement built to open over several days. Tell us the date a few days ahead if you can, and we will time the stems so they are at their best on the day itself.",
    es: "Para un aniversario en Sea Cliff nos gusta enviar algo que dure más que una sola noche — orquídeas, o un arreglo pensado para abrir a lo largo de varios días. Si puedes, dinos la fecha con unos días de anticipación y calculamos los tallos para que estén en su mejor momento ese mismo día.",
  },
  "glenwood-landing-ny:wedding": {
    en: "For a wedding in Glenwood Landing the guest list is often small and the setting does much of the work. That suits how we design: fewer pieces, each one made properly. Tell us the number of tables and whether anything stands outdoors by the harbour, and we will quote for exactly that, not for a package.",
    es: "Para una boda en Glenwood Landing la lista de invitados suele ser corta y el lugar hace buena parte del trabajo. Eso va con nuestra forma de diseñar: menos piezas, cada una bien hecha. Dinos cuántas mesas hay y si algo queda al aire libre junto al puerto, y cotizamos exactamente eso, no un paquete.",
  },
  "glenwood-landing-ny:sympathy": {
    en: "Sympathy orders for Glenwood Landing usually go to a home, and usually come from someone who cannot be there. Tell us what you would like the card to say and we will write it by hand; if you are unsure what to send, a white and green arrangement at a moderate size is right for almost every household.",
    es: "Los pedidos de condolencias para Glenwood Landing casi siempre van a una casa, y casi siempre vienen de alguien que no puede estar ahí. Dinos qué quieres que diga la tarjeta y la escribimos a mano; si no sabes qué enviar, un arreglo blanco y verde de tamaño medio es apropiado para casi cualquier hogar.",
  },
  "glenwood-landing-ny:birthday": {
    en: "A birthday delivery to Glenwood Landing goes out with the rest of the North Shore orders, so before the cutoff means the same day. If it is a surprise, say so: we will ring the recipient only to confirm someone is home, without saying who the flowers are from.",
    es: "Una entrega de cumpleaños en Glenwood Landing sale con el resto de los pedidos de la costa norte, así que antes de la hora límite significa el mismo día. Si es sorpresa, dilo: llamamos a quien recibe solo para confirmar que hay alguien en casa, sin decir de parte de quién son las flores. Así la sorpresa sigue intacta.",
  },
  "glenwood-landing-ny:anniversary": {
    en: "For an anniversary in Glenwood Landing, think about where the flowers will live once they arrive. A kitchen table, a mantel and a bedside each want a different shape and height. Tell us the spot and your budget, and we will build to it rather than sending a standard dozen and hoping it fits.",
    es: "Para un aniversario en Glenwood Landing, piensa dónde van a vivir las flores cuando lleguen. Una mesa de cocina, una repisa y una mesa de noche piden cada una otra forma y otra altura. Dinos el lugar y tu presupuesto, y lo construimos a la medida en lugar de enviar una docena estándar y esperar que quepa.",
  },
  "floral-park-ny:wedding": {
    en: "For a Floral Park wedding, the ceremony and the reception are frequently on opposite sides of the county line. We deliver to both, in Nassau and in Queens, on separate timed runs. Give us the church or venue name and its exact address when you book, since several share similar names across the border.",
    es: "Para una boda en Floral Park, la ceremonia y la recepción muchas veces quedan en lados opuestos del límite del condado. Entregamos en ambos, en Nassau y en Queens, en recorridos separados y con hora. Al reservar danos el nombre de la iglesia o del salón y su dirección exacta, porque varios tienen nombres parecidos a uno y otro lado.",
  },
  "floral-park-ny:sympathy": {
    en: "Sympathy flowers for Floral Park often need to cross into Queens for the service and come back to a home in the village afterwards. Tell us both addresses. We can send a standing piece to the funeral home and a smaller arrangement to the family's house on the same order, each with its own card.",
    es: "Las flores de condolencias para Floral Park muchas veces tienen que cruzar a Queens para el servicio y volver después a una casa en el pueblo. Dinos las dos direcciones. Podemos enviar una pieza de pie a la funeraria y un arreglo más pequeño a la casa de la familia en el mismo pedido, cada uno con su tarjeta.",
  },
  "floral-park-ny:birthday": {
    en: "A birthday order for Floral Park should reach us by late morning: it is one of our longer drives and Jericho Turnpike slows in the afternoon. Tell us whether the address is a house or an apartment, and include the bell or unit number — it is the detail most often missing from Floral Park orders.",
    es: "Un pedido de cumpleaños para Floral Park conviene que nos llegue antes del final de la mañana: es uno de nuestros trayectos más largos y Jericho Turnpike se pone lento por la tarde. Dinos si la dirección es casa o apartamento, e incluye el timbre o el número de unidad — es el dato que más falta en los pedidos de Floral Park.",
  },
  "floral-park-ny:anniversary": {
    en: "In a village named for flowers, an anniversary bouquet has something to live up to. For Floral Park we suggest ordering a day ahead so the stems can be chosen for you rather than pulled from what is left at four o'clock. Tell us the colours in the room and we will work with them.",
    es: "En un pueblo que lleva nombre de flores, un ramo de aniversario tiene que estar a la altura. Para Floral Park sugerimos pedir con un día de anticipación para que los tallos se elijan para ti y no salgan de lo que queda a las cuatro de la tarde. Dinos los colores de la habitación y trabajamos con ellos.",
  },
  "elmont-ny:wedding": {
    en: "An Elmont wedding is often a large one, with a full church and a long guest list. Large does not have to mean generic. Give us the number of tables, the colours of the bridal party and the church's rules about aisle and altar flowers, and we will plan pieces that can be moved from ceremony to reception where that makes sense.",
    es: "Una boda en Elmont suele ser grande, con la iglesia llena y una lista larga de invitados. Grande no tiene por qué ser genérico. Danos el número de mesas, los colores del cortejo y las reglas de la iglesia sobre flores en el pasillo y el altar, y planificamos piezas que puedan pasar de la ceremonia a la recepción donde tenga sentido.",
  },
  "elmont-ny:sympathy": {
    en: "For a funeral in Elmont, family members often order together from several places at once. We can coordinate: tell us who else is sending flowers and we will keep the pieces in one palette, label each with its own card, and deliver them together before the first viewing so the room looks considered rather than assembled.",
    es: "Para un funeral en Elmont, los familiares muchas veces piden juntos desde varios lugares a la vez. Podemos coordinar: dinos quién más envía flores y mantenemos las piezas en una misma paleta, marcamos cada una con su tarjeta y las entregamos juntas antes de la primera velación, para que la sala se vea pensada y no improvisada.",
  },
  "elmont-ny:birthday": {
    en: "Birthday flowers for Elmont need the earliest order of any town we serve by name, because of the distance. Order in the morning for the same day, or the evening before to be safe. Include a phone number for the recipient — if nobody answers the door, the driver will call before deciding what to do.",
    es: "Las flores de cumpleaños para Elmont necesitan el pedido más temprano de todos los pueblos que atendemos por nombre, por la distancia. Pide en la mañana para el mismo día, o la noche anterior para ir a lo seguro. Incluye un teléfono de quien recibe — si nadie abre la puerta, el conductor llama antes de decidir qué hacer.",
  },
  "elmont-ny:anniversary": {
    en: "For an anniversary in Elmont, book the delivery for the morning even if the dinner is at night. The flowers will have the whole day to be enjoyed, and you avoid the evening traffic on Hempstead Turnpike altogether. Tell us the message for the card when you order, so there is nothing left to chase later.",
    es: "Para un aniversario en Elmont, pide la entrega para la mañana aunque la cena sea de noche. Las flores tendrán todo el día para disfrutarse, y evitas por completo el tráfico de la tarde en Hempstead Turnpike. Dinos el mensaje de la tarjeta al pedir, para que no quede nada pendiente después.",
  },
  "albertson-ny:valentines": {
    en: "Valentine's Day in Albertson has one advantage no other town gets: the studio is right here on Willis Avenue. If the delivery slots fill up — and on February 14 they do — you can still order ahead, choose pickup and collect the roses yourself on the way home, which is often the surest way to have them in hand at the right moment.",
    es: "San Valentín en Albertson tiene una ventaja que ningún otro pueblo tiene: el taller está aquí mismo, en Willis Avenue. Si los cupos de entrega se llenan — y el 14 de febrero se llenan — igual puedes pedir con anticipación, elegir recoger en tienda y pasar por las rosas camino a casa, que suele ser la forma más segura de tenerlas en la mano en el momento justo.",
  },
  "roslyn-ny:valentines": {
    en: "Roslyn is our shortest run north, straight up Willis Avenue, so Valentine's orders for Roslyn go out on the first trips of the day. Order for February 13 or for the morning of the 14th and the flowers are there before dinner plans begin; a restaurant delivery in the village needs the reservation name and the restaurant's agreement first.",
    es: "Roslyn es nuestro recorrido más corto hacia el norte, derecho por Willis Avenue, así que los pedidos de San Valentín para Roslyn salen en los primeros viajes del día. Pide para el 13 de febrero o para la mañana del 14 y las flores llegan antes de que empiecen los planes de cena; una entrega en un restaurante del pueblo necesita primero el nombre de la reserva y el visto bueno del restaurante.",
  },
  "manhasset-ny:valentines": {
    en: "For Valentine's Day in Manhasset, the afternoon is the problem: Northern Boulevard is slow on an ordinary weekday and slower on February 14. We schedule Manhasset deliveries for the morning and early afternoon, so ask for a morning window, and if the flowers are going to a workplace, send them on a working day before lunch rather than hoping for a five o'clock doorstep.",
    es: "Para San Valentín en Manhasset, el problema es la tarde: Northern Boulevard va lento un día cualquiera y más lento el 14 de febrero. Programamos las entregas de Manhasset para la mañana y las primeras horas de la tarde, así que pide una franja en la mañana, y si las flores van a un trabajo, envíalas un día laboral antes del almuerzo en lugar de esperar una entrega en la puerta a las cinco.",
  },
  "great-neck-ny:valentines": {
    en: "Valentine's deliveries to Great Neck depend on the building as much as the address. Many go to apartments with a doorman or to villages with their own gate rules, and on February 14 a driver cannot wait. Tell us the village, the building name and whether the front desk will accept flowers, and the roses go up instead of coming back.",
    es: "Las entregas de San Valentín en Great Neck dependen del edificio tanto como de la dirección. Muchas van a apartamentos con portero o a pueblos con sus propias reglas de acceso, y el 14 de febrero un conductor no puede esperar. Dinos el pueblo, el nombre del edificio y si la recepción recibe flores, y las rosas suben en lugar de regresar.",
  },
  "port-washington-ny:valentines": {
    en: "Port Washington is a long run out a peninsula with one road in, so on Valentine's Day we send a single early trip rather than several late ones. Order Port Washington flowers a few days ahead and ask for February 13 if you can: the roses will be fully open on the 14th and nobody is watching the clock.",
    es: "Port Washington es un recorrido largo por una península con una sola vía de entrada, así que en San Valentín enviamos un solo viaje temprano en lugar de varios tardíos. Pide las flores para Port Washington con unos días de anticipación y, si puedes, para el 13 de febrero: las rosas estarán completamente abiertas el 14 y nadie estará mirando el reloj.",
  },
  "garden-city-ny:valentines": {
    en: "Many Valentine's flowers for Garden City go to an office, where staffed front desks take deliveries all afternoon — on a working day. In a year when February 14 is a weekend, send office flowers the Friday before, with the company name, the floor and a mobile number for the recipient. For a home in Garden City, tell us when someone will be in, since February is no weather for a doorstep.",
    es: "Muchas flores de San Valentín para Garden City van a una oficina, donde las recepciones atendidas reciben entregas toda la tarde — en día laboral. En un año en que el 14 de febrero cae en fin de semana, envía las flores de oficina el viernes anterior, con el nombre de la empresa, el piso y un celular de quien recibe. Para una casa en Garden City, dinos cuándo habrá alguien, porque febrero no es clima para dejar flores en la puerta.",
  },
  "mineola-ny:valentines": {
    en: "Valentine's Day in Mineola means the courthouse offices and the hospital as often as a home. For an office, send on a working day, and the department and a phone number get the flowers past security. For a patient or a nurse at the hospital, ask us for something low and lightly scented, and check first that the unit accepts flowers at all.",
    es: "San Valentín en Mineola significa las oficinas del juzgado y el hospital con tanta frecuencia como una casa. Para una oficina, envía en día laboral, y el departamento y un teléfono hacen que las flores pasen seguridad. Para un paciente o una enfermera del hospital, pídenos algo bajo y de poco perfume, y confirma primero que la unidad acepte flores.",
  },
  "williston-park-ny:valentines": {
    en: "Williston Park is close enough that Valentine's Day here is mostly a pickup day: customers order ahead and stop at the studio on the way home. If you would rather we deliver, book it early in the week, because the nearby addresses are the ones people leave to the last minute and the afternoon run fills first.",
    es: "Williston Park queda tan cerca que San Valentín aquí es sobre todo un día de recoger en tienda: los clientes piden antes y pasan por el taller camino a casa. Si prefieres que entreguemos, resérvalo a comienzos de la semana, porque las direcciones cercanas son las que la gente deja para última hora y el recorrido de la tarde es el primero en llenarse.",
  },
  "carle-place-ny:valentines": {
    en: "For Valentine's Day in Carle Place, think about where the person will actually be on February 14. On a weekday, many of our Carle Place orders go to a shop or office on Old Country Road, where someone is always there to receive them; on a weekend, a home delivery with a time window works better than a guess.",
    es: "Para San Valentín en Carle Place, piensa dónde va a estar realmente la persona el 14 de febrero. Entre semana, muchos de nuestros pedidos para Carle Place van a un negocio u oficina en Old Country Road, donde siempre hay alguien que los reciba; en fin de semana, una entrega en casa con franja horaria funciona mejor que adivinar.",
  },
  "westbury-ny:valentines": {
    en: "In Westbury, Valentine's Day is el Día del Amor y la Amistad for many families, and flowers go to mothers, sisters and friends as well as partners. Tell us who they are for and dictate the card in Spanish or English; we will write it as you say it and suggest colours beyond red where red is not the point.",
    es: "En Westbury, San Valentín es el Día del Amor y la Amistad para muchas familias, y las flores van a mamás, hermanas y amigas además de la pareja. Dinos para quién son y dicta la tarjeta en español o en inglés; la escribimos como la dices y sugerimos colores más allá del rojo cuando el rojo no es lo importante.",
  },
  "old-westbury-ny:valentines": {
    en: "A Valentine's delivery to Old Westbury fails for one reason only: the gate. On February 14 the driver has a full route and cannot wait at an intercom. Send the gate code or a number that will be answered, tell us whether staff may receive the flowers, and we will bring them to the house rather than turn back.",
    es: "Una entrega de San Valentín en Old Westbury falla por una sola razón: el portón. El 14 de febrero el conductor lleva la ruta llena y no puede esperar frente a un intercomunicador. Envía el código del portón o un teléfono que contesten, dinos si el personal puede recibir las flores, y las llevamos hasta la casa en lugar de devolvernos.",
  },
  "greenvale-ny:valentines": {
    en: "Valentine's Day in Greenvale is partly a campus day: a good share of the orders are for students nearby. For a residence hall we need the building and the student's mobile number, and we will call when the driver is outside. For a home in Greenvale, a morning delivery keeps the flowers out of the February cold.",
    es: "San Valentín en Greenvale es en parte un día de campus: buena parte de los pedidos son para estudiantes de la zona. Para una residencia necesitamos el edificio y el celular del estudiante, y llamamos cuando el conductor esté afuera. Para una casa en Greenvale, una entrega en la mañana mantiene las flores lejos del frío de febrero.",
  },
  "glen-head-ny:valentines": {
    en: "Glen Head sits on our North Shore run, which leaves once on a busy day rather than several times. For Valentine's Day that means ordering Glen Head flowers before the 14th itself. Ask for delivery on February 13 and they will be on the table when the day starts, not arriving somewhere in the middle of it.",
    es: "Glen Head está en nuestro recorrido de la costa norte, que en un día de mucho trabajo sale una vez y no varias. Para San Valentín eso significa pedir las flores de Glen Head antes del propio 14. Pide la entrega para el 13 de febrero y estarán en la mesa cuando empiece el día, en lugar de llegar a mitad de él.",
  },
  "sea-cliff-ny:valentines": {
    en: "Sea Cliff in February means steep streets and, some years, ice on them. For Valentine's Day we wrap every Sea Cliff arrangement against the cold and carry it up the steps by hand, so it helps to know which door to use. Order early, since Sea Cliff is the far end of the route and the last stop to be added.",
    es: "Sea Cliff en febrero significa calles empinadas y, algunos años, hielo en ellas. Para San Valentín envolvemos cada arreglo de Sea Cliff contra el frío y lo subimos a mano por los escalones, así que ayuda saber qué puerta usar. Pide temprano, porque Sea Cliff es el extremo de la ruta y la última parada que se agrega.",
  },
  "glenwood-landing-ny:valentines": {
    en: "For Valentine's Day in Glenwood Landing, the detail that matters is being found. House numbers are hard to read from the road and it is dark early in February. Give us a description of the house and a phone number, and tell us whether it is a surprise, so the driver knows whether to call the recipient or you.",
    es: "Para San Valentín en Glenwood Landing, el detalle que importa es que nos encuentren. Los números de las casas cuestan de leer desde la calle y en febrero oscurece temprano. Danos una descripción de la casa y un teléfono, y dinos si es sorpresa, para que el conductor sepa si llamar a quien recibe o a ti.",
  },
  "floral-park-ny:valentines": {
    en: "In Floral Park, check the street name twice before a Valentine's order goes in: Tulip, Carnation, Violet and the rest are easy to mix up when you are ordering in a hurry. Apartment and bell numbers matter too. With those right, flowers ordered for the morning of February 14 arrive while the day is still young.",
    es: "En Floral Park, revisa dos veces el nombre de la calle antes de hacer un pedido de San Valentín: Tulip, Carnation, Violet y las demás se confunden fácil cuando uno pide con prisa. El número de apartamento y de timbre también importa. Con eso bien, las flores pedidas para la mañana del 14 de febrero llegan cuando el día apenas empieza.",
  },
  "elmont-ny:valentines": {
    en: "Elmont is our longest drive, and on Valentine's Day distance is what decides the schedule. We take Elmont orders for a morning run only, so please order by the day before. If there is an event at the arena that evening, Hempstead Turnpike will be at a standstill by late afternoon — one more reason to have the flowers there early.",
    es: "Elmont es nuestro trayecto más largo, y en San Valentín la distancia es la que decide el horario. Tomamos pedidos de Elmont solo para un recorrido en la mañana, así que por favor pide a más tardar el día anterior. Si hay evento en la arena esa noche, Hempstead Turnpike estará detenida al final de la tarde — una razón más para que las flores lleguen temprano.",
  },
};

export const getIntersection = (citySlug: string, occasionSlug: string) =>
  LOCAL_INTERSECTIONS[`${citySlug}:${occasionSlug}`];
