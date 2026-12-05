import { describe, expect, it } from "vitest";
import { csvToSchools, schoolSchema, schoolsToCsv, criterionState, criterionPreferenceHits, printCriterion } from "@/lib/schulomat/model";
import { mergeImportedSchool } from "@/lib/schulomat/geocoding";

const stored = schoolSchema.parse({ id: "original", name: "Altes Gymnasium Bremen", city: "Bremen", state: "Bremen", type: "Gymnasium", source: "Amtliche Liste", upper: true, private: false, lat: 53.07, lng: 8.8, adresse: "Schulstraße 1", geocode_status: "manual", geocoded_address: "Schulstraße 1", zuletzt_geprueft: "2026-12-03", features: { sport: 1, mint: 1 }, criterion_details: { schwerpunkt_mint: "1" } });
const full = "schul_id;name;state;city;type;source";
const row = "original;Altes Gymnasium Bremen;Bremen;Bremen;Gymnasium;Amtliche Liste";
const first = (text: string) => {
  const result = csvToSchools(text, [stored]);
  expect(result.errors).toEqual([]);
  const school = result.schools[0];
  if (!school) throw new Error("Missing imported school");
  return { result, school, merged: mergeImportedSchool(stored, school) };
};
describe("MINT alias and targeted existing-school updates", () => {
  it("accepts list header aliases and retains source year without inventing a review date", () => {
    const { school, merged } = first('schul_name;stadt;bundesland;mint_freundlich;quelle;stand_jahr\nAltes Gymnasium Bremen;Bremen;Bremen;2;mintzukunftschaffen.de;2025');
    expect(school.id).toBe("original");
    expect(merged.features).toEqual({ sport: 1, mint: 2 });
    expect(merged.zuletzt_geprueft).toBe("2026-12-03");
    expect(merged.source).toBe("Amtliche Liste");
    expect(merged.criterion_details["mint_freundlich"]).toBe("Quelle: mintzukunftschaffen.de; Standjahr: 2025");
  });
  it("does not infer a missing city for ambiguous list records", () => {
    const result = csvToSchools('schul_name;stadt;bundesland;mint_freundlich;quelle;stand_jahr\nAltes Gymnasium Bremen;;Bremen;2;mintzukunftschaffen.de;2026', [stored]);
    expect(result.schools).toEqual([]);
    expect(result.errors.length).toBeGreaterThan(0);
  });
  it.each([["2", 2], ["1", 1], ["0", 0]] as const)("imports mint_freundlich=%s as explicit %s", (text, value) => {
    const { school } = first(`${full};mint_freundlich\n${row};${text}`);
    expect(school.features["mint"]).toBe(value);
    expect(criterionState(school.features["mint"])).toBe(value === 2 ? "strong" : value === 1 ? "partial" : "unmet");
    expect(criterionPreferenceHits(school, ["mint"])).toBe(value > 0 ? 1 : 0);
    expect(printCriterion(school.features["mint"]).selfFill).toBe(false);
  });
  it("keeps blank MINT unscored in new rows and preserves existing ratings on blank patches", () => {
    expect(csvToSchools(`${full};mint_freundlich\n${row};`, []).schools[0]?.features["mint"]).toBeUndefined();
    expect(first('schul_id;mint_freundlich\noriginal;').merged.features).toEqual({ sport: 1, mint: 1 });
  });
  it("explicit Keine Angabe clears both alias ratings and remains missing on export/reimport", () => {
    const { merged } = first('schul_id;mint_freundlich\noriginal;Keine Angabe');
    expect(merged.features).toEqual({ sport: 1 });
    const roundtrip = csvToSchools(schoolsToCsv([merged]), []);
    expect(roundtrip.errors).toEqual([]);
    expect(roundtrip.schools[0]?.features["mint"]).toBeUndefined();
    expect(printCriterion(roundtrip.schools[0]?.features["mint"])).toEqual({ state: "unknown", selfFill: true });
  });
  it("updates by ID using a minimal CSV and preserves all other school facts", () => {
    const { merged, result } = first('schul_id;mint_freundlich;zuletzt_geprueft\noriginal;2;2026-12-05');
    expect(result.updates).toEqual([stored.name]);
    expect(merged).toEqual({ ...stored, features: { sport: 1, mint: 2 }, criterion_details: { schwerpunkt_mint: "1", mint_freundlich: "2" }, zuletzt_geprueft: "2026-12-05" });
  });
  it("matches name+city without an ID and updates only MINT/review date", () => {
    const { merged, result } = first('name;city;mint_freundlich;zuletzt_geprueft;adresse;schwerpunkt_sport\n  ALTES  GYMNASIUM Bremen ; bremen ;2;2026-12-05;Falsche Adresse 2;0');
    expect(result.updates).toEqual([stored.name]);
    expect(result.schools).toHaveLength(1);
    expect(merged).toMatchObject({ id: "original", name: stored.name, source: stored.source, adresse: stored.adresse, geocode_status: "manual", geocoded_address: stored.geocoded_address, features: { sport: 1, mint: 2 }, zuletzt_geprueft: "2026-12-05" });
  });
  it("uses the stored ID when a new CSV ID has the same name+city", () => {
    const { result, school } = first(`${full};mint_freundlich\n${row.replace('original;', 'different-id;')};2`);
    expect(result.duplicates).toEqual([]);
    expect(school.id).toBe("original");
    expect(result.updates).toHaveLength(1);
  });
  it("does not create an unknown school from a minimal MINT patch", () => {
    const result = csvToSchools('name;city;mint_freundlich\nNicht vorhanden;Bremen;2', [stored]);
    expect(result.schools).toEqual([]);
    expect(result.errors.length).toBeGreaterThan(0);
  });
  it("rejects ambiguous names, mismatched state and contradictory aliases", () => {
    const ambiguous = csvToSchools('name;city;mint_freundlich\nAltes Gymnasium Bremen;Bremen;2', [stored, { ...stored, id: "second" }]);
    expect(ambiguous.schools).toEqual([]); expect(ambiguous.errors.length).toBeGreaterThan(0);
    expect(csvToSchools('schul_id;state;mint_freundlich\noriginal;Niedersachsen;2', [stored]).schools).toEqual([]);
    for (const values of ["2;1", "Keine Angabe;2"]) {
      const result = csvToSchools(`${full};mint_freundlich;schwerpunkt_mint\n${row};${values}`, [stored]);
      expect(result.schools).toEqual([]); expect(result.errors.length).toBeGreaterThan(0);
    }
  });
  it("does not import the same school twice under different identifiers", () => {
    const result = csvToSchools(`name;city;mint_freundlich\n${stored.name};Bremen;2\n${stored.name};Bremen;1`, [stored]);
    expect(result.schools.map(s => s.id)).toEqual(["original"]);
    expect(result.duplicates).toHaveLength(1);
  });
  it("exports both columns from the same explicit MINT value", () => {
    const csv = schoolsToCsv([{ ...stored, features: { mint: 2 } }]);
    const result = csvToSchools(csv, []);
    expect(result.errors).toEqual([]);
    expect(result.schools[0]?.criterion_details["mint_freundlich"]).toBe("2");
    expect(result.schools[0]?.features).toEqual({ mint: 2 });
  });
});