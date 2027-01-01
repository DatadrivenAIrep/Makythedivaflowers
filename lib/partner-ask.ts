export type Answer = { status: number; body: unknown };

/** Sends `body` to one of our routes. Null when nobody knows what became of it. */
export async function ask(url: string, body: unknown, giveUpMs: number): Promise<Answer | null> {
  const mine = new AbortController();
  const giveUp = setTimeout(() => mine.abort(), giveUpMs);
  try {
    const res = await fetch(url, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: mine.signal,
    });
    return { status: res.status, body: await res.json() };
  } catch {
    return null;
  } finally {
    clearTimeout(giveUp);
  }
}
