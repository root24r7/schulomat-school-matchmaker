import { describe, expect, it } from "vitest";
import { criteriaFor, csvToSchools, defaultFilters, initialPriorities, mealCriteria, schoolSchema, schoolsToCsv, selectedCriterionIds, toggleCriterion } from "@/lib/schulomat/model";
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
    it(`${level} removes meal wishes when lunch is switched off`, () => {
      const parent = level === "primary" ? "healthyFood" : "canteen";
      let values = toggleCriterion(initialPriorities(level), parent, true);
      for (const [id] of mealCriteria) values = toggleCriterion(values, id, true);
      expect(selectedCriterionIds(values, level)).toEqual([parent, "halal", "vegetarian", "allergyFriendly"]);
      const off = toggleCriterion(values, parent, false);
      expect(selectedCriterionIds(off, level)).toEqual([]);
      for (const [id] of mealCriteria) expect(off[id]?.value).toBe(0);
    });
    it(`${level} cannot prefer stale meal wishes without lunch`, () => {
      const values = toggleCriterion(initialPriorities(level), "halal", true);
      expect(selectedCriterionIds(values, level)).toEqual([]);
    });
  }
  for (const { id } of criteriaFor("secondary")) {
    it(`${id} prefers only explicit positive evidence without excluding unknown or zero`, () => {
      const result = selectRadiusResults([school("unknown", 1), school("zero", 2, { [id]: 0 }), school("hit", 3, { [id]: 1 }), school("legacy", 4, { profile: 2 })], { ...defaultFilters, preferredCriteria: [id] }, home);
      expect(result.matches.map((s) => s.id)).toEqual(["hit", "unknown", "zero", "legacy"]);
      expect(result.radius).toBe(10);
    });
  }
  it("soft preferences never expand radius to find evidence", () => {
    const result = selectRadiusResults([school("unknown", 1), school("outside", 15, { mint: 2 })], { ...defaultFilters, preferredCriteria: ["mint"] }, home);
    expect(result.matches.map((s) => s.id)).toEqual(["unknown"]);
    expect(result.radius).toBe(10);
  });
  it("counts multiple selected criteria once each and retains distance for ties", () => {
    const result = selectRadiusResults([school("near-one", 1, { mint: 2 }), school("far-two", 4, { mint: 1, music: 1 }), school("middle-one", 2, { music: 2 })], { ...defaultFilters, preferredCriteria: ["mint", "music", "mint"] }, home);
    expect(result.matches.map((s) => s.id)).toEqual(["far-two", "near-one", "middle-one"]);
  });
  it("preserves removed legacy values, coordinates and confirmed websites during CSV roundtrip", () => {
    const original = { ...school("legacy", 2, { way: 2, safeWay: 1, profile: 2 }), adresse: "Teststraße 1", website_url: "https://example.org/school", website_verified_url: "https://example.org/school" };
    const result = csvToSchools(schoolsToCsv([original]), []);
    expect(result.errors).toEqual([]);
    expect(result.schools[0]).toMatchObject({ features: original.features, lat: original.lat, lng: original.lng, adresse: original.adresse, website_verified_url: original.website_verified_url });
  });
  for (const [column, id] of [["mensa_halal", "halal"], ["mensa_vegetarisch", "vegetarian"], ["mensa_allergikerfreundlich", "allergyFriendly"]]) {
    it(`${column} roundtrips independent evidence without inferring it from lunch`, () => {
      const header = `schul_id;name;state;city;type;source;mensa_essen;${column}`;
      const imported = csvToSchools(`${header}\nx;X;Bremen;Bremen;Oberschule;Test;2;teilweise`, []);
      expect(imported.errors).toEqual([]);
      const key = id ?? "";
      expect(imported.schools[0]?.features[key]).toBe(1);
      expect(csvToSchools(schoolsToCsv(imported.schools), []).schools[0]?.features[key]).toBe(1);
      expect(csvToSchools(`${header}\nx;X;Bremen;Bremen;Oberschule;Test;2;`, []).schools[0]?.features[key]).toBeUndefined();
    });
  }
});