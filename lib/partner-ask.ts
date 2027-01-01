/** Sends `body` to one of the portal's routes. Null when nobody knows what became of it. */
export async function ask(url: string, body: unknown, giveUpMs: number): Promise<{ status: number; body: unknown } | null> {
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
