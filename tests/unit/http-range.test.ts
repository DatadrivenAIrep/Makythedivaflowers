// @vitest-environment node
import { describe, it, expect } from "vitest";
import { parseRange } from "@/lib/http-range";

describe("parseRange", () => {
  it.each([
    ["bytes=0-9", { start: 0, end: 9 }],
    ["bytes=10-", { start: 10, end: 99 }],
    ["bytes=-10", { start: 90, end: 99 }],
    ["bytes=-500", { start: 0, end: 99 }],
    ["bytes=50-999", { start: 50, end: 99 }],
    ["bytes=99-99", { start: 99, end: 99 }],
  ])("reads a single range: %s", (header, range) => {
    expect(parseRange(header, 100)).toEqual({ kind: "partial", ...range });
  });

  it.each(["bytes=100-", "bytes=999999-", "bytes=100-200", "bytes=-0"])(
    "says %s is outside the file",
    (header) => {
      expect(parseRange(header, 100)).toEqual({ kind: "unsatisfiable" });
    },
  );

  it.each([null, "", "bytes=0-1,5-6", "items=0-1", "bytes=-", "bytes=a-b", "bytes=9-3"])(
    "serves the whole file for %s",
    (header) => {
      expect(parseRange(header, 100)).toEqual({ kind: "full" });
    },
  );
});
