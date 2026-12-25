import { type BlogArticle, cta, h2, list, p, products, qa, tip } from "../types";

export const petSafeFlowers: BlogArticle = {
  slug: "pet-safe-flowers-for-cats-and-dogs",
  category: "care",
  title: {
    en: "Pet-safe flowers: what to send to a home with cats or dogs",
    es: "Flores seguras para mascotas: qué enviar a una casa con gatos o perros",
  },
  seoTitle: {
    en: "Pet-Safe Flowers for Cats and Dogs: Safe and Toxic Flowers",
    es: "Flores seguras para gatos y perros: cuáles no son tóxicas",
  },
  description: {
    en: "Which flowers are safe around cats and dogs, which to avoid — lilies above all — and how to order a pet-friendly bouquet from a florist.",
    es: "Qué flores son seguras cerca de gatos y perros, cuáles evitar — sobre todo los lirios — y cómo pedir un ramo apto para mascotas a tu floristería.",
  },
  date: "2026-12-07",
  readingMinutes: 4,
  coverProduct: "sunflower-parade",
  body: [
    p(
      "If the person you are sending flowers to has a cat that chews everything or a dog that drinks from any bowl it finds, it is worth thirty seconds of thought. Most popular flowers are harmless. A few are not, and one of them is genuinely dangerous.",
      "Si la persona a quien le envías flores tiene un gato que muerde todo o un perro que toma agua de cualquier recipiente, vale la pena pensarlo treinta segundos. La mayoría de las flores populares son inofensivas. Unas pocas no lo son, y una de ellas es realmente peligrosa.",
    ),
    h2("The one to remember: lilies and cats", "La que hay que recordar: los lirios y los gatos"),
    p(
      "True lilies (Lilium — Easter, stargazer, Asiatic, Oriental and tiger lilies) and daylilies are **highly toxic to cats**. Every part of the plant is dangerous: petals, leaves, pollen, even the water in the vase. A cat that brushes against the pollen and grooms it off can suffer kidney failure. If a home has a cat, send a bouquet with no lilies at all. Lilies do not affect dogs the same way, though they can upset a dog's stomach.",
      "Los lirios verdaderos (Lilium — de Pascua, stargazer, asiáticos, orientales y tigre) y los lirios de día son **muy tóxicos para los gatos**. Todas las partes de la planta son peligrosas: pétalos, hojas, polen, incluso el agua del florero. Un gato que se roza con el polen y luego se lame puede sufrir una falla renal. Si en la casa hay un gato, envía un ramo sin ningún lirio. A los perros los lirios no los afectan igual, aunque pueden causarles malestar estomacal.",
    ),
    h2("Flowers generally considered safe for cats and dogs", "Flores que se consideran seguras para gatos y perros"),
    p(
      "These are listed as non-toxic to cats and dogs by the ASPCA. \"Non-toxic\" does not mean \"food\" — any plant can cause mild stomach upset if a pet eats enough of it.",
      "Estas aparecen como no tóxicas para gatos y perros en la lista de la ASPCA. «No tóxica» no quiere decir «comida» — cualquier planta puede causar un malestar estomacal leve si la mascota come suficiente.",
    ),
    list([
      ["**Roses** — the only hazard is the thorns.", "**Rosas** — el único riesgo son las espinas."],
      ["**Sunflowers**", "**Girasoles**"],
      ["**Gerbera daisies**", "**Gerberas**"],
      ["**Snapdragons**", "**Bocas de dragón**"],
      ["**Phalaenopsis orchids** — a safe plant gift, too.", "**Orquídeas phalaenopsis** — también una planta segura para regalar."],
      ["**Freesia**", "**Fresias**"],
      ["**Zinnias and asters**", "**Zinnias y ásteres**"],
    ]),
    h2("Flowers and plants to avoid or keep out of reach", "Flores y plantas que conviene evitar o dejar fuera de su alcance"),
    list([
      ["**Lilies and daylilies** — dangerous for cats, as above.", "**Lirios y lirios de día** — peligrosos para los gatos, como explicamos arriba."],
      ["**Tulips, daffodils and hyacinths** — the bulbs are the most toxic part, but the flowers can also cause vomiting and drooling.", "**Tulipanes, narcisos y jacintos** — el bulbo es la parte más tóxica, pero las flores también pueden causar vómito y babeo."],
      ["**Amaryllis**", "**Amarilis**"],
      ["**Hydrangea**", "**Hortensias**"],
      ["**Chrysanthemums and daisies**", "**Crisantemos y margaritas**"],
      ["**Carnations and baby's breath** — mild stomach upset.", "**Claveles y gipsófila (baby's breath)** — malestar estomacal leve."],
      ["**Azalea, oleander and sago palm** — seriously toxic; more common as plants than in bouquets.", "**Azalea, adelfa y palma sagú** — de toxicidad seria; más comunes como plantas que en ramos."],
    ]),
    tip(
      ["How to order a pet-friendly bouquet", "Cómo pedir un ramo apto para mascotas"],
      [
        "Tell us \"there is a cat in the house\" or \"pet-friendly, please\" when you order by phone or text, or message us right after ordering online. We will build the design without lilies and other risky stems and substitute flowers of the same color and value.",
        "Dinos «hay un gato en la casa» o «apto para mascotas, por favor» al pedir por teléfono o por mensaje, o escríbenos apenas hagas el pedido en línea. Armamos el diseño sin lirios ni otros tallos de riesgo y los reemplazamos por flores del mismo color y valor.",
      ],
    ),
    products(
      ["Good starting points — ask us to keep them pet-friendly", "Buenos puntos de partida — pídenos que sean aptos para mascotas"],
      ["sunflower-parade", "wrapped-roses-colored", "phalaenopsis-orchid", "sunny-garden"],
    ),
    h2("If your pet eats part of a bouquet", "Si tu mascota se come parte de un ramo"),
    p(
      "Take the plant away, note what it was and call your veterinarian or the ASPCA Animal Poison Control Center at (888) 426-4435 (a consultation fee may apply). With cats and lilies, do not wait for symptoms: early treatment makes all the difference.",
      "Retira la planta, anota qué era y llama a tu veterinario o al Centro de Control de Envenenamiento Animal de la ASPCA al (888) 426-4435 (puede tener un costo por consulta). Con gatos y lirios, no esperes a ver síntomas: el tratamiento temprano hace toda la diferencia.",
    ),
    cta(
      [
        "Every arrangement is made to order, so making it pet-friendly is easy — just say so.",
        "Cada arreglo se hace por encargo, así que hacerlo apto para mascotas es fácil — solo dínoslo.",
      ],
      ["Shop arrangements", "Ver arreglos"],
      "/shop/arrangements",
    ),
  ],
  faq: [
    qa(
      ["Are roses safe for cats and dogs?", "¿Las rosas son seguras para gatos y perros?"],
      [
        "Yes. Roses are non-toxic to cats and dogs. The only risks are thorns and the mild stomach upset any plant can cause if eaten in quantity.",
        "Sí. Las rosas no son tóxicas para gatos ni perros. Los únicos riesgos son las espinas y el malestar estomacal leve que cualquier planta puede causar si se come en cantidad.",
      ],
    ),
    qa(
      ["Are orchids safe for pets?", "¿Las orquídeas son seguras para las mascotas?"],
      [
        "Phalaenopsis orchids, the most common gift orchid, are non-toxic to cats and dogs, which makes them one of the safest plant gifts for a home with pets.",
        "Las orquídeas phalaenopsis, las más comunes para regalar, no son tóxicas para gatos ni perros, lo que las hace uno de los regalos de planta más seguros para una casa con mascotas.",
      ],
    ),
    qa(
      ["Is flower food in the vase water dangerous for pets?", "¿El alimento para flores en el agua del florero es peligroso para las mascotas?"],
      [
        "In the diluted amount in a vase it is unlikely to cause more than mild stomach upset, but pets should not drink vase water. Place arrangements where they cannot reach, and change the water often.",
        "En la cantidad diluida de un florero es poco probable que cause más que un malestar estomacal leve, pero las mascotas no deberían tomar el agua del florero. Pon los arreglos donde no alcancen y cambia el agua con frecuencia.",
      ],
    ),
  ],
};
