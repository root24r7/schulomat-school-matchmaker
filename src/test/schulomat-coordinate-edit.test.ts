import { describe, expect, it } from "vitest";
import { schoolSchema } from "@/lib/schulomat/model";
import { addressFields, applyCoordinateEdit, applyManualCoordinates, coordinateEditSchema } from "@/lib/schulomat/coordinate-edit";
import { coordinateStats, hasUnconfirmedCoordinates, shouldGeocode } from "@/lib/schulomat/geocoding";

const school = schoolSchema.parse({ id: "csv-school", name: "Schule", state: "Niedersachsen", city: "Ottersberg", type: "Oberschule", upper: null, private: false, source: "CSV", adresse: "Schulstraße 12 a, 28870 Ottersberg", lat: 53.1, lng: 9.15 });
const edit = { id: school.id, street: "Neue Straße", houseNumber: "4-6", postcode: "28870", city: "Ottersberg", state: "Niedersachsen" };
describe("Single school coordinate correction", () => {
  it("filters missing and unconfirmed coordinates, excluding all 2969 confirmed schools", () => {
    const confirmed = Array.from({ length: 2969 }, (_, index) => ({ ...school, id: `exact-${index}`, geocode_status: "street" as const, geocoded_address: school.adresse }));
    const missing = Array.from({ length: 11 }, (_, index) => ({ ...school, id: `missing-${index}`, lat: null, lng: null }));
    const pending = [...confirmed, ...missing, { ...school, id: "no-hit", geocode_status: "not_found" as const }, school].filter(hasUnconfirmedCoordinates);
    expect(pending).toHaveLength(13);
    expect(pending.filter((row) => row.lat === null || row.lng === null)).toHaveLength(11);
    expect(pending.some((row) => row.id.startsWith("exact-"))).toBe(false);
  });
  it("includes schools without an address for manual correction", () => expect(hasUnconfirmedCoordinates({ ...school, adresse: "" })).toBe(true));
  it("splits street, house number, postcode, city and state without losing a number suffix", () => {
    expect(addressFields(school)).toEqual({ street: "Schulstraße", houseNumber: "12 a", postcode: "28870", city: "Ottersberg", state: "Niedersachsen" });
  });
  it("updates only the selected school's address and resets the failed-hit cooldown", () => {
    const updated = applyCoordinateEdit({ ...school, geocode_status: "not_found", geocoded_address: school.adresse, geocode_checked_at: new Date().toISOString() }, edit);
    expect(updated.adresse).toBe("Neue Straße 4-6, 28870 Ottersberg");
    expect(updated.id).toBe(school.id);
    expect(updated.lat).toBe(53.1);
    expect(shouldGeocode(updated)).toBe(true);
  });
  it("stores manual latitude and longitude and prevents later automatic overwrite", () => {
    const updated = applyCoordinateEdit(school, { ...edit, coordinates: { lat: 53.123456, lng: 9.123456 } });
    expect(updated.lat).toBe(53.123456);
    expect(updated.lng).toBe(9.123456);
    expect(updated.geocode_status).toBe("manual");
    expect(hasUnconfirmedCoordinates(updated)).toBe(false);
    expect(shouldGeocode(updated)).toBe(false);
    expect(coordinateStats([updated])).toMatchObject({ exact: 0, manual: 1 });
    expect(() => applyCoordinateEdit(updated, edit)).toThrow("geschützt");
  });
  it("rejects changes to confirmed street coordinates even with a new address", () => {
    const confirmed = { ...school, geocode_status: "street" as const, geocoded_address: school.adresse };
    expect(() => applyCoordinateEdit(confirmed, edit)).toThrow("geschützt");
    expect(() => applyCoordinateEdit(confirmed, { ...edit, coordinates: { lat: 52, lng: 8 } })).toThrow("geschützt");
    expect(confirmed.lat).toBe(53.1);
    expect(confirmed.lng).toBe(9.15);
  });
  it("rejects incomplete addresses and invalid coordinates", () => {
    expect(coordinateEditSchema.safeParse({ ...edit, postcode: "1234" }).success).toBe(false);
    expect(coordinateEditSchema.safeParse({ ...edit, houseNumber: "" }).success).toBe(false);
    expect(coordinateEditSchema.safeParse({ ...edit, coordinates: { lat: 0, lng: 0 } }).success).toBe(false);
    expect(coordinateEditSchema.safeParse({ ...edit, coordinates: { lat: 53.1, lng: 9.15 } }).success).toBe(true);
  });
  it("allows manual coordinates independently of incomplete address details", () => {
    const updated = applyManualCoordinates({ ...school, adresse: "" }, { lat: 53.123456, lng: 9.123456 });
    expect(updated.adresse).toBe("");
    expect(updated.lat).toBe(53.123456);
    expect(updated.lng).toBe(9.123456);
    expect(hasUnconfirmedCoordinates(updated)).toBe(false);
  });
});