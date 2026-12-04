import { describe, expect, it } from "vitest";
import {
  criteriaFor, csvToSchools, defaultFilters, eligible, eligibleInRadius,
  initialPriorities, matchReasons, matchScore, profileCriteria,
  schoolSchema, schoolsToCsv, setPriority,
} from "@/lib/schulomat/model";
import { matchesSchoolType, selectRadiusResults } from "@/lib/schulomat/radius-search";

const home = { lat: 53, lng: 9 };
const mk = (features: Record<string, number> = {}, km = 5) => schoolSchema.parse({
  id: `school-${km}`, name: "MINT Musik Theater Test", state: "Bremen", city: "Bremen",
  type: "Gymnasium", upper: true, private: false, source: "Test only",
  lat: 53 + km / 111.195, lng: 9, times: { bike: 10 }, features,
  special: "MINT, Musik-Zug, Theater und Sport",
});
const header = "schul_id;name;state;city;type;source";
const row = "csv;Schule;Bremen;Bremen;Gymnasium;Test";

describe("Unabhängige Schwerpunkte", () => {
  it("replaces the combined criterion with five independent ids", () => {
    const ids = criteriaFor("secondary").map((c) => c.id);
    expect(ids).toHaveLength(13);
    expect(ids).toEqual(expect.arrayContaining(["mint", "music", "theater", "art", "sport"]));
    expect(ids).not.toContain("profile");
    expect(criteriaFor("primary")).toHaveLength(6);
  });
  for (const [id] of profileCriteria) {
    it(`scores only the explicit ${id} value`, () => {
      const priorities = setPriority(initialPriorities(), id, 2);
      expect(matchScore(mk({ [id]: 2 }), priorities).percent).toBe(100);
      expect(matchScore(mk({ [id]: 1 }), priorities).percent).toBe(50);
      expect(matchScore(mk({ [id]: 0 }), priorities).percent).toBe(0);
      expect(matchScore(mk({ profile: 2 }), priorities).coverage).toBe(0);
      expect(matchScore(mk({ profile: 2 }), priorities).percent).toBeNull();
      expect(matchReasons(mk({ profile: 2 }), priorities)).toEqual([]);
    });
    it(`filters ${id} only on documented positive values`, () => {
      const filters = { ...defaultFilters, requiredProfiles: [id] };
      expect(eligible(mk({ [id]: 1 }), filters)).toBe(true);
      expect(eligible(mk({ [id]: 2 }), filters)).toBe(true);
      expect(eligible(mk({ [id]: 0 }), filters)).toBe(false);
      expect(eligible(mk({ profile: 2 }), filters)).toBe(false);
      expect(eligible(mk({ [id]: 3 }), filters)).toBe(false);
    });
    it(`imports and exports ${id} independently`, () => {
      const column = { mint: "schwerpunkt_mint", music: "schwerpunkt_musik", theater: "schwerpunkt_theater", art: "schwerpunkt_kunst", sport: "schwerpunkt_sport" }[id];
      const result = csvToSchools(`${header};${column}\n${row};2`, []);
      expect(result.errors).toEqual([]);
      expect(result.schools[0]?.features).toEqual({ [id]: 2 });
      expect(csvToSchools(schoolsToCsv(result.schools), []).schools[0]?.features).toEqual({ [id]: 2 });
    });
  }
  it("never infers profiles from legacy ratings or descriptive text", () => {
    const result = csvToSchools(`${header};sport_musik_kreativ;besonderheiten;schwerpunkt_theater\n${row};2;MINT Musik Theater;Theater-AG`, []);
    expect(result.errors).toEqual([]);
    expect(result.schools[0]?.features).toEqual({ profile: 2 });
    expect(result.schools[0]?.criterion_details["schwerpunkt_theater"]).toBe("Theater-AG");
  });
  it("retains legacy profile JSON through an export roundtrip", () => {
    const result = csvToSchools(schoolsToCsv([mk({ profile: 2 })]), []);
    expect(result.errors).toEqual([]);
    expect(result.schools[0]?.features).toEqual({ profile: 2 });
  });
  it("imports yes/no/partial without inventing missing profiles", () => {
    const result = csvToSchools(`${header};schwerpunkt_mint;schwerpunkt_musik;schwerpunkt_theater;schwerpunkt_sport\n${row};ja;nein;teilweise;`, []);
    expect(result.schools[0]?.features).toEqual({ mint: 2, music: 0, theater: 1 });
  });
  it("requires every selected profile, including for pinned schools", () => {
    const school = mk({ mint: 2, music: 1 });
    const filters = { ...defaultFilters, requiredProfiles: ["mint", "music"] as ("mint" | "music")[] };
    expect(eligible(school, filters)).toBe(true);
    expect(eligible({ ...school, features: { mint: 2 } }, { ...filters, pinned: [school.id] })).toBe(false);
    expect(matchesSchoolType({ ...school, features: { mint: 2 } }, filters)).toBe(false);
  });
  it("keeps unknown schools eligible when the optional filter is unused", () => {
    expect(eligible(mk(), defaultFilters)).toBe(true);
  });
  it("keeps profile priorities soft and weights them independently", () => {
    const priorities = setPriority(setPriority(initialPriorities(), "mint", 2), "music", 1);
    expect(matchScore(mk({ mint: 2, music: 0 }), priorities).percent).toBe(67);
    expect(eligible(mk({ music: 0 }), defaultFilters)).toBe(true);
  });
  it("preserves profile filters through radius expansion, without extending favorites", () => {
    const filters = { ...defaultFilters, radiusKm: 10, requiredProfiles: ["theater" as const] };
    const outer = mk({ theater: 1 }, 25);
    const result = selectRadiusResults([mk({ profile: 2 }), outer], filters, home);
    expect(result.radius).toBe(30);
    expect(result.matches.map((s) => s.id)).toEqual([outer.id]);
    expect(eligibleInRadius(outer, filters, home)).toBe(false);
    expect(selectRadiusResults([mk({ music: 2 })], filters, home).matches).toEqual([]);
  });
  it("never bypasses existing level, private, qualification or time restrictions", () => {
    const filters = { ...defaultFilters, requiredProfiles: ["mint" as const], goal: "abitur" as const };
    const school = mk({ mint: 2 });
    expect(eligible({ ...school, private: true }, filters)).toBe(false);
    expect(eligible({ ...school, upper: false }, filters)).toBe(false);
    expect(eligible({ ...school, schulstufe: "grundschule" }, filters)).toBe(false);
    expect(eligible({ ...school, times: { bike: 40 } }, filters)).toBe(false);
  });
  it("ignores secondary profile filters in primary mode", () => {
    expect(eligible({ ...mk(), schulstufe: "grundschule" }, { ...defaultFilters, level: "primary", requiredProfiles: ["mint"] })).toBe(true);
  });
});