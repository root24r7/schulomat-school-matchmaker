import { describe, expect, it } from "vitest";
import {
  criterionPreferenceHits, criterionState, csvToSchools, defaultFilters,
  initialPriorities, matchReasons, matchScore, schoolSchema, schoolsToCsv, toggleCriterion,
} from "@/lib/schulomat/model";
import { selectRadiusResults } from "@/lib/schulomat/radius-search";

const home = { lat: 53.08, lng: 8.8 };
const make = (id: string, features: Record<string, number>, km = 2) => schoolSchema.parse({
  id, name: id, state: "Bremen", city: "Bremen", type: "Oberschule", source: "Test", upper: null, private: false,
  lat: home.lat + km / 111.195, lng: home.lng, features,
});

describe("Binary criterion matching without fulfilment tiers", () => {
  it.each([1, 2])("counts stored positive value %s as exactly one fulfilled hit", (value) => {
    const school = make("positive", { mint: value });
    expect(criterionState(value)).toBe("fulfilled");
    expect(criterionPreferenceHits(school, ["mint", "mint"])).toBe(1);
    expect(matchScore(school, toggleCriterion(initialPriorities(), "mint", true)))
      .toEqual({ percent: 100, coverage: 100 });
  });
  it("keeps explicit zero different from missing, without granting either a hit", () => {
    expect(criterionState(0)).toBe("unmet");
    expect(criterionState(undefined)).toBe("unknown");
    expect(criterionPreferenceHits(make("zero", { mint: 0 }), ["mint"])).toBe(0);
    expect(criterionPreferenceHits(make("missing", {}), ["mint"])).toBe(0);
  });
  it("never turns an unsupported rating into a positive reason", () => {
    const school = make("invalid", { mint: 3 });
    expect(criterionState(3)).toBe("unknown");
    expect(matchReasons(school, toggleCriterion(initialPriorities(), "mint", true))).toEqual([]);
  });
  it("gives identical reasons for both stored positive values", () => {
    const priorities = toggleCriterion(initialPriorities(), "mint", true);
    const lower = matchReasons(make("one", { mint: 1 }), priorities);
    expect(lower).toHaveLength(1);
    expect(matchReasons(make("two", { mint: 2 }), priorities)).toEqual(lower);
  });
  it("orders equal hit counts by distance, never by the stored positive tier", () => {
    const rows = [make("far-two", { mint: 2 }, 8), make("unknown", {}, 1), make("near-one", { mint: 1 }, 2)];
    const result = selectRadiusResults(rows, { ...defaultFilters, preferredCriteria: ["mint"] }, home);
    expect(result.radius).toBe(10);
    expect(result.matches.map((school) => school.id)).toEqual(["near-one", "far-two", "unknown"]);
  });
  it("retains original CSV values losslessly while normalizing their match states", () => {
    const schools = [make("one", { mint: 1, profile: 2 }), make("two", { mint: 2 })];
    const result = csvToSchools(schoolsToCsv(schools), []);
    expect(result.errors).toEqual([]);
    expect(result.schools.map((school) => school.features["mint"])).toEqual([1, 2]);
    expect(result.schools.map((school) => criterionState(school.features["mint"]))).toEqual(["fulfilled", "fulfilled"]);
    expect(result.schools[0]?.features["profile"]).toBe(2);
    expect(criterionPreferenceHits(make("legacy-only", { profile: 2 }), ["mint"])).toBe(0);
  });
});