/** One character outside plain ASCII doubles what an SMS costs. */
export function plainSms(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u00b7\u2010-\u2015]/g, "-")
    .replace(/\s+/g, " ")
    .replace(/[^\x20-\x7e]/g, "")
    .trim();
}
