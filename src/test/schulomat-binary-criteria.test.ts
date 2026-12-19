import { describe, expect, it } from "vitest";
import { criteriaFor, csvToSchools, defaultFilters, initialPriorities, schoolSchema, schoolsToCsv, selectedCriterionIds, toggleCriterion } from "@/lib/schulomat/model";
import { selectRadiusResults } from "@/lib/schulomat/radius-search";

const home = { lat: 53, lng: 9 };
const school = (id: string, km: number, features: Record<string, number> = {}) => schoolSchema.parse({
  id, name: id, state: "Bremen", city: "Bremen", type: "Oberschule", upper: true, private: false,
  source: "Test only", lat: home.lat + km / 111.195, lng: home.lng, features,
});

describe("Binary criterion preferences", () => {
  for (const level of ["primary", "secondary"] as const) {
    it(`${level} starts with every criterion inactive`, () => {
      expect(selectedCriterionIds(initialPriorities(level), level)).toEqual([]);
      expect(criteriaFor(level).some(({ id }) => id === "way" || id === "safeWay")).toBe(false);
    });
    it(`${level} selects and deselects one criterion without adding others`, () => {
      const active = toggleCriterion(initialPriorities(level), "mint", true);
      expect(selectedCriterionIds(active, level)).toEqual(["mint"]);
      expect(active["mint"]?.value).toBe(2);
      expect(selectedCriterionIds(toggleCriterion(active, "mint", false), level)).toEqual([]);
    });


  }
  it("counts selected tiles across all-day, meals, learning culture and focus areas", () => {
    let priorities = initialPriorities("secondary");
    for (const id of ["fullDay", "canteen", "building", "mint"]) priorities = toggleCriterion(priorities, id, true);
    expect(selectedCriterionIds(priorities, "secondary")).toHaveLength(4);
    priorities = toggleCriterion(priorities, "canteen", false);
    expect(selectedCriterionIds(priorities, "secondary")).toHaveLength(3);
  });
  for (const { id } of criteriaFor("secondary")) {
    it(`${id} keeps distance first without excluding unknown or zero`, () => {
      const result = selectRadiusResults([school("unknown", 1), school("zero", 2, { [id]: 0 }), school("hit", 3, { [id]: 1 }), school("legacy", 4, { profile: 2 })], { ...defaultFilters, preferredCriteria: [id] }, home);
      expect(result.matches.map((s) => s.id)).toEqual(["unknown", "zero", "hit", "legacy"]);
      expect(result.radius).toBe(10);
    });
  }
  it("soft preferences never expand radius to find evidence", () => {
    const result = selectRadiusResults([school("unknown", 1), school("outside", 15, { mint: 2 })], { ...defaultFilters, preferredCriteria: ["mint"] }, home);
    expect(result.matches.map((s) => s.id)).toEqual(["unknown"]);
    expect(result.radius).toBe(10);
  });
  it("counts multiple selected criteria once each, only as a tie-break at the same shown distance", () => {
    const result = selectRadiusResults([school("near-one", 1, { mint: 2 }), school("same-one", 2, { music: 2 }), school("same-two", 2.02, { mint: 1, music: 1 })], { ...defaultFilters, preferredCriteria: ["mint", "music", "mint"] }, home);
    expect(result.matches.map((s) => s.id)).toEqual(["near-one", "same-two", "same-one"]);
  });
  it("preserves active values, coordinates and confirmed websites during CSV roundtrip", () => {
    const original = { ...school("legacy", 2, { mint: 2, inclusion: 1 }), adresse: "Teststraße 1", website_url: "https://example.org/school", website_verified_url: "https://example.org/school" };
    const result = csvToSchools(schoolsToCsv([original]), []);
    expect(result.errors).toEqual([]);
    expect(result.schools[0]).toMatchObject({ features: original.features, lat: original.lat, lng: original.lng, adresse: original.adresse, website_verified_url: original.website_verified_url });
  });
});
