// The dot next to each material: a florist finds "la hydrangea azul" by colour
// before reading. Pure, shared by the sheet, the materials screen and the print view.
import { normalizeText } from "./events";

/** Whole words only: "redonda" is not red, nor "corona" gold. */
const words = (list: string) => new RegExp(`\\b(?:${list})\\b`);

/** First match wins, so the compound names go before the plain ones. */
const COLORS: [RegExp, string][] = [
  [words("blush|rosad?[oa]? palid[oa]s?|rosad[oa]s? clar[oa]s?|light pink"), "#F1C9CC"],
  [words("dusty rose|palo de rosa|mauve|malva"), "#C08E92"],
  [words("hot pink|fucsias?|fuchsia|magenta"), "#D0317B"],
  [words("burgundy|borgona|vino|marsala|wine"), "#6B1B2E"],
  [words("marfil|ivory|crema|cream|champagne|champan|nude"), "#EFE3CB"],
  [words("blanc[oa]s?|white"), "#FFFFFF"],
  [words("durazno|melocoton|peach|salmon|coral"), "#F0A184"],
  [words("naranjas?|orange|terracota|terracotta"), "#D9702F"],
  [words("amarill[oa]s?|yellow"), "#F0C93F"],
  [words("dorad[oa]s?|gold|golden|oro"), "#C9A24B"],
  [words("platead[oa]s?|silver|plata|gris|grises|gray|grey"), "#B9BCC0"],
  [words("lavanda|lavender|lilas?|lilac"), "#B9A3D0"],
  [words("morad[oa]s?|purpura|purple|violeta|violet"), "#6F4A94"],
  [words("azul|azules|blue|navy"), "#6F93C4"],
  [words("roj[oa]s?|red"), "#B3202E"],
  [words("rosad[oa]s?|rosas?|pink"), "#E59AB0"],
  [words("negr[oa]s?|black"), "#23201E"],
  [words("cafe|marron|marrones|brown"), "#7A5236"],
  [words("verdes?|green"), "#7F9A6B"],
];
/** What a glass is for, not its colour. */
const WINE_GLASS = /\bcopas? (?:de |para )?vino\b|\bwine glass(?:es)?\b/;
const FOLIAGE = /\b(?:eucalipt|ruscus|follaje|green|fern|helecho|salal|olivo|olive|hiedra|ivy|pitto|leather|monstera|palma)/;
const FOLIAGE_GREEN = "#8FA58C";

/**
 * The colour to paint, or null when the text names none (the dot is then drawn
 * hollow: a wrong colour would mislead more than none).
 */
export function materialSwatch(material: { kind: "flower" | "base"; name: string; color: string | null }): string | null {
  const match = (text: string) => COLORS.find(([pattern]) => pattern.test(text))?.[1] ?? null;
  const color = normalizeText(material.color ?? "");
  if (color) return match(color);
  const name = normalizeText(material.name);
  if (material.kind === "base") return match(name.replace(WINE_GLASS, ""));
  // "Rosa" is a flower here, not a colour, so a flower's name only tells foliage apart.
  return FOLIAGE.test(name) ? FOLIAGE_GREEN : null;
}
