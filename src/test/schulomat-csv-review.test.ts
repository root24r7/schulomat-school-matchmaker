import { describe, expect, it } from "vitest";
import { csvToSchools, schoolsToCsv, schoolSchema, csvFeatureValue, criterionState, initialPriorities, matchScore, setPriority } from "@/lib/schulomat/model";
import { mergeImportedSchool } from "@/lib/schulomat/geocoding";
const header = "schul_id;name;state;city;type;source";
const row = "id;Schule;niedersachsen;Hannover;Gymnasium;Amtliche Liste";
describe("Reviewed and reproducible CSV import", () => {
  it("recognizes comma CSV and reports the delimiter", () => {
    const parsed = csvToSchools(header.replaceAll(";", ",") + "\n" + row.replaceAll(";", ","), []);
    expect(parsed.errors).toEqual([]); expect(parsed.warnings.length).toBeGreaterThan(0);
    expect(parsed.schools[0]?.state).toBe("Niedersachsen");
  });
  it("blocks malformed quotes and incomplete rows", () => {
    expect(csvToSchools(header+'\nid;"Schule;Niedersachsen;Hannover;Gymnasium;Quelle', []).errors.length).toBeGreaterThan(0);
    expect(csvToSchools(header+'\nid;Schule;Niedersachsen;Hannover;Gymnasium', []).errors.length).toBeGreaterThan(0);
  });
  it("blocks duplicate headers and missing identifiers", () => {
    expect(csvToSchools(header+';name\n'+row+';Andere Schule', []).errors.length).toBeGreaterThan(0);
    expect(csvToSchools(header+'\n'+row.replace('id;', ';'), []).errors.length).toBeGreaterThan(0);
  });
  it("reports unknown columns instead of silently storing them", () => {
    const result = csvToSchools(header+';unknown\n'+row+';Beispiel', []);
    expect(result.errors).toEqual([]); expect(result.warnings.length).toBe(1);
    expect(result.schools[0]).not.toHaveProperty("unknown");
  });
  for (const [text, value] of [["1.0", 1], ["2.0", 2], ["1,0", 1], ["2,0", 2]] as const) {
    it(`normalizes ${text} consistently`, () => {
      expect(csvFeatureValue(text)).toBe(value);
      expect(csvToSchools(header+';schwerpunkt_mint\n'+row+';'+text, []).schools[0]?.features["mint"]).toBe(value);
    });
  }
  it("rejects numeric ratings outside the known values", () => {
    for (const value of ["3", "-1", "1.5"]) expect(csvToSchools(header+';schwerpunkt_mint\n'+row+';'+value, []).errors.length).toBeGreaterThan(0);
    expect(criterionState(3)).toBe("unknown");
  });
  it("gives an edited individual column precedence over stale JSON and reports it", () => {
    const parsed = csvToSchools(header+';features;schwerpunkt_mint\n'+row+';{"mint":2};1.0', []);
    expect(parsed.schools[0]?.features["mint"]).toBe(1);
    expect(parsed.warnings.length).toBe(1);
  });
  it("never turns missing text or descriptions into negative ratings", () => {
    for (const value of ["", "Keine Angabe", "neutral", "MINT-AG"]) {
      const parsed = csvToSchools(header+';schwerpunkt_mint\n'+row+';'+value, []);
      expect(parsed.errors).toEqual([]); expect(parsed.schools[0]?.features["mint"]).toBeUndefined();
    }
  });
  it("preserves optional defaults when their CSV cells are absent", () => {
    const stored = schoolSchema.parse({ id: "id", name: "Schule", state: "Niedersachsen", city: "Hannover", type: "Gymnasium", source: "Amtliche Liste", upper: true, private: true, schulstufe: "grundschule", lat: 52.37, lng: 9.73, adresse: "Schulstraße 1", website_url: "https://example.org/school", website_verified_url: "https://example.org/school", features: { mint: 2 } });
    const imported = csvToSchools(header+'\n'+row, [stored]).schools[0];
    if (!imported) throw new Error("Import missing");
    const merged = mergeImportedSchool(stored, imported);
    expect(merged).toMatchObject({ private: true, upper: true, schulstufe: "grundschule", lat: 52.37, lng: 9.73, adresse: stored.adresse, website_verified_url: stored.website_verified_url, features: { mint: 2 } });
    expect(merged).not.toHaveProperty("csv_fields");
  });
  it("clears only an explicitly missing criterion, not blank fields", () => {
    const stored = schoolSchema.parse({ id: "id", name: "Schule", state: "Niedersachsen", city: "Hannover", type: "Gymnasium", source: "Amtliche Liste", upper: true, private: false, features: { mint: 2, sport: 1 } });
    const imported = csvToSchools(header+';schwerpunkt_mint;schwerpunkt_sport\n'+row+';Keine Angabe;', [stored]).schools[0];
    if (!imported) throw new Error("Import missing");
    expect(mergeImportedSchool(stored, imported).features).toEqual({ sport: 1 });
  });
  it("normalizes school level aliases without inferring from names", () => {
    expect(csvToSchools(header+';schulstufe\n'+row+';Grundschule', []).schools[0]?.schulstufe).toBe("grundschule");
    expect(csvToSchools(header+';schulstufe\n'+row+';weiterführend', []).schools[0]?.schulstufe).toBe("weiterfuehrend");
  });
  it("rejects bad ownership and coordinates", () => {
    expect(csvToSchools(header+';private\n'+row+';vielleicht', []).errors.length).toBeGreaterThan(0);
    expect(csvToSchools(header+';lat;lng\n'+row+';0;9', []).errors.length).toBeGreaterThan(0);
  });
  it("keeps unsupported ratings out of scoring as well as presentation", () => {
    const school = schoolSchema.parse({ id: "id", name: "Schule", state: "Niedersachsen", city: "Hannover", type: "Gymnasium", source: "Amtliche Liste", upper: true, private: false, features: { mint: 3 } });
    expect(matchScore(school, setPriority(initialPriorities(), "mint", 2))).toEqual({ percent: null, coverage: 0 });
    const result = csvToSchools(schoolsToCsv([{ ...school, features: { mint: 2 } }]), []);
    expect(result.errors).toEqual([]); expect(result.schools[0]?.features["mint"]).toBe(2);
  });
  it("retains meaningful descriptions beside numeric ratings through reimport", () => {
    const school = schoolSchema.parse({ id: "id", name: "Schule", state: "Niedersachsen", city: "Hannover", type: "Gymnasium", source: "Amtliche Liste", upper: true, private: false, features: { mint: 2 }, criterion_details: { schwerpunkt_mint: "Belegtes naturwissenschaftliches Profil" } });
    const result = csvToSchools(schoolsToCsv([school]), []);
    expect(result.errors).toEqual([]);
    expect(result.schools[0]?.features["mint"]).toBe(2);
    expect(result.schools[0]?.criterion_details["schwerpunkt_mint"]).toBe("Belegtes naturwissenschaftliches Profil");
  });
});
