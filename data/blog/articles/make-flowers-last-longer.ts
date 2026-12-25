import { type BlogArticle, cta, h2, list, p, products, qa, tip } from "../types";

export const makeFlowersLastLonger: BlogArticle = {
  slug: "how-to-make-fresh-flowers-last-longer",
  category: "care",
  title: {
    en: "How to make fresh flowers last longer: 8 florist habits",
    es: "Cómo hacer que las flores frescas duren más: 8 hábitos de florista",
  },
  seoTitle: {
    en: "How to Keep Flowers Fresh Longer: 8 Florist Tips That Work",
    es: "Cómo hacer que las flores duren más: 8 trucos de florista",
  },
  description: {
    en: "Keep cut flowers fresh for a week or more: the 8 things florists do — clean water, a fresh cut, the right spot — and the myths that don't help.",
    es: "Haz que tus flores duren una semana o más: los 8 hábitos de florista — agua limpia, corte fresco, buen lugar — y los mitos que no ayudan.",
  },
  date: "2026-12-07",
  readingMinutes: 5,
  coverProduct: "wildflower-meadow",
  body: [
    p(
      "Most bouquets don't die of old age. They die of dirty water, a sealed stem or a sunny windowsill. The good news is that the habits that add days to an arrangement take about two minutes, and you already own everything you need.",
      "La mayoría de los ramos no mueren de viejos. Mueren por agua sucia, un tallo sellado o una ventana con sol. La buena noticia es que los hábitos que le suman días a un arreglo toman unos dos minutos, y ya tienes en casa todo lo necesario.",
    ),
    h2("The first ten minutes at home", "Los primeros diez minutos en casa"),
    list(
      [
        [
          "**Start with a truly clean vase.** Wash it with soap and hot water. Bacteria left from the last bouquet is the number one reason stems clog and droop.",
          "**Empieza con un florero limpio de verdad.** Lávalo con jabón y agua caliente. Las bacterias del ramo anterior son la razón principal por la que los tallos se tapan y se caen.",
        ],
        [
          "**Cut every stem again.** Take off about an inch at an angle with sharp scissors or a knife. A stem seals itself within minutes out of water; a fresh cut reopens it.",
          "**Vuelve a cortar cada tallo.** Quita unos dos centímetros en diagonal con tijeras afiladas o un cuchillo. Un tallo se sella en minutos fuera del agua; un corte fresco lo vuelve a abrir.",
        ],
        [
          "**Strip the leaves below the waterline.** Leaves under water rot fast and turn the vase into soup.",
          "**Quita las hojas que queden bajo el agua.** Las hojas sumergidas se pudren rápido y convierten el florero en caldo.",
        ],
        [
          "**Use the flower food packet.** It is sugar to feed the bloom, an acidifier to help water travel up the stem and a mild biocide to slow bacteria. Mix it in the amount of water the packet says.",
          "**Usa el sobre de alimento para flores.** Trae azúcar para alimentar la flor, un acidificante que ayuda al agua a subir por el tallo y un biocida suave que frena las bacterias. Mézclalo en la cantidad de agua que indica el sobre.",
        ],
      ],
      true,
    ),
    h2("Every two days", "Cada dos días"),
    list(
      [
        [
          "**Change the water completely** — don't just top it off. If it looks cloudy, it is already late.",
          "**Cambia el agua por completo** — no la rellenes solamente. Si se ve turbia, ya vas tarde.",
        ],
        [
          "**Recut the stems** a little each time you change the water.",
          "**Recorta los tallos** un poco cada vez que cambies el agua.",
        ],
        [
          "**Remove what is fading.** One wilted flower releases ethylene, the gas that tells its neighbors to age faster.",
          "**Retira lo que se va marchitando.** Una flor marchita libera etileno, el gas que les dice a sus vecinas que envejezcan más rápido.",
        ],
        [
          "**Keep the arrangement cool.** Away from direct sun, radiators, the top of the TV and the fruit bowl — ripening fruit gives off ethylene too.",
          "**Mantén el arreglo fresco.** Lejos del sol directo, la calefacción, la parte de arriba del televisor y el frutero — la fruta que madura también suelta etileno.",
        ],
      ],
      true,
    ),
    tip(
      ["If your arrangement came in floral foam", "Si tu arreglo vino en espuma floral"],
      [
        "Don't pull the stems out — they won't go back in the same way. Add fresh water to the container every day so the foam never dries out; once foam dries, it stops giving water back.",
        "No saques los tallos — no vuelven a entrar igual. Agrega agua fresca al recipiente todos los días para que la espuma nunca se seque; cuando se seca, deja de devolver agua.",
      ],
    ),
    h2("Myths that don't help", "Mitos que no ayudan"),
    p(
      "A penny in the vase, an aspirin, a splash of soda: none of them does what the flower food packet already does better. A few drops of bleach can slow bacteria, but it is easy to overdo. Clean water changed often beats every home remedy.",
      "Una moneda en el florero, una aspirina, un chorrito de gaseosa: ninguno hace lo que el sobre de alimento ya hace mejor. Unas gotas de cloro pueden frenar las bacterias, pero es fácil pasarse. Agua limpia cambiada con frecuencia le gana a cualquier remedio casero.",
    ),
    h2("How long should flowers last?", "¿Cuánto deberían durar las flores?"),
    p(
      "It depends on the flower. With good care, chrysanthemums, carnations and alstroemeria often go two weeks. Roses, lilies and sunflowers usually give you five to ten days. Tulips, dahlias and hydrangeas are shorter-lived and thirstier — check their water daily. Tropical flowers are the marathon runners; we wrote a [guide to exotic flowers](/blog/exotic-tropical-flowers-guide) for them.",
      "Depende de la flor. Con buen cuidado, los crisantemos, claveles y alstroemerias suelen llegar a dos semanas. Las rosas, lirios y girasoles normalmente dan de cinco a diez días. Los tulipanes, dalias y hortensias duran menos y toman más agua — revísalos a diario. Las flores tropicales son las maratonistas; para ellas escribimos una [guía de flores exóticas](/blog/exotic-tropical-flowers-guide).",
    ),
    products(
      ["Mixed bouquets that reward good care", "Ramos mixtos que agradecen un buen cuidado"],
      ["wildflower-meadow", "sunburst-garden", "cottage-garden-charm", "farmhouse-fresh"],
    ),
    cta(
      [
        "Every order from our Albertson studio leaves with flower food and is built the same day it is delivered.",
        "Cada pedido de nuestro taller en Albertson sale con alimento para flores y se arma el mismo día en que se entrega.",
      ],
      ["Shop bouquets", "Ver ramos"],
      "/shop/bouquets",
    ),
  ],
  faq: [
    qa(
      ["Should I put flowers in the fridge overnight?", "¿Debo guardar las flores en el refrigerador por la noche?"],
      [
        "It helps if you have room and no fruit in there: florists store flowers cold for a reason. Keep them away from fruit and vegetables, which release ethylene, and from the back wall where they can freeze.",
        "Ayuda si tienes espacio y no hay fruta: los floristas guardan las flores en frío por algo. Mantenlas lejos de frutas y verduras, que liberan etileno, y de la pared del fondo, donde pueden congelarse.",
      ],
    ),
    qa(
      ["Is warm or cold water better for cut flowers?", "¿Es mejor el agua tibia o fría para las flores cortadas?"],
      [
        "Cool to room-temperature water works for almost everything. Slightly warm water can help a tight or droopy rose drink faster, but never use hot water.",
        "El agua fresca o a temperatura ambiente funciona para casi todo. El agua ligeramente tibia puede ayudar a una rosa cerrada o caída a beber más rápido, pero nunca uses agua caliente.",
      ],
    ),
    qa(
      ["Why are my roses drooping at the neck?", "¿Por qué mis rosas se doblan en el cuello?"],
      [
        "Usually an air bubble or bacteria is blocking the stem. Recut an inch off under running water, put the rose in clean water with flower food, and it often stands back up within a few hours.",
        "Normalmente una burbuja de aire o bacterias bloquean el tallo. Corta dos centímetros bajo el chorro de agua, pon la rosa en agua limpia con alimento, y muchas veces se endereza en unas horas.",
      ],
    ),
  ],
};
