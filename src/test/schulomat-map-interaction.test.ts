import { describe, expect, it } from "vitest";
import { MAP_POINTS, mapPointAction } from "@/lib/schulomat/map-interaction";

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

describe("Map point colours and sizes", () => {
  it("shows schools in the comparison green and recommendations larger", () => {
    expect(MAP_POINTS.top).toEqual({ tone: "green", size: 16 });
    expect(MAP_POINTS.extra.tone).toBe("green");
    expect(MAP_POINTS.top.size).toBeGreaterThan(MAP_POINTS.extra.size);
  });
  it("shows every school outside the comparison grey, including deselected recommendations", () => {
    expect(MAP_POINTS.other.tone).toBe("gray");
    expect(MAP_POINTS["top-off"]).toEqual({ tone: "gray", size: 20 });
    expect(MAP_POINTS.other.size).toBe(14);
  });
});
