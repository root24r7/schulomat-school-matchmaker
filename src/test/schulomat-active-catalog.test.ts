import { describe, expect, it } from "vitest";
import { criteriaFor, criterionState, csvColumns, csvToSchools, schoolSchema, schoolsToCsv, states } from "@/lib/schulomat/model";
import { mergeImportedSchool } from "@/lib/schulomat/geocoding";

const header = "schul_id;name;state;city;type;source";
const base = { id: "x", name: "Schule", state: "Bremen", city: "Bremen", type: "Schule", source: "Test only", upper: null, private: false };
const discardedIds = ["halal", "vegetarian", "allergyFriendly", "profile", "way", "safeWay"];
const discardedColumns = ["mensa_halal", "mensa_vegetarisch", "mensa_allergikerfreundlich", "vegetarisch", "halal", "allergikerfreundlich", "sport_musik_kreativ", "schulweg_sicherheit", "gs_sicherer_schulweg", "connection", "zeit_walk", "zeit_bike", "zeit_transit", "zeit_direct", "zeit_car"];

describe("Only active catalog fields", () => {
  it.each(discardedColumns)("ignores retired column %s on import and never exports it", column => {
    const imported = csvToSchools(`${header};${column}\nx;Schule;Bremen;Bremen;Schule;Quelle;2`, []);
    expect(imported.errors).toEqual([]);
    expect(imported.warnings).toContain(`Spalte „${column}“ ist unbekannt und wird nicht gespeichert.`);
    expect(imported.schools[0]?.features).toEqual({});
    expect(csvColumns).not.toContain(column);
    expect(schoolsToCsv(imported.schools).split("\n")[0]?.split(";")).not.toContain(column);
  });
  it("strips retired nested data and journey fields from reads, refreshes and exports", () => {
    const dirty = { ...schoolSchema.parse(base), times: { bike: 10 }, connection: "Alt", features: { mint: 1, ...Object.fromEntries(discardedIds.map(id => [id, 2])) }, criterion_details: { schwerpunkt_mint: "Belegt", ...Object.fromEntries(discardedColumns.map(column => [column, "Alt"])) } };
    const clean = schoolSchema.parse(dirty);
    expect(clean.features).toEqual({ mint: 1 });
    expect(clean.criterion_details).toEqual({ schwerpunkt_mint: "Belegt" });
    expect(clean).not.toHaveProperty("times");
    expect(clean).not.toHaveProperty("connection");
    expect(mergeImportedSchool(dirty, schoolSchema.parse(base))).toEqual(clean);
    expect(csvToSchools(schoolsToCsv([dirty]), []).schools[0]?.features).toEqual({ mint: 1 });
  });
  it("ignores discarded JSON without rejecting old files or keeping dead values", () => {
    const imported = csvToSchools(`${header};features;criterion_details\nx;Schule;Bremen;Bremen;Schule;Quelle;{"mint":1,"halal":"alt","profile":9};{"mensa_halal":"Alt","schwerpunkt_mint":"Belegt"}`, []);
    expect(imported.errors).toEqual([]);
    expect(imported.schools[0]?.features).toEqual({ mint: 1 });
    expect(imported.schools[0]?.criterion_details).toEqual({ schwerpunkt_mint: "Belegt" });
  });
  it.each(["primary", "secondary"] as const)("keeps established active UI identifiers in %s", level => {
    expect(criteriaFor(level).map(({ id }) => id)).toEqual(expect.arrayContaining([level === "primary" ? "care" : "fullDay", level === "primary" ? "healthyFood" : "canteen", "inclusion", "accessibility"]));
    for (const id of discardedIds) expect(criteriaFor(level).map(criterion => criterion.id)).not.toContain(id);
  });
  it.each(states)("uses one schema for %s without class-number inference", state => {
    for (const level of ["grundschule", "weiterfuehrend"]) {
      const result = csvToSchools(`\uFEFF${header};schulstufe;ganztag;mensa;inklusiver_schwerpunkt;barrierefreiheit_status;barrierefreiheit_hinweis;plz\nx;Schule;${state};Ort;Schule;Quelle;${level};1.0;2.0;ja;teilweise;Aufzug;12345`, []);
      expect(result.errors).toEqual([]);
      const school = result.schools[0];
      expect(school?.features).toEqual({ [level === "grundschule" ? "care" : "fullDay"]: 1, [level === "grundschule" ? "healthyFood" : "canteen"]: 2, inclusion: 2, accessibility: 1 });
      expect(school?.barrierefreiheit_hinweis).toBe("Aufzug");
      expect(school?.plz).toBe("12345");
      expect(csvToSchools(schoolsToCsv(result.schools), []).schools[0]?.features).toEqual(school?.features);
    }
  });
  it.each(["ganztag_lernzeiten", "mensa_essen", "inklusion_status", "barrierefreiheit_status"])("keeps missing and explicit zero distinct for %s", column => {
    for (const [value, expected] of [["", "unknown"], ["Keine Angabe", "unknown"], ["0", "unmet"], ["1.0", "fulfilled"], ["2.0", "fulfilled"]] as const) {
      const parsed = csvToSchools(`${header};${column}\nx;Schule;Bremen;Bremen;Schule;Quelle;${value}`, []);
      const id = { ganztag_lernzeiten: "fullDay", mensa_essen: "canteen", inklusion_status: "inclusion", barrierefreiheit_status: "accessibility" }[column];
      expect(criterionState(parsed.schools[0]?.features[id ?? ""])).toBe(expected);
    }
  });
  it("does not populate an empty catalog", () => expect(csvToSchools(header, []).schools).toEqual([]));
});
