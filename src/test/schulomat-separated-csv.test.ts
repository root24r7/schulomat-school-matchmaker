import { describe, expect, it } from "vitest";
import { csvFeatureValue, csvToSchools, schoolSchema, schoolsToCsv } from "@/lib/schulomat/model";
const baseHeader = "schul_id;name;state;city;type;source";
const baseRow = "x;Schule;Bremen;Bremen;Gymnasium;Test";
const fields = [["schwerpunkt_mint", "mint"], ["schwerpunkt_sport", "sport"], ["schwerpunkt_kunst", "art"]] as const;

describe("Separate profile CSV values", () => {
  for (const [column, id] of fields) {
    it(`${column} imports explicit 2/ja/stark, 1/teilweise and 0/nein`, () => {
      for (const [text, value] of [["2", 2], ["ja", 2], ["stark", 2], ["1", 1], ["teilweise", 1], ["0", 0], ["nein", 0]] as const) {
        const result = csvToSchools(`${baseHeader};${column}\n${baseRow};${text}`, []);
        expect(result.errors).toEqual([]); expect(result.schools[0]?.features[id]).toBe(value);
      }
    });
    it(`${column} leaves blank/Keine Angabe/neutral unscored`, () => {
      for (const text of ["", "Keine Angabe", "neutral"]) expect(csvToSchools(`${baseHeader};${column}\n${baseRow};${text}`, []).schools[0]?.features[id]).toBeUndefined();
    });
    it(`${column} never copies the legacy combined profile`, () => {
      const result = csvToSchools(`${baseHeader};sport_musik_kreativ\n${baseRow};2`, []);
      expect(result.schools[0]?.features[id]).toBeUndefined();
      expect(result.schools[0]?.features["profile"]).toBe(2);
    });
    it(`${column} exports canonical values ahead of stale descriptions and reimports losslessly`, () => {
      const school = schoolSchema.parse({ id: "x", name: "Schule", state: "Bremen", city: "Bremen", type: "Gymnasium", source: "Test", upper: null, private: false, features: { [id]: 2 }, criterion_details: { [column]: "teilweise" } });
      const csv = schoolsToCsv([school]);
      const [header, row] = csv.split("\n");
      const index = header?.split(";").indexOf(column);
      if (index === undefined || index < 0 || !row) throw new Error("Missing separate CSV column");
      expect(row.split(";")[index]).toBe("2");
      expect(csvToSchools(csv, []).schools[0]?.features[id]).toBe(2);
    });
  }
  it("exports missing separate values as empty cells, retaining the legacy value", () => {
    const original = csvToSchools(`${baseHeader};sport_musik_kreativ\n${baseRow};2`, []).schools[0];
    if (!original) throw new Error("Missing CSV row");
    const csv = schoolsToCsv([original]);
    const imported = csvToSchools(csv, []).schools[0];
    expect(imported?.features).toEqual({ profile: 2 });
    for (const [, id] of fields) expect(imported?.features[id]).toBeUndefined();
  });
  it("keeps all three different values after exporting and reimporting", () => {
    const original = csvToSchools(`${baseHeader};schwerpunkt_mint;schwerpunkt_sport;schwerpunkt_kunst\n${baseRow};2;1;0`, []).schools[0];
    if (!original) throw new Error("Missing CSV row");
    expect(csvToSchools(schoolsToCsv([original]), []).schools[0]?.features).toEqual({ mint: 2, sport: 1, art: 0 });
  });
  it("recognizes strong labels without turning unknown labels into ratings", () => {
    expect(csvFeatureValue(" Stark erfüllt ")).toBe(2); expect(csvFeatureValue("Keine Angabe")).toBeUndefined();
  });
});