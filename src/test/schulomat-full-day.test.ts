import { describe, expect, it } from "vitest";
import { defaultFilters, eligible, initialPriorities, isFullDaySchool, schoolSchema, toggleCriterion, wantsFullDayOnly } from "@/lib/schulomat/model";
import { selectRadiusResults } from "@/lib/schulomat/radius-search";

const home = { lat: 53.08, lng: 8.8 };
const school = (id: string, features: Record<string, number>, schulstufe = "weiterfuehrend") =>
  schoolSchema.parse({ id, name: id, state: "Bremen", city: "Bremen", type: "Oberschule", source: "CSV", upper: false, private: false, schulstufe, lat: 53.08, lng: 8.81, features });

describe("Ganztagsschule als Pflichtwunsch", () => {
  const yes = school("ja", { fullDay: 1 });
  const no = school("nein", { fullDay: 0 });
  const unknown = school("offen", {});

  it("zählt nur positive Einträge als Ganztagsschule", () => {
    expect(isFullDaySchool(yes)).toBe(true);
    expect(isFullDaySchool(school("voll", { fullDay: 2 }))).toBe(true);
    expect(isFullDaySchool(no)).toBe(false);
    expect(isFullDaySchool(unknown)).toBe(false);
  });
  it("nutzt bei Grundschulen den Betreuungs-Eintrag", () => {
    expect(isFullDaySchool(school("gs", { care: 2 }, "grundschule"))).toBe(true);
    expect(isFullDaySchool(school("gs2", { fullDay: 2 }, "grundschule"))).toBe(false);
  });
  it("wichtig: schließt Nein und Keine Angabe aus", () => {
    const filters = { ...defaultFilters, fullDayOnly: true };
    expect([yes, no, unknown].filter((s) => eligible(s, filters)).map((s) => s.id)).toEqual(["ja"]);
    expect(selectRadiusResults([yes, no, unknown], filters, home).matches.map((s) => s.id)).toEqual(["ja"]);
  });
  it("egal: behält alle Schulen", () => {
    expect([yes, no, unknown].filter((s) => eligible(s, defaultFilters))).toHaveLength(3);
  });
  it("leitet den Pflichtwunsch aus der Auswahl der Schulstufe ab", () => {
    expect(wantsFullDayOnly(initialPriorities("primary"), "primary")).toBe(false);
    expect(wantsFullDayOnly(toggleCriterion(initialPriorities("primary"), "care", true), "primary")).toBe(true);
    expect(wantsFullDayOnly(toggleCriterion(initialPriorities("secondary"), "fullDay", true), "secondary")).toBe(true);
  });
});
