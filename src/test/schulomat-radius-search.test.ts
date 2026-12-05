import { describe, it, expect } from "vitest";
import { areaAround, defaultFilters, distanceKm, eligibleInRadius, schoolSchema } from "@/lib/schulomat/model";
import { MAX_SEARCH_RADIUS, RADIUS_OPTIONS, searchRadii, selectRadiusResults } from "@/lib/schulomat/radius-search";

const home = { lat: 53, lng: 9 };
const mk = (id: string, km: number, extra = {}) => schoolSchema.parse({
  id, name: id, state: "Niedersachsen", city: "Ort", type: "Oberschule", source: "Test only",
  upper: true, private: false, lat: home.lat + km / 111.195, lng: home.lng, times: { transit: 20 }, ...extra,
});
const filters = { ...defaultFilters, state: "Niedersachsen", radiusKm: 20 };
describe("Radiusauswahl und unveränderte Eignung", () => {
  it("offers exactly 3, 5, 10 and 20 km", () => expect(RADIUS_OPTIONS).toEqual([3, 5, 10, 20]));
  it("defaults to 10 km", () => expect(defaultFilters.radiusKm).toBe(10));
  it("expands 3 km through larger stages", () => expect(searchRadii(3)).toEqual([3, 5, 10, 20, 30, 45]));
  it("does not expand when even one suitable school is inside", () => {
    const result = selectRadiusResults([mk("inside", 19), mk("outside", 25)], filters, home);
    expect(result.radius).toBe(20);
    expect(result.matches.map((s) => s.id)).toEqual(["inside"]);
  });
  it("expands 10 km first to 20 km", () => expect(selectRadiusResults([mk("next", 15)], { ...filters, radiusKm: 10 }, home).radius).toBe(20));
  it("expands 20 km to 30 km", () => expect(selectRadiusResults([mk("next", 25)], filters, home).radius).toBe(30));
  it("expands 30 km to 45 km", () => expect(selectRadiusResults([mk("next", 40)], { ...filters, radiusKm: 30 }, home).radius).toBe(45));
  it("stops at 45 km and excludes farther schools", () => {
    expect(MAX_SEARCH_RADIUS).toBe(45);
    expect(selectRadiusResults([mk("too-far", 46)], filters, home).matches).toEqual([]);
  });
  it("keeps school levels separate during fallback", () => expect(selectRadiusResults([mk("primary", 25, { schulstufe: "grundschule" })], filters, home).matches).toEqual([]));
  it("keeps the Abitur requirement during fallback", () => expect(selectRadiusResults([mk("no-upper", 25, { upper: false })], { ...filters, goal: "abitur" }, home).matches).toEqual([]));
  it("keeps private schools excluded during fallback", () => expect(selectRadiusResults([mk("private", 25, { private: true })], filters, home).matches).toEqual([]));
  it("ignores legacy journey times during distance fallback", () => expect(selectRadiusResults([mk("slow", 25, { times: { transit: 180 } })], filters, home).matches.map((s) => s.id)).toEqual(["slow"]));
  it("never fabricates missing coordinates", () => expect(selectRadiusResults([mk("unknown", 25, { lat: null })], filters, home).matches).toEqual([]));
  it("admits located schools without journey times", () => expect(selectRadiusResults([mk("unknown", 25, { times: {} })], filters, home).matches.map((s) => s.id)).toEqual(["unknown"]));
  it("keeps favorites subject to their selected hard radius", () => expect(eligibleInRadius(mk("favorite", 25), { ...filters, pinned: ["favorite"] }, home)).toBe(false));
  it("returns the nearest suitable schools first", () => expect(selectRadiusResults([mk("far", 29), mk("near", 22)], filters, home).matches.map((s) => s.id)).toEqual(["near", "far"]));
  it("uses only larger stages", () => expect(searchRadii(20)).toEqual([20, 30, 45]));
  it.each([47, 53, 56])("regional box covers the full 45 km circle at latitude %s", (lat) => {
    const point = { lat, lng: 9 };
    const area = areaAround(point);
    expect(distanceKm(point, { lat: area.max_lat, lng: 9 })).toBeGreaterThan(45);
    expect(distanceKm(point, { lat, lng: area.max_lng })).toBeGreaterThan(45);
  });
});