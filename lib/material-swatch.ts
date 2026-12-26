// The dot next to each material: a florist finds "la hydrangea azul" by colour
// before reading. Pure, shared by the sheet, the materials screen and the print view.
import { normalizeText } from "./events";

/** First match wins, so the compound names go before the plain ones. */
const COLORS: [RegExp, string][] = [
  [/blush|rosa palido|rosado claro|light pink/, "#F1C9CC"],
  [/dusty rose|palo de rosa|mauve|malva/, "#C08E92"],
  [/hot pink|fucsia|fuchsia|magenta/, "#D0317B"],
  [/burgundy|borgona|vino|marsala|wine/, "#6B1B2E"],
  [/marfil|ivory|crema|cream|champagne|champan|nude/, "#EFE3CB"],
  [/blanc|white/, "#FFFFFF"],
  [/durazno|melocoton|peach|salmon|coral/, "#F0A184"],
  [/naranja|orange|terracota|terracotta/, "#D9702F"],
  [/amarill|yellow/, "#F0C93F"],
  [/dorad|gold|oro/, "#C9A24B"],
  [/platead|silver|plata|gris|gray|grey/, "#B9BCC0"],
  [/lavanda|lavender|lila|lilac/, "#B9A3D0"],
  [/morad|purpura|purple|violeta|violet/, "#6F4A94"],
  [/azul|blue|navy/, "#6F93C4"],
  [/roj|red/, "#B3202E"],
  [/rosad|rosa|pink/, "#E59AB0"],
  [/negr|black/, "#23201E"],
  [/cafe|marron|brown/, "#7A5236"],
  [/verde|green/, "#7F9A6B"],
];
const FOLIAGE = /eucalipt|ruscus|follaje|green|fern|helecho|salal|olivo|olive|hiedra|ivy|pitto|leather|monstera|palma/;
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
  if (material.kind === "base") return match(name);
  // "Rosa" is a flower here, not a colour, so a flower's name only tells foliage apart.
  return FOLIAGE.test(name) ? FOLIAGE_GREEN : null;
}
