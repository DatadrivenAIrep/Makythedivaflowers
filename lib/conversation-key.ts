/** The key of a conversation, from its route: Next may hand it over with its `:` still encoded. Null when it is no key at all. */
export function conversationKey(param: string): string | null {
  try {
    return decodeURIComponent(param);
  } catch {
    return null;
  }
}
