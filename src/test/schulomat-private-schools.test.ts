import { describe, expect, it } from "vitest";
import { isPrivateSchool, privateCsvFlag } from "@/lib/schulomat/private-schools";
import { csvToSchools, defaultFilters, eligible, eligibleInRadius, schoolSchema, selectSchools, schoolsToCsv, wishSchoolMatches } from "@/lib/schulomat/model";
import { matchesSchoolType, selectRadiusResults } from "@/lib/schulomat/radius-search";

const home = { lat: 53, lng: 9 };
const make = (extra: Record<string, unknown> = {}) => schoolSchema.parse({ id: "private-school", name: "St.-Johannis-Schule", state: "Bremen", city: "Bremen", type: "Gymnasium", source: "CSV", upper: true, private: false, lat: home.lat, lng: home.lng, ...extra });
const privateSchool = make({ type: "Privates Gymnasium", special: "Katholische Privatschule (für alle Konfessionen offen)" });
const publicSchool = make({ id: "public-school", name: "Staatliches Gymnasium" });
const enabled = { ...defaultFilters, private: true };

describe("Explicit private/free ownership labels", () => {
  it.each([
    { private: true }, { type: "Privates Gymnasium" }, { type: "Private Grundschule" }, { type: "Privatschule (Oberschule)" },
    { name: "Freie Schule Bremen" }, { name: "Freie Waldorfschule" }, { special: "Freie Trägerschaft (Ersatzschule) · Evangelische Trägerschaft" },
    { special: "Staatlich anerkannte Privatschule" }, { traegerschaft: "kirchlich" }, { traegerschaft: "in freier Trägerschaft" },
    { traegerschaft: "in freier Traegerschaft" }, { traegerschaft: "Evangelische Trägerschaft" },
  ])("recognizes explicit marker %j despite a false legacy flag", (marker) => expect(isPrivateSchool({ ...privateSchool, type: "Gymnasium", special: "", ...marker })).toBe(true));
  it.each(["Freies Lernen", "Montessori-Pädagogik", "Evangelischer Religionsunterricht", "Keine Privatschule", "Private Spenden für den Schulgarten"]) ("does not infer ownership from %s", (special) => expect(isPrivateSchool(make({ special }))).toBe(false));
  it.each(["ja", "true", "YES", "1", "x", "privat", "in freier Trägerschaft"]) ("recognizes CSV private value %s", (value) => expect(privateCsvFlag(value)).toBe(true));
  it.each(["nein", "false", "0", "", "öffentlich", "kommunal"]) ("does not flag CSV public value %s", (value) => expect(privateCsvFlag(value)).toBe(false));
});

describe("Private option is a hard filter everywhere", () => {
  it("defaults to off", () => expect(defaultFilters.private).toBe(false));
  it("excludes the Johannis data with private=false and an explicit private type", () => expect(eligible(privateSchool, defaultFilters)).toBe(false));
  it("includes it only after activation", () => expect(eligible(privateSchool, enabled)).toBe(true));
  it("also excludes a private primary school", () => expect(eligible(make({ schulstufe: "grundschule", type: "Private Grundschule" }), { ...defaultFilters, level: "primary" })).toBe(false));
  it("cannot be bypassed by pins", () => expect(eligible(privateSchool, { ...defaultFilters, pinned: [privateSchool.id] })).toBe(false));
  it("applies to favorite distance eligibility", () => expect(eligibleInRadius(privateSchool, defaultFilters, home)).toBe(false));
  it("applies to type matching", () => expect(matchesSchoolType(privateSchool, defaultFilters)).toBe(false));
  it("remains strict while the radius expands", () => expect(selectRadiusResults([make({ type: "Privates Gymnasium", lat: home.lat + 25 / 111.195 })], defaultFilters, home).matches).toEqual([]));
  it("excludes private recommendations even in a supplied sorted list", () => expect(selectSchools([privateSchool, publicSchool], [privateSchool, publicSchool], []).top.map((s) => s.id)).toEqual(["public-school"]));
  it("excludes previously picked private extras", () => expect(selectSchools([publicSchool], [publicSchool, privateSchool], [privateSchool.id]).extras).toEqual([]));
  it("allows private extras only when enabled", () => expect(selectSchools([publicSchool], [publicSchool, privateSchool], [privateSchool.id], true).extras.map((s) => s.id)).toEqual(["private-school"]));
  it("hides private wish-search results by default", () => expect(wishSchoolMatches([privateSchool], "Johannis", "secondary", "Bremen", [])).toEqual([]));
  it("allows private wish-search results after activation", () => expect(wishSchoolMatches([privateSchool], "Johannis", "secondary", "Bremen", [], 8, true).map((s) => s.id)).toEqual(["private-school"]));
});

describe("CSV ownership fields", () => {
  it.each(["private", "privat", "privatschule", "freie_traegerschaft"]) ("imports the flag alias %s", (column) => {
    const result = csvToSchools(`schul_id;name;state;city;type;source;${column}\nx;Schule;Bremen;Bremen;Gymnasium;CSV;yes`, []);
    expect(result.errors).toEqual([]); expect(result.schools[0]?.private).toBe(true);
  });
  it.each(["traegerschaft", "trägerschaft", "schultraeger", "schulträger", "traeger", "träger"]) ("preserves and recognizes ownership alias %s", (column) => {
    const result = csvToSchools(`schul_id;name;state;city;type;source;${column}\nx;Schule;Bremen;Bremen;Grundschule;CSV;in freier Trägerschaft`, []);
    expect(result.errors).toEqual([]); expect(isPrivateSchool(result.schools[0] ?? {})).toBe(true);
    expect(result.schools[0]?.traegerschaft).toBe("in freier Trägerschaft");
  });
  it("exports the recognized private status correctly even if the old flag was false", () => {
    const result = csvToSchools(schoolsToCsv([privateSchool]), []);
    expect(result.errors).toEqual([]); expect(result.schools[0]?.private).toBe(true);
  });
});