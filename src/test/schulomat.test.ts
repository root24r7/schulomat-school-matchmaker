import { describe, expect, it } from "vitest";
import {
  appendWish,
  criteria,
  defaultFilters,
  eligible,
  fastestRoute,
  initialPriorities,
  mapsLink,
  matchScore,
  schoolSchema,
  setPriority,
} from "@/lib/schulomat/model";
const school = schoolSchema.parse({
  id: "a",
  name: "Testschule",
  state: "Bremen",
  city: "Bremen",
  type: "Oberschule",
  upper: true,
  private: false,
  times: { bike: 18, direct: 15 },
  features: { languages: 2, building: 0 },
  source: "Test",
});
describe("Schulomat – Regeln", () => {
  it("allows no more than three child wishes", () =>
    expect(appendWish(["Schulhof", "Klettergerüst", "Mensa"])).toEqual([
      "Schulhof",
      "Klettergerüst",
      "Mensa",
    ]));
  it("starts in Bremen", () => expect(defaultFilters.state).toBe("Bremen"));
  it("includes neighboring states by default", () => expect(defaultFilters.neighbors).toBe(true));
  it("excludes private schools by default, even if pinned", () =>
    expect(eligible({ ...school, private: true }, { ...defaultFilters, pinned: ["a"] })).toBe(
      false,
    ));
  it("includes private schools only when explicitly enabled", () =>
    expect(eligible({ ...school, private: true }, { ...defaultFilters, private: true })).toBe(
      true,
    ));
  it("Abitur requires an own upper school, even if pinned", () =>
    expect(
      eligible({ ...school, upper: false }, { ...defaultFilters, goal: "abitur", pinned: ["a"] }),
    ).toBe(false));
  it("unconfirmed upper school does not satisfy Abitur", () =>
    expect(eligible({ ...school, upper: null }, { ...defaultFilters, goal: "abitur" })).toBe(
      false,
    ));
  it("Nein excludes schools with a confirmed Abitur option", () =>
    expect(eligible(school, { ...defaultFilters, goal: "noAbitur" })).toBe(false));
  it("Nein requires an explicitly missing upper school", () => {
    expect(
      eligible({ ...school, upper: false }, { ...defaultFilters, goal: "noAbitur" }),
    ).toBe(true);
    expect(
      eligible({ ...school, upper: null }, { ...defaultFilters, goal: "noAbitur" }),
    ).toBe(false);
  });
  it("excludes schools beyond the maximum 10-minute trip", () =>
    expect(eligible(school, { ...defaultFilters, maxTime: 10 })).toBe(false));
  it("includes a school at exactly the time limit", () =>
    expect(eligible(school, { ...defaultFilters, maxTime: 15 })).toBe(true));
  it("pinned schools override the maximum trip time", () =>
    expect(eligible(school, { ...defaultFilters, maxTime: 10, pinned: ["a"] })).toBe(true));
  it("does not invent direct transit times from general transit", () =>
    expect(fastestRoute({ ...school, times: { transit: 18 } }, ["direct"])).toBeUndefined());
  it("excludes unknown times unless the school is pinned", () => {
    expect(eligible({ ...school, times: {} }, defaultFilters)).toBe(false);
    expect(eligible({ ...school, times: {} }, { ...defaultFilters, pinned: ["a"] })).toBe(true);
  });
  it("neighbor checkbox controls neighboring-state schools", () => {
    expect(eligible({ ...school, state: "Niedersachsen" }, defaultFilters)).toBe(true);
    expect(
      eligible({ ...school, state: "Niedersachsen" }, { ...defaultFilters, neighbors: false }),
    ).toBe(false);
  });
  it("all criteria begin at zero and unreviewed", () =>
    expect(Object.values(initialPriorities()).every((p) => p.value === 0 && !p.reviewed)).toBe(
      true,
    ));
  it("selecting zero still marks a criterion reviewed", () =>
    expect(setPriority(initialPriorities(), "mint", 0)["mint"]).toEqual({
      value: 0,
      reviewed: true,
    }));
  it("weights priority 2 twice as strongly as 1", () => {
    let p = setPriority(initialPriorities(), "languages", 2);
    p = setPriority(p, "building", 1);
    expect(matchScore(school, p).percent).toBe(67);
  });
  it("no weighted points means no invented matching percentage", () =>
    expect(matchScore(school, initialPriorities()).percent).toBeNull());
  for (const criterion of criteria) {
    it(`does not penalize missing ${criterion.id}, but retains explicit zero`, () => {
      const other = criterion.id === "languages" ? "building" : "languages";
      const p = setPriority(setPriority({}, other, 1), criterion.id, 2);
      const missing = { ...school, features: { [other]: 2 } };
      expect(matchScore(missing, p)).toEqual({ percent: 100, coverage: 33 });
      expect(matchScore({ ...missing, features: { [other]: 2, [criterion.id]: 2 } }, p).percent).toBe(100);
      expect(matchScore({ ...missing, features: { [other]: 2, [criterion.id]: 0 } }, p).percent).toBe(33);
      expect(matchScore({ ...missing, features: {} }, p)).toEqual({ percent: null, coverage: 0 });
    });
  }
  it("visit stars update overall weighted score", () => {
    const p = setPriority(initialPriorities(), "building", 2);
    expect(matchScore(school, p).percent).toBe(0);
    expect(matchScore(school, p, { Bauchgefühl: 3 }).percent).toBe(60);
  });
  it("route link contains the actual household address and transit mode", () => {
    const link = new URL(mapsLink("Musterstraße 12, Bremen", school));
    expect(link.searchParams.get("origin")).toBe("Musterstraße 12, Bremen");
    expect(link.searchParams.get("travelmode")).toBe("transit");
  });
});
