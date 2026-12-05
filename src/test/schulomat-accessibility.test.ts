import { describe, expect, it } from "vitest";
import { availableCriterionIds, criterionAvailabilityFromSchools, pruneUnavailablePriorities } from "@/lib/schulomat/criterion-availability";
import { criterionPreferenceHits, criterionState, csvToSchools, initialPriorities, matchScore, schoolSchema, schoolsToCsv, toggleCriterion } from "@/lib/schulomat/model";
import { mergeImportedSchool } from "@/lib/schulomat/geocoding";

const make = (state = "Bremen", features: Record<string, number> = {}) => schoolSchema.parse({
  id: "existing", name: "Vorhandene Schule", city: "Ort", state, type: "Oberschule", source: "Amtliche Liste",
  upper: null, private: false, features, lat: 53, lng: 9, adresse: "Schulstraße 1",
});
const imported = (status: string, column = "barrierefreiheit_status", stored = make()) => {
  const result = csvToSchools(`schul_id;${column}\nexisting;${status}`, [stored]);
  expect(result.errors).toEqual([]);
  const school = result.schools[0];
  if (!school) throw new Error("Missing imported school");
  return { school, merged: mergeImportedSchool(stored, school), result };
};

describe("Documented inclusion and accessibility", () => {
  it.each(["Bremen", "Niedersachsen", "Schleswig-Holstein"])("uses the same status mappings in %s", (state) => {
    const result = csvToSchools('schul_id;inklusion_status;barrierefreiheit_status\nexisting;inklusiv;teilweise barrierefrei', [make(state)]);
    expect(result.errors).toEqual([]);
    expect(result.schools[0]?.features).toEqual({ inclusion: 2, accessibility: 1 });
    expect(criterionPreferenceHits(result.schools[0] ?? make(), ["inclusion", "accessibility"])).toBe(2);
  });
  it.each(["barrierefrei", "teilweise barrierefrei", "Aufzug", "Fahrstuhl", "rollstuhlgerechtes WC", "Rampe", "Rampen", "Aufzug, Rampe", "Aufzug/Fahrstuhl", "Aufzug und Rampe"])("recognizes explicit accessibility evidence %s as one fulfilled hit", (status) => {
    const { school } = imported(status);
    expect(criterionState(school.features["accessibility"])).toBe("fulfilled");
    expect(criterionPreferenceHits(school, ["accessibility"])).toBe(1);
  });
  it.each(["inklusiv", "Inklusionsschule", "inklusiver Unterricht", "gemeinsames Lernen"])("recognizes explicit inclusion evidence %s", (status) => {
    expect(imported(status, "inklusion_status").school.features["inclusion"]).toBe(2);
  });
  it.each(["Keine Angabe", "Aufzug geplant", "kein Aufzug", "nicht bestätigt", "vielleicht barrierefrei"])("does not invent accessibility from %s", (status) => {
    const { school } = imported(status);
    expect(school.features["accessibility"]).toBeUndefined();
    expect(criterionPreferenceHits(school, ["accessibility"])).toBe(0);
    expect(matchScore(school, toggleCriterion(initialPriorities(), "accessibility", true))).toEqual({ percent: null, coverage: 0 });
  });
  it("keeps an explicit non-accessible school distinct from unknown", () => {
    const { school } = imported("nicht barrierefrei");
    expect(school.features["accessibility"]).toBe(0);
    expect(criterionState(school.features["accessibility"])).toBe("unmet");
  });
  it("never infers status from a building description, school type or hint alone", () => {
    const stored = { ...make(), type: "Förderschule", building: "Aufzug vorhanden", special: "Gemeinsames Lernen" };
    const { merged } = imported("Aufzug vorhanden", "barrierefreiheit_hinweis", stored);
    expect(merged.barrierefreiheit_hinweis).toBe("Aufzug vorhanden");
    expect(merged.features).toEqual({});
    expect(criterionAvailabilityFromSchools([merged])).toEqual([]);
  });
  it.each(["inklusion_status", "barrierefreiheit_status"])("preserves existing %s on blank updates and clears only an explicit missing entry", (column) => {
    const id = column === "inklusion_status" ? "inclusion" : "accessibility";
    const stored = make("Bremen", { inclusion: 2, accessibility: 1, mint: 1 });
    expect(imported("", column, stored).merged.features).toEqual(stored.features);
    const cleared = imported("Keine Angabe", column, stored).merged;
    expect(cleared.features[id]).toBeUndefined();
    expect(cleared.features["mint"]).toBe(1);
    expect(cleared.features[id === "inclusion" ? "accessibility" : "inclusion"]).toBe(id === "inclusion" ? 1 : 2);
  });
  it("updates by exact name and city without creating or overwriting unrelated school facts", () => {
    const stored = make("Bremen", { mint: 1 });
    const result = csvToSchools('name;city;state;inklusion_status;barrierefreiheit_status;barrierefreiheit_hinweis;adresse;schwerpunkt_sport\nVorhandene Schule;Ort;Bremen;ja;Rampe;Nur Eingang;Andere Straße 2;2', [stored]);
    expect(result.errors).toEqual([]);
    expect(result.updates).toEqual([stored.name]);
    const school = result.schools[0];
    if (!school) throw new Error("Missing patch");
    const merged = mergeImportedSchool(stored, school);
    expect(merged.id).toBe(stored.id);
    expect(merged.adresse).toBe(stored.adresse);
    expect(merged.features).toEqual({ mint: 1, inclusion: 2, accessibility: 1 });
    expect(merged.barrierefreiheit_hinweis).toBe("Nur Eingang");
  });
  it("rejects unknown, ambiguous or cross-state names in minimal patches", () => {
    const stored = make();
    for (const [name, state, existing] of [
      ["Unbekannte Schule", "Bremen", [stored]],
      [stored.name, "Niedersachsen", [stored]],
      [stored.name, "Bremen", [stored, { ...stored, id: "second" }]],
    ] as const) {
      const result = csvToSchools(`name;city;state;barrierefreiheit_status\n${name};Ort;${state};Rampe`, [...existing]);
      expect(result.schools).toEqual([]);
      expect(result.errors.length).toBeGreaterThan(0);
    }
  });
  it("roundtrips both dedicated statuses and the optional note without changing their values", () => {
    const stored = { ...make("Bremen", { inclusion: 0, accessibility: 1 }), barrierefreiheit_hinweis: "Nur Erdgeschoss" };
    const result = csvToSchools(schoolsToCsv([stored]), []);
    expect(result.errors).toEqual([]);
    expect(result.schools[0]?.features).toEqual(stored.features);
    expect(result.schools[0]?.barrierefreiheit_hinweis).toBe("Nur Erdgeschoss");
  });
  it("does not give missing accessibility a minus point when another selected criterion is met", () => {
    const p = toggleCriterion(toggleCriterion(initialPriorities(), "inclusion", true), "accessibility", true);
    expect(matchScore(make("Bremen", { inclusion: 1 }), p)).toEqual({ percent: 100, coverage: 50 });
  });
});

describe("State and level visibility for access criteria", () => {
  it("hides absent criteria and hints, including zero-entry counts", () => {
    const rows = criterionAvailabilityFromSchools([make("Bremen"), { ...make("Niedersachsen"), barrierefreiheit_hinweis: "Aufzug" }]);
    for (const state of ["Bremen", "Niedersachsen", "Schleswig-Holstein"]) expect([...availableCriterionIds(rows, state, "secondary")]).toEqual([]);
  });
  it("automatically reveals imported entries only in their own state and level", () => {
    const rows = criterionAvailabilityFromSchools([make("Bremen", { inclusion: 2, accessibility: 1 }), { ...make("Niedersachsen", { accessibility: 1 }), schulstufe: "grundschule" }]);
    expect([...availableCriterionIds(rows, "Bremen", "secondary")]).toEqual(["inclusion", "accessibility"]);
    expect([...availableCriterionIds(rows, "Bremen", "primary")]).toEqual([]);
    expect([...availableCriterionIds(rows, "Niedersachsen", "primary")]).toEqual(["accessibility"]);
    expect([...availableCriterionIds(rows, "Niedersachsen", "secondary")]).toEqual([]);
  });
  it("counts an explicit zero as maintained data, never as a positive hit", () => {
    const school = make("Schleswig-Holstein", { inclusion: 0 });
    const rows = criterionAvailabilityFromSchools([school]);
    expect(rows).toEqual([{ state: "Schleswig-Holstein", level: "secondary", criterion: "inclusion", entries: 1 }]);
    expect(availableCriterionIds(rows, "Schleswig-Holstein", "secondary").has("inclusion")).toBe(true);
    expect(criterionPreferenceHits(school, ["inclusion"])).toBe(0);
  });
  it("clears both wishes on a move to a state without data and does not reselect them on return", () => {
    const rows = criterionAvailabilityFromSchools([make("Bremen", { inclusion: 2, accessibility: 1 })]);
    const selected = toggleCriterion(toggleCriterion(initialPriorities(), "inclusion", true), "accessibility", true);
    const reset = pruneUnavailablePriorities(selected, availableCriterionIds(rows, "Niedersachsen", "secondary"));
    expect(reset["inclusion"]).toEqual({ value: 0, reviewed: false });
    expect(reset["accessibility"]).toEqual({ value: 0, reviewed: false });
    expect(pruneUnavailablePriorities(reset, availableCriterionIds(rows, "Bremen", "secondary"))["accessibility"]?.value).toBe(0);
  });
});