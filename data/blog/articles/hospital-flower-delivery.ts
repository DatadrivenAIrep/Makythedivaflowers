import { type BlogArticle, cta, h2, list, p, products, qa, tip } from "../types";

export const hospitalFlowerDelivery: BlogArticle = {
  slug: "sending-flowers-to-a-hospital-on-long-island",
  category: "local",
  title: {
    en: "Sending flowers to a hospital on Long Island: what to know first",
    es: "Enviar flores a un hospital en Long Island: lo que debes saber antes",
  },
  seoTitle: {
    en: "Sending Flowers to a Hospital on Long Island: What to Know",
    es: "Enviar flores a un hospital en Long Island: qué saber",
  },
  description: {
    en: "Which hospital units accept flowers, the details a florist needs, the best get-well flowers for a hospital room and when to send to the home instead.",
    es: "Qué áreas de un hospital reciben flores, los datos que necesita tu floristería, las mejores flores para el cuarto y cuándo enviarlas a casa.",
  },
  date: "2026-12-07",
  readingMinutes: 4,
  coverProduct: "pure-sunshine",
  body: [
    p(
      "A hospital room is beige, loud and boring. Flowers change that — when they are allowed in. Two phone calls' worth of information before you order will save you a failed delivery.",
      "Un cuarto de hospital es beige, ruidoso y aburrido. Las flores cambian eso — cuando las dejan entrar. La información de un par de llamadas antes de pedir te ahorra una entrega fallida.",
    ),
    h2("First: are flowers allowed on that unit?", "Primero: ¿se permiten flores en esa área?"),
    p(
      "Most general medical, surgical and maternity floors welcome flowers. Many **intensive care, oncology, transplant and burn units do not**, because of infection and allergy concerns, and some units restrict latex balloons. Policies differ from hospital to hospital and floor to floor, so call the hospital's main number or ask the family before you order.",
      "La mayoría de los pisos de medicina general, cirugía y maternidad reciben flores. Muchas unidades de **cuidados intensivos, oncología, trasplantes y quemados no**, por riesgo de infección y alergias, y algunas áreas restringen los globos de látex. Las políticas cambian de un hospital a otro y de un piso a otro, así que llama al número principal del hospital o pregunta a la familia antes de pedir.",
    ),
    h2("Hospitals near our studio", "Hospitales cerca de nuestro taller"),
    p(
      "From Albertson we are a short drive from the main hospitals of central Nassau County, including:",
      "Desde Albertson estamos a poca distancia de los principales hospitales del centro de Nassau County, entre ellos:",
    ),
    list([
      ["**St. Francis Hospital & Heart Center** — Roslyn", "**St. Francis Hospital & Heart Center** — Roslyn"],
      ["**North Shore University Hospital** — Manhasset", "**North Shore University Hospital** — Manhasset"],
      ["**NYU Langone Hospital—Long Island** — Mineola", "**NYU Langone Hospital—Long Island** — Mineola"],
      ["**Long Island Jewish Medical Center and Cohen Children's Medical Center** — New Hyde Park", "**Long Island Jewish Medical Center y Cohen Children's Medical Center** — New Hyde Park"],
      ["**Glen Cove Hospital** — Glen Cove", "**Glen Cove Hospital** — Glen Cove"],
    ]),
    tip(
      ["What we need to deliver to a hospital", "Lo que necesitamos para entregar en un hospital"],
      [
        "The patient's full name exactly as they were admitted, the hospital and — if you have it — the unit and room number. Add your own mobile number: if the patient was moved or discharged, we can reach you and redirect the flowers.",
        "El nombre completo del paciente tal como fue admitido, el hospital y — si lo tienes — el área y el número de cuarto. Agrega tu propio celular: si al paciente lo cambiaron de cuarto o le dieron de alta, podemos avisarte y redirigir las flores.",
      ],
    ),
    h2("The best flowers for a hospital room", "Las mejores flores para un cuarto de hospital"),
    list([
      [
        "**Compact, in a vase or container.** Bedside tables are small, and nobody on the floor has time to find a vase. Wrapped bouquets are for home.",
        "**Compactas, en florero o recipiente.** Las mesas de noche son pequeñas, y nadie en el piso tiene tiempo de buscar un florero. Los ramos envueltos son para la casa.",
      ],
      [
        "**Low fragrance.** Skip strongly scented lilies, hyacinths and stock in a shared or small room. Roses, gerberas, sunflowers, tulips and orchids are gentle.",
        "**Poca fragancia.** Evita lirios, jacintos y alhelíes de olor intenso en un cuarto pequeño o compartido. Las rosas, gerberas, girasoles, tulipanes y orquídeas son suaves.",
      ],
      [
        "**Bright colors.** Yellow, orange, pink. A hospital room has enough white.",
        "**Colores vivos.** Amarillo, naranja, rosado. Un cuarto de hospital ya tiene suficiente blanco.",
      ],
      [
        "**Low pollen.** For allergies, choose flowers that do not shed pollen: roses, orchids, tulips and hydrangea are good options.",
        "**Poco polen.** Para alergias, elige flores que no suelten polen: las rosas, las orquídeas, los tulipanes y las hortensias son buenas opciones.",
      ],
      [
        "**For a new baby:** soft colors for the room, and something for the mother — she did the work.",
        "**Para un bebé recién nacido:** colores suaves para el cuarto, y algo para la mamá — ella hizo el trabajo.",
      ],
    ]),
    products(
      ["Bright, compact get-well arrangements", "Arreglos compactos y alegres para desear pronta recuperación"],
      ["pure-sunshine", "sunny-side-up", "sunday-morning", "golden-hour"],
    ),
    h2("When to send to the home instead", "Cuándo es mejor enviarlas a la casa"),
    p(
      "Hospital stays are short now. If the patient is going home within a day or two, or is in a unit that does not accept flowers, send the arrangement to the house for the day they arrive. Nobody has to carry it to the car, and it is there for the long, quiet part of getting better. A plant or an orchid is a good choice for a longer recovery.",
      "Las estadías en el hospital ahora son cortas. Si al paciente le dan de alta en uno o dos días, o está en un área que no recibe flores, envía el arreglo a la casa para el día en que llegue. Nadie tiene que cargarlo hasta el carro, y ahí estará durante la parte larga y silenciosa de mejorarse. Una planta o una orquídea es buena opción para una recuperación más larga.",
    ),
    cta(
      [
        "Order before {cutoff} for same-day delivery to hospitals and homes across Nassau County, or call [{phone}](tel:phone) and we will help you choose.",
        "Pide antes de las {cutoff} para entrega el mismo día en hospitales y casas de todo Nassau County, o llama al [{phone}](tel:phone) y te ayudamos a elegir.",
      ],
      ["See get-well flowers", "Ver flores para desear pronta recuperación"],
      "/ocasiones/get-well",
    ),
  ],
  faq: [
    qa(
      ["Can I send flowers to someone in the ICU?", "¿Puedo enviar flores a alguien en cuidados intensivos?"],
      [
        "Usually not. Most intensive care units do not allow flowers or plants. Send a card now and flowers to the home, or to the regular room once the patient is moved.",
        "Normalmente no. La mayoría de las unidades de cuidados intensivos no permiten flores ni plantas. Envía una tarjeta ahora y las flores a la casa, o al cuarto regular cuando trasladen al paciente.",
      ],
    ),
    qa(
      ["What happens if the patient has already been discharged?", "¿Qué pasa si al paciente ya le dieron de alta?"],
      [
        "We contact you and, with your OK, redirect the flowers to the patient's home. That is why your own phone number on the order matters.",
        "Te contactamos y, con tu aprobación, redirigimos las flores a la casa del paciente. Por eso importa que tu propio teléfono esté en el pedido.",
      ],
    ),
    qa(
      ["Can you deliver directly to the patient's room?", "¿Pueden entregar directamente en el cuarto del paciente?"],
      [
        "It depends on the hospital. Some let drivers go up to the floor; many ask that deliveries be left at the front desk or with volunteers who bring them to the room. Either way, the full name and room number make sure it arrives.",
        "Depende del hospital. Algunos dejan subir a los conductores al piso; muchos piden dejar las entregas en recepción o con voluntarios que las llevan al cuarto. En cualquier caso, el nombre completo y el número de cuarto aseguran que llegue.",
      ],
    ),
  ],
};
