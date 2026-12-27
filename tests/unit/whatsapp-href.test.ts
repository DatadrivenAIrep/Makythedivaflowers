import { readFileSync, readdirSync } from "node:fs";
import { it, expect } from "vitest";
import { whatsappHref } from "@/lib/format";

it.each([
  ["5165550001", "https://wa.me/15165550001"],
  ["(516) 555-0001", "https://wa.me/15165550001"],
  ["+1 516 555 0001", "https://wa.me/15165550001"],
  ["+57 300 555 0001", "https://wa.me/573005550001"], // another country keeps its own code
])("%s opens %s", (phone, href) => expect(whatsappHref(phone)).toBe(href));

it("nothing in the panel builds the link by hand", () => {
  const byHand = readdirSync("components/admin", { recursive: true, encoding: "utf8" })
    .filter((f) => /\.tsx?$/.test(f) && readFileSync(`components/admin/${f}`, "utf8").includes("wa.me/"));
  expect(byHand).toEqual([]);
});

it("a 10-digit number written with another country's code keeps it", () => {
  expect(whatsappHref("+65 9123 4567")).toBe("https://wa.me/6591234567");
});
