import { describe, expect, it } from "vitest";
import { csvToSchools, schoolsToCsv, schoolSchema } from "@/lib/schulomat/model";
import { importConflicts } from "@/lib/schulomat/geocoding";

const stored = schoolSchema.parse({
  id: "hb-1", name: "Schule am Fluss", state: "Bremen", city: "Bremen", type: "Gymnasium", upper: true, private: false, source: "Amtliche Liste",
  adresse: "Delfter Straße 16, 28259 Bremen", lat: 53.0469, lng: 8.7281, features: { canteen: 1 },
});
const incoming = (patch: Record<string, unknown>) => schoolSchema.parse({ ...stored, ...patch });

describe("New school data never overwrites stored data without approval", () => {
  it("reports a differing address as a conflict", () => {
    const conflicts = importConflicts(stored, incoming({ adresse: "Andere Straße 1, 28259 Bremen" }));
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]).toContain("Delfter Straße 16");
  });
  it("reports a changed criterion value as a conflict", () => {
    expect(importConflicts(stored, incoming({ features: { canteen: 0 } }))).toHaveLength(1);
  });
  it("allows filling fields that were empty", () => {
    expect(importConflicts(stored, incoming({ website_url: "https://schule.example/", features: { canteen: 1, sport: 1 } }))).toEqual([]);
  });
  it("reports nothing when the unchanged export is imported again", () => {
    const again = csvToSchools(schoolsToCsv([stored]), [stored]);
    expect(again.errors).toEqual([]);
    expect(again.schools.flatMap((school) => importConflicts(stored, school))).toEqual([]);
  });
});
