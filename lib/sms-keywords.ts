const STOP_WORDS = new Set(["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT", "BAJA"]);
const START_WORDS = new Set(["START", "YES", "UNSTOP", "ALTA"]);

/** Whether a reply is, on its own, one of the words that turn texts off or on. */
export function smsKeyword(body: string): "stop" | "start" | null {
  const word = body.trim().toUpperCase();
  return STOP_WORDS.has(word) ? "stop" : START_WORDS.has(word) ? "start" : null;
}
