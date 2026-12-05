import { describe, expect, it } from "vitest";
import { preferredProfileHits, sortPreferredProfiles, type PreferredProfileId } from "@/lib/schulomat/preferred-profiles";
import { defaultFilters, schoolSchema } from "@/lib/schulomat/model";
import { selectRadiusResults } from "@/lib/schulomat/radius-search";

const home = { lat: 53, lng: 9 };
const make = (id: string, km: number, features: Record<string, number> = {}, extra: Record<string, unknown> = {}) => schoolSchema.parse({ id, name: id, state: "Bremen", city: "Bremen", type: "Gymnasium", source: "Test only", upper: true, private: false, lat: home.lat + km / 111.195, lng: home.lng, features, ...extra });

describe("Optional preference evidence", () => {
  it("starts with no preferred profiles", () => expect(defaultFilters.preferredProfiles).toEqual([]));
  for (const id of ["mint", "sport", "art"] as const) {
    it(`${id}: accepts only explicit individual 1 or 2`, () => {
      for (const value of [1, 2]) expect(preferredProfileHits(make("hit", 1, { [id]: value }), [id]).map((hit) => hit.id)).toEqual([id]);
    });
    it(`${id}: no hit for zero, missing or a legacy profile`, () => {
      for (const features of [{ [id]: 0 }, {}, { profile: 2 }, { [id]: 3 }]) expect(preferredProfileHits(make("unknown", 1, features), [id])).toEqual([]);
    });
    it(`${id}: no hit when the option is off`, () => expect(preferredProfileHits(make("hit", 1, { [id]: 2 }), [])).toEqual([]));
    it(`${id}: promotes a documented offer without removing unknown schools`, () => {
      const filters = { ...defaultFilters, preferredProfiles: [id] };
      expect(selectRadiusResults([make("near-unknown", 1), make("far-hit", 5, { [id]: 1 }), make("near-zero", 2, { [id]: 0 })], filters, home).matches.map((school) => school.id)).toEqual(["far-hit", "near-unknown", "near-zero"]);
    });
  }
  it("retains distance order when no option is active", () => expect(selectRadiusResults([make("far", 5, { mint: 2 }), make("near", 1)], defaultFilters, home).matches.map((s) => s.id)).toEqual(["near", "far"]));
  it("retains distance order when selected fields are all missing", () => expect(selectRadiusResults([make("far", 5), make("near", 1)], { ...defaultFilters, preferredProfiles: ["mint"] }, home).matches.map((s) => s.id)).toEqual(["near", "far"]));
  it("ranks multiple matching preferences first, then ties by distance", () => {
    const selected: PreferredProfileId[] = ["mint", "sport"];
    const result = selectRadiusResults([make("near-one", 1, { mint: 1 }), make("far-both", 5, { mint: 1, sport: 2 }), make("far-one", 3, { sport: 2 })], { ...defaultFilters, preferredProfiles: selected }, home);
    expect(result.matches.map((s) => s.id)).toEqual(["far-both", "near-one", "far-one"]);
  });
  it("does not expand the radius just to find a preferred offer", () => {
    const result = selectRadiusResults([make("unknown-inside", 5), make("hit-outside", 15, { mint: 2 })], { ...defaultFilters, preferredProfiles: ["mint"] }, home);
    expect(result.radius).toBe(10); expect(result.matches.map((s) => s.id)).toEqual(["unknown-inside"]);
  });
  it("cannot bypass private or Abitur hard filters", () => {
    const result = selectRadiusResults([make("private", 2, { mint: 2 }, { type: "Privates Gymnasium" }), make("no-abitur", 3, { mint: 2 }, { upper: false }), make("allowed-unknown", 4)], { ...defaultFilters, goal: "abitur", preferredProfiles: ["mint"] }, home);
    expect(result.matches.map((s) => s.id)).toEqual(["allowed-unknown"]);
  });
  it("does not apply secondary profile preferences to primary schools", () => {
    const result = selectRadiusResults([make("far-hit", 5, { mint: 2 }, { schulstufe: "grundschule" }), make("near", 1, {}, { schulstufe: "grundschule" })], { ...defaultFilters, level: "primary", preferredProfiles: ["mint"] }, home);
    expect(result.matches.map((s) => s.id)).toEqual(["near", "far-hit"]);
  });
  it("never changes or filters the input list", () => {
    const list = [make("unknown", 1), make("hit", 5, { sport: 2 })];
    expect(sortPreferredProfiles(list, ["sport"]).map((s) => s.id)).toEqual(["hit", "unknown"]);
    expect(list.map((s) => s.id)).toEqual(["unknown", "hit"]);
  });
});