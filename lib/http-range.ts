export type RangeResult =
  | { kind: "full" }
  | { kind: "partial"; start: number; end: number }
  | { kind: "unsatisfiable" };

const SINGLE_RANGE = /^bytes=(\d*)-(\d*)$/;

/**
 * What a `Range` header asks of a file of `size` bytes; `end` is inclusive.
 * Anything that is not one well-formed byte range (other units, several ranges)
 * is ignored, which HTTP allows: the whole file is sent.
 */
export function parseRange(header: string | null, size: number): RangeResult {
  const match = header ? SINGLE_RANGE.exec(header.trim()) : null;
  if (!match) return { kind: "full" };
  const [, first, last] = match;

  if (first === "") {
    if (last === "") return { kind: "full" };
    const length = Math.min(Number(last), size); // "-n": the last n bytes
    return length > 0 ? { kind: "partial", start: size - length, end: size - 1 } : { kind: "unsatisfiable" };
  }

  const start = Number(first);
  if (last !== "" && Number(last) < start) return { kind: "full" };
  if (start >= size) return { kind: "unsatisfiable" };
  const end = last === "" ? size - 1 : Math.min(Number(last), size - 1);
  return { kind: "partial", start, end };
}
