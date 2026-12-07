import { describe, expect, it } from "vitest";
import { renderHook } from "@testing-library/react";
import { useRadiusSearch } from "@/hooks/use-radius-search";
import { defaultFilters, eligibleInRadius, schoolSchema } from "@/lib/schulomat/model";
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
  it("enables already-loaded neighbor schools and orders by distance before evidence", () => {
    const rows = [make("local", "Bremen", 5), make("near", "Niedersachsen", 1), make("hit", "Niedersachsen", 8, { mint: 2 }), make("distant", "Niedersachsen", 15), make("non-neighbor", "Bayern", 1)];
    const initial = { ...defaultFilters, preferredCriteria: ["mint"] };
    const { result, rerender } = renderHook(({ filters }) => useRadiusSearch(rows, home, filters, false), { initialProps: { filters: initial } });
    expect(result.current.matches.map(s => s.id)).toEqual(["local"]);
    rerender({ filters: { ...initial, neighbors: true } });
    expect(result.current.radius).toBe(10);
    expect(result.current.matches.map(s => s.id)).toEqual(["near", "local", "hit"]);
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
