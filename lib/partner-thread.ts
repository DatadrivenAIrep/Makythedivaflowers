// What the server and the screens both know of a chat thread between a funeral home and the shop.

/** `phone` is always the 10 digits. */
export type Thread = { homeId: string; phone: string };

/** What the text of a reply carries of it; the link leads to the rest. */
export const SMS_TEXT_MAX = 300;

export const threadKey = (t: Thread): string => `partner:${t.homeId}:${t.phone}`;

export function parseThreadKey(key: string): Thread | null {
  const match = /^partner:([^:]+):(\d{10})$/.exec(key);
  return match ? { homeId: match[1], phone: match[2] } : null;
}
