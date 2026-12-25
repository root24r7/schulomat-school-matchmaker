import { describe, expect, it } from "vitest";
import { csvCriterionColumns, csvToSchools, extraCsvColumns, schoolSchema, schoolsToCsv, withinRadius } from "@/lib/schulomat/model";
import { BACKGROUND_PAUSE_MS, coordinateStats, hasStreetCoordinates, mergeImportedSchool, nearbyGeocodingCandidates, NOMINATIM_PAUSE_MS, shouldGeocode, streetHit } from "@/lib/schulomat/geocoding";
import { addressFields, applyCoordinateEdit } from "@/lib/schulomat/coordinate-edit";

const address = "Schulstraße 12, 28870 Ottersberg";
const make = (extra: Record<string, unknown> = {}) => schoolSchema.parse({
  id: "csv-school", name: "Importierte Schule", state: "Niedersachsen", city: "Ottersberg", type: "Oberschule", source: "CSV", upper: null, private: false,
  adresse: address, lat: 53.1, lng: 9.15, ...extra,
});
function importColumn(column: string, value: string) {
  const result = csvToSchools(`schul_id;name;state;city;type;source;${column}\ncsv-school;Importierte Schule;Niedersachsen;Ottersberg;Oberschule;CSV;${value}`, []);
  expect(result.errors).toEqual([]);
  const school = result.schools[0];
  if (!school) throw new Error("CSV row not imported");
  return school;
}

describe("Additional CSV columns", () => {
  it("accepts existing active names, profiles and inclusion/accessibility columns", () => expect(extraCsvColumns).toHaveLength(25));
  it("maps abitur_moeglich to confirmed upper secondary provision", () => {
    expect(importColumn("abitur_moeglich", "ja").upper).toBe(true);
    expect(importColumn("abitur_moeglich", "nein").upper).toBe(false);
    expect(importColumn("abitur_moeglich", "unbekannt").upper).toBeNull();
  });
  it("stores adresse", () => expect(importColumn("adresse", address).adresse).toBe(address));
  it("maps schueleranzahl", () => expect(importColumn("schueleranzahl", "450").students).toBe(450));
  it("maps gebaeudezustand", () => expect(importColumn("gebaeudezustand", "Renoviert").building).toBe("Renoviert"));
  it("maps besonderheiten", () => expect(importColumn("besonderheiten", "Schulgarten").special).toBe("Schulgarten"));
  it.each(Object.entries(csvCriterionColumns))("maps %s to %s without a second scoring path", (column, criterion) => {
    const school = importColumn(column, "2");
    expect(school.features[criterion]).toBe(2);
    expect(school.criterion_details[column]).toBe("2");
  });
  it("ignores unknown columns without an error or stored unknown fields", () => {
    const school = importColumn("future_column", "ignored");
    expect(school.id).toBe("csv-school");
    expect(school).not.toHaveProperty("future_column");
  });
  it("preserves descriptive criteria without fabricating ratings through an export roundtrip", () => {
    const school = importColumn("mensa_essen", "Vegetarische Auswahl und frisches Obst");
    expect(school.features["canteen"]).toBeUndefined();
    expect(csvToSchools(schoolsToCsv([school]), []).schools[0]?.criterion_details["mensa_essen"]).toBe("Vegetarische Auswahl und frisches Obst");
  });
  it("keeps explicit canonical values ahead of their aliases", () => {
    const result = csvToSchools("schul_id;name;state;city;type;source;upper;abitur_moeglich\nx;Schule;Bremen;Bremen;Oberschule;CSV;nein;ja", []);
    expect(result.schools[0]?.upper).toBe(false);
  });
});

describe("Street coordinates and background radius rules", () => {
  it("uses at least a one-second pause and a slower recurring background cadence", () => {
    expect(NOMINATIM_PAUSE_MS).toBe(1100);
    expect(BACKGROUND_PAUSE_MS).toBe(15000);
  });
  it("queues approximate coordinates as well as missing coordinates, but never absent addresses", () => {
    expect(shouldGeocode(make())).toBe(true);
    expect(shouldGeocode(make({ lat: null, lng: null }))).toBe(true);
    expect(shouldGeocode(make({ adresse: "" }))).toBe(false);
    expect(coordinateStats([make(), make({ id: "missing", lat: null, lng: null })])).toMatchObject({ approximate: 1, missing: 1, ready: 2 });
  });
  it("caches verified coordinates until the school address changes", () => {
    const exact = make({ geocode_status: "street", geocoded_address: address });
    expect(hasStreetCoordinates(exact)).toBe(true);
    expect(shouldGeocode(exact)).toBe(false);
    expect(shouldGeocode({ ...exact, adresse: "Andere Straße 1, 28870 Ottersberg" })).toBe(true);
  });
  it("never automatically retries an old no-hit result for an unchanged address", () => {
    const school = make({ geocode_status: "not_found", geocoded_address: address, geocode_checked_at: "2020-01-01T00:00:00Z" });
    expect(shouldGeocode(school)).toBe(false);
    expect(shouldGeocode({ ...school, geocode_checked_at: null })).toBe(false);
    expect(nearbyGeocodingCandidates([school], { lat: 53.1, lng: 9.15 }, 3)).toEqual([]);
  });
  it("retries a no-hit result after the school address changes", () => {
    const school = make({ geocode_status: "not_found", geocoded_address: address, adresse: "Andere Straße 1, 28870 Ottersberg" });
    expect(shouldGeocode(school)).toBe(true);
  });
  it("allows the existing manual address retry to reset a no-hit result", () => {
    const school = make({ geocode_status: "not_found", geocoded_address: address, geocode_checked_at: "2020-01-01T00:00:00Z" });
    const retried = applyCoordinateEdit(school, { id: school.id, ...addressFields(school) });
    expect(shouldGeocode(retried)).toBe(true);
  });
  it("only background-geocodes schools already within the selected hard radius", () => {
    const home = { lat: 53.1, lng: 9.15 };
    expect(nearbyGeocodingCandidates([make(), make({ id: "far", lat: 52.5 }), make({ id: "unknown", lat: null })], home, 3).map((s) => s.id)).toEqual(["csv-school"]);
  });
  it("reapplies the hard radius when a midpoint is replaced by an exact street location", () => {
    const home = { lat: 53.1, lng: 9.15 };
    expect(withinRadius(make(), home, 3)).toBe(true);
    expect(withinRadius(make({ lat: 53.2, lng: 9.3 }), home, 3)).toBe(false);
  });
  it("accepts only a matching German road, house number and postcode", () => {
    const hit = { lat: "53.109876", lon: "9.154321", address: { country_code: "de", road: "Schulstraße", house_number: "12", postcode: "28870" } };
    expect(streetHit([hit], address)).toEqual({ lat: 53.109876, lng: 9.154321 });
    expect(streetHit([{ ...hit, address: { ...hit.address, house_number: "1" } }], address)).toBeNull();
    expect(streetHit([{ ...hit, address: { ...hit.address, postcode: "28871" } }], address)).toBeNull();
    expect(streetHit([{ ...hit, address: { ...hit.address, country_code: "nl" } }], address)).toBeNull();
    expect(streetHit([{ lat: "53.1", lon: "9.15", address: { country_code: "de", road: "Schulstraße" } }], address)).toBeNull();
    expect(streetHit([], address)).toBeNull();
  });
  it("preserves verified coordinates on an unrelated CSV refresh but invalidates them on an address change", () => {
    const stored = make({ geocode_status: "street", geocoded_address: address, features: { eco: 2 } });
    const unchanged = mergeImportedSchool(stored, make({ adresse: "", lat: null, lng: null, features: { canteen: 1 } }));
    expect(hasStreetCoordinates(unchanged)).toBe(true);
    expect(unchanged.features).toEqual({ eco: 2, canteen: 1 });
    const changed = mergeImportedSchool(stored, make({ adresse: "Andere Straße 1, 28870 Ottersberg" }));
    expect(changed.geocode_status).toBe("unverified");
    expect(changed.geocoded_address).toBe("");
  });
});