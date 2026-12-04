import { describe, expect, it } from "vitest";
import { criterionDots, criterionState, csvToSchools, defaultFilters, distanceKm, eligible, ownVisitCriteria, sameDistrict, schoolSchema, sortByDistance } from "@/lib/schulomat/model";
import { missingSchoolSchema } from "@/lib/schulomat/feedback";
const school = schoolSchema.parse({ id: "rule-test", name: "Test", city: "Bremen", state: "Bremen", type: "Grundschule", schulstufe: "grundschule", upper: null, private: false, source: "Test only" });
describe("Vereinfachte Auswahl und Bewertung", () => {
  it("uses three filled dots for strong matches", () => expect(criterionDots.strong).toBe(3));
  it("uses two filled dots for partial matches", () => expect(criterionDots.partial).toBe(2));
  it("uses one filled dot for neutral information", () => expect(criterionDots.unknown).toBe(1));
  it("uses no filled dot for unmet criteria", () => expect(criterionDots.unmet).toBe(0));
  it("adds own visit criteria only for actual entries", () => expect(ownVisitCriteria(["", "  "])).toEqual([]));
  it("retains entered criteria without dummy rows", () => expect(ownVisitCriteria([" Schulhof ", "", "Schulhof", "Bibliothek"])).toEqual(["Schulhof", "Bibliothek"]));
  it("marks only an explicitly matching district in the same city", () => {
    const home = { display_name: "", addressdetails: { city: "Bremen", suburb: "Neustadt" } };
    expect(sameDistrict({ ...school, stadtteil: " Neustadt " }, home)).toBe(true);
    expect(sameDistrict({ ...school, stadtteil: "Neustadt", city: "Hamburg" }, home)).toBe(false);
    expect(sameDistrict(school, home)).toBe(false);
    expect(sameDistrict({ ...school, stadtteil: "Neustadt" }, { ...home, addressdetails: { city: "Bremen" } })).toBe(false);
  });
  it("does not give district matches priority over nearer schools", () => {
    const near = { ...school, id: "near", lat: 53.01, lng: 9, stadtteil: "Anderer Stadtteil" };
    const far = { ...school, id: "far", lat: 53.02, lng: 9, stadtteil: "Neustadt" };
    expect(sortByDistance([far, near], { lat: 53, lng: 9 }).map((s) => s.id)).toEqual(["near", "far"]);
  });
  it("retains explicit district information from CSV", () => {
    const result = csvToSchools("schul_id;name;state;city;type;source;stadtteil\ns;Schule;Bremen;Bremen;Oberschule;Amt;Neustadt", []);
    expect(result.schools[0]?.stadtteil).toBe("Neustadt");
  });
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
