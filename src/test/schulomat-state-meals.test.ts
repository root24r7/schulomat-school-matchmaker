import { describe, expect, it } from "vitest";
import { renderHook } from "@testing-library/react";
import { useRadiusSearch } from "@/hooks/use-radius-search";
import { criterionPreferenceHits, criterionState, csvToSchools, defaultFilters, eligibleInRadius, initialPriorities, matchScore, mealCriteria, printCriterion, schoolSchema, setPriority } from "@/lib/schulomat/model";
import { selectRadiusResults } from "@/lib/schulomat/radius-search";

const home = { lat: 53.08, lng: 8.8 };
const make = (id: string, state: string, km: number, features: Record<string, number> = {}) => schoolSchema.parse({
  id, name: id, state, city: "Ort", type: "Oberschule", upper: true, private: false, source: "Test",
  lat: home.lat + km / 111.195, lng: home.lng, features,
});

describe("Harte Bundeslandgrenze", () => {
  it.each(["Bremen", "Niedersachsen", "Schleswig-Holstein"])("starts strictly in %s, even with a closer foreign school", (state) => {
    const foreign = state === "Niedersachsen" ? "Bremen" : "Niedersachsen";
    const rows = [make("foreign", foreign, 1), make("local", state, 5)];
    expect(selectRadiusResults(rows, { ...defaultFilters, state }, home).matches.map(s => s.id)).toEqual(["local"]);
  });
  it("never drops the state boundary during radius expansion", () => {
    const result = selectRadiusResults([make("foreign", "Niedersachsen", 1), make("local", "Bremen", 25)], defaultFilters, home);
    expect(result.radius).toBe(30);
    expect(result.matches.map(s => s.id)).toEqual(["local"]);
  });
  it("pins/favorites cannot bypass the state boundary", () => {
    expect(eligibleInRadius(make("saved", "Niedersachsen", 1), { ...defaultFilters, pinned: ["saved"] }, home)).toBe(false);
  });
  it("enables already-loaded neighbor schools and reorders by evidence then distance", () => {
    const rows = [make("local", "Bremen", 5), make("near", "Niedersachsen", 1), make("hit", "Niedersachsen", 8, { mint: 2 }), make("distant", "Niedersachsen", 15), make("non-neighbor", "Bayern", 1)];
    const initial = { ...defaultFilters, preferredCriteria: ["mint"] };
    const { result, rerender } = renderHook(({ filters }) => useRadiusSearch(rows, home, filters, false), { initialProps: { filters: initial } });
    expect(result.current.matches.map(s => s.id)).toEqual(["local"]);
    rerender({ filters: { ...initial, neighbors: true } });
    expect(result.current.radius).toBe(10);
    expect(result.current.matches.map(s => s.id)).toEqual(["hit", "near", "local"]);
  });
  it("keeps private, level and Abitur filters when neighbors are enabled", () => {
    const school = make("foreign", "Niedersachsen", 1);
    const filters = { ...defaultFilters, neighbors: true, goal: "abitur" as const };
    for (const changed of [{ ...school, private: true }, { ...school, schulstufe: "grundschule" }, { ...school, upper: null }]) {
      expect(eligibleInRadius(changed, filters, home)).toBe(false);
    }
    expect(eligibleInRadius(school, filters, home)).toBe(true);
  });
});

describe("Verpflegung nur mit eigenen Belegen", () => {
  it.each(mealCriteria)("does not infer %s from canteen/healthy food or descriptive text", (id) => {
    const csv = 'schul_id;name;state;city;type;source;mensa_essen;gs_gesunde_verpflegung;besonderheiten\nmeal;Schule;Bremen;Bremen;Oberschule;CSV;ja;ja;Halal, vegetarisch und allergikerfreundlich';
    const parsed = csvToSchools(csv, []);
    expect(parsed.errors).toEqual([]);
    const school = parsed.schools[0];
    if (!school) throw new Error("Missing imported school");
    expect(school.features[id]).toBeUndefined();
    expect(criterionState(school.features[id])).toBe("unknown");
    expect(printCriterion(school.features[id])).toEqual({ state: "unknown", selfFill: true });
    expect(criterionPreferenceHits(school, [id])).toBe(0);
    expect(matchScore(school, setPriority(initialPriorities(), id, 2))).toEqual({ percent: null, coverage: 0 });
  });
  it.each([["mensa_halal", "halal"], ["mensa_vegetarisch", "vegetarian"], ["mensa_allergikerfreundlich", "allergyFriendly"]])("keeps missing and explicit ratings separate for %s", (column, id) => {
    for (const [text, state] of [["", "unknown"], ["Keine Angabe", "unknown"], ["nein", "unmet"], ["ja", "fulfilled"]]) {
      const parsed = csvToSchools(`schul_id;name;state;city;type;source;${column}\nmeal;Schule;Bremen;Bremen;Oberschule;CSV;${text}`, []);
      expect(parsed.errors).toEqual([]);
      expect(criterionState(parsed.schools[0]?.features[id ?? ""])).toBe(state);
    }
  });
});