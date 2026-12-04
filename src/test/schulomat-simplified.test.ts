import { describe, expect, it } from "vitest";
import { criterionState, defaultFilters, distanceKm, eligible, schoolSchema } from "@/lib/schulomat/model";
import { missingSchoolSchema } from "@/lib/schulomat/feedback";
const school = schoolSchema.parse({ id: "rule-test", name: "Test", city: "Bremen", state: "Bremen", type: "Grundschule", schulstufe: "grundschule", upper: null, private: false, source: "Test only" });
describe("Vereinfachte Auswahl und Bewertung", () => {
  it("ignores Abitur for primary schools", () => expect(eligible(school, { ...defaultFilters, level: "primary", goal: "abitur" })).toBe(true));
  it("calculates straight-line distance without transport data", () => expect(distanceKm({ lat: 53, lng: 9 }, { lat: 53.01, lng: 9 })).toBeCloseTo(1.11195, 4));
  it("classifies rating 2 as strongly met", () => expect(criterionState(2)).toBe("strong"));
  it("classifies rating 1 as partial", () => expect(criterionState(1)).toBe("partial"));
  it("classifies unknown as neutral, not unmet", () => expect(criterionState(undefined)).toBe("unknown"));
  it("classifies an explicit 0 as unmet", () => expect(criterionState(0)).toBe("unmet"));
});
describe("Fehlende Schule melden", () => {
  it("creates a feedback payload without creating a catalog school", () => {
    expect(missingSchoolSchema.parse({ name: " Musterschule ", city: " Bremen ", note: "Website prüfen" })).toEqual({ schoolId: null, schoolName: "Musterschule", message: "Fehlende Schule: Musterschule\nOrt: Bremen\nWebsite prüfen" });
  });
  it("requires a school name", () => expect(missingSchoolSchema.safeParse({ name: " ", city: "Bremen", note: "" }).success).toBe(false));
  it("requires the town", () => expect(missingSchoolSchema.safeParse({ name: "Schule", city: " ", note: "" }).success).toBe(false));
  it("never exceeds the existing 300-character feedback limit", () => expect(missingSchoolSchema.safeParse({ name: "Schule", city: "Bremen", note: "x".repeat(300) }).success).toBe(false));
});
