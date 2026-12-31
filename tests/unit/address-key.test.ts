import { describe, it, expect } from "vitest";
import { sameBuilding } from "@/lib/address-key";

const HOME = { street1: "75 Mineola Ave", zip: "11577" };

describe("sameBuilding", () => {
  it.each([
    ["75 Mineola Avenue", "11577"], ["  75  mineola AVE. ", "11577-1234"],
  ])("%s, %s es el mismo edificio", (street1, zip) => {
    expect(sameBuilding({ street1, zip }, HOME)).toBe(true);
  });

  it("no distingue la capilla o el apartamento", () => {
    expect(sameBuilding({ ...HOME, street2: "Chapel B" } as typeof HOME, HOME)).toBe(true);
  });

  it("entiende el punto cardinal escrito completo", () => {
    expect(sameBuilding({ street1: "10 West Main Street", zip: "11501" }, { street1: "10 W. Main St", zip: "11501" })).toBe(true);
  });

  it.each([
    ["57 Mineola Ave", "11577"], ["75 Mineola Ave", "11501"], ["75 Mineola St", "11577"], ["", "11577"], ["75 Mineola Ave", ""],
  ])("«%s», «%s» es otro lugar", (street1, zip) => {
    expect(sameBuilding({ street1, zip }, HOME)).toBe(false);
  });

  it("dos direcciones vacías no son el mismo lugar", () => {
    expect(sameBuilding({ street1: "", zip: "" }, { street1: "", zip: "" })).toBe(false);
  });
});
