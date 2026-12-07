import { describe, expect, it } from "vitest";
import { mapPointAction } from "@/lib/schulomat/map-interaction";

describe("Map point interaction", () => {
  it("takes a school with a single mouse click", () => {
    expect(mapPointAction("mouse", "a", null)).toBe("pick");
  });
  it("shows the name on the first tap and takes the school on the second tap", () => {
    expect(mapPointAction("touch", "a", null)).toBe("focus");
    expect(mapPointAction("touch", "a", "a")).toBe("pick");
  });
  it("focuses a different school instead of taking it when another one is focused", () => {
    expect(mapPointAction("touch", "b", "a")).toBe("focus");
  });
});
