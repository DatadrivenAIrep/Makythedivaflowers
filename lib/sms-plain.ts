/** One character outside these doubles what an SMS costs. */
export function plainSms(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u2018\u2019`\u00b4]/g, "'")
    .replace(/[\u201c\u201d\u00ab\u00bb]/g, '"')
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/ø/g, "o").replace(/Ø/g, "O")
    .replace(/[^\x20-\x7e\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
