import { describe, expect, it } from "vitest";
import {
  catalogStats,
  csvToSchools,
  defaultFilters,
  distanceKm,
  eligibleInRadius,
  MAX_FAVORITES,
  schoolSchema,
  schoolsToCsv,
  toggleFavorite,
  withinRadius,
} from "@/lib/schulomat/model";
import { languageOptions, translate } from "@/lib/schulomat/i18n";

const home = { lat: 53.075, lng: 8.807 };
const mk = (id: string, lat: number | null = 53.08, lng: number | null = 8.81) =>
  schoolSchema.parse({
    id,
    name: `Schule ${id}`,
    state: "Bremen",
    city: "Bremen",
    type: "Oberschule",
    upper: true,
    private: false,
    source: "Test",
    times: { bike: 10 },
    lat,
    lng,
  });

describe("Runde 8 – strenger Umkreis", () => {
  it("accepts a school exactly at the radius and rejects one beyond it", () => {
    const school = mk("near");
    const distance = distanceKm(home, { lat: school.lat!, lng: school.lng! });
    expect(withinRadius(school, home, distance)).toBe(true);
    expect(withinRadius(school, home, distance - 0.001)).toBe(false);
  });
  it("never admits a school without coordinates or outside the radius, even when pinned", () => {
    expect(eligibleInRadius(mk("unknown", null, null), defaultFilters, home)).toBe(false);
    const far = { ...mk("far", 53.2, 8.9), id: "far" };
    expect(eligibleInRadius(far, { ...defaultFilters, radiusKm: 3, pinned: ["far"] }, home)).toBe(false);
  });
  it("keeps the state border until neighboring states are enabled", () => {
    const acrossBorder = { ...mk("border"), state: "Niedersachsen" };
    expect(eligibleInRadius(acrossBorder, { ...defaultFilters, neighbors: false }, home)).toBe(false);
    expect(eligibleInRadius(acrossBorder, { ...defaultFilters, neighbors: true }, home)).toBe(true);
  });
});

describe("Runde 8 – Merkliste", () => {
  it("stores at most four favorites and toggles one off", () => {
    expect(MAX_FAVORITES).toBe(4);
    const four = toggleFavorite(["a", "b", "c"], "d");
    expect(four).toEqual(["a", "b", "c", "d"]);
    expect(toggleFavorite(four, "e")).toEqual(four);
    expect(toggleFavorite(four, "b")).toEqual(["a", "c", "d"]);
  });
});

describe("Runde 8 – Master-CSV und Statistik", () => {
  it("exports schul_id and updates that existing key without a duplicate", () => {
    const old = { ...mk("school-1"), features: { fullDay: 2, profile: 2, building: 1 } };
    const csv = schoolsToCsv([old]);
    expect(csv.split("\n")[0]?.startsWith("schul_id;")).toBe(true);
    const result = csvToSchools(csv, [old]);
    expect(result.updates).toEqual([old.name]);
    expect(result.schools).toHaveLength(1);
    expect(result.schools[0]?.features).toEqual({ fullDay: 2, profile: 2, building: 1 });
    expect(result.duplicates).toEqual([]);
  });
  it("adds a new schul_id and still accepts legacy id uploads", () => {
    const master = "schul_id;name;state;city;type;source\nnew-1;Neue Schule;Bremen;Bremen;Oberschule;Test";
    expect(csvToSchools(master, []).schools[0]?.id).toBe("new-1");
    const legacy = "id;name;state;city;type;source\nold-1;Alte Schule;Bremen;Bremen;Oberschule;Test";
    expect(csvToSchools(legacy, []).schools[0]?.id).toBe("old-1");
  });
  it("reports the total and every federal state after upload", () => {
    const stats = catalogStats([mk("a"), { ...mk("b"), state: "Niedersachsen" }]);
    expect(stats.total).toBe(2);
    expect(stats.perState["Bremen"]).toBe(1);
    expect(stats.perState["Niedersachsen"]).toBe(1);
    expect(Object.keys(stats.perState)).toHaveLength(16);
  });
});

describe("Runde 8 – alle Sprachen", () => {
  it.each(languageOptions.filter((language) => language.id !== "de").map((language) => language.id))(
    "translates the new radius, privacy and favorites texts in %s",
    (language) => {
      const samples = [
        "Datenschutz-Garantie: Deine Adresse wird nicht gespeichert, sondern nur lokal im Browser zur Entfernungsberechnung genutzt.",
        "Meine Merkliste ({count})",
        "Schulweg prüfen (ÖPNV & Rad)",
        "Im gewählten Umkreis von {radius} km wurden {count} Schulen gefunden. Vergrößere den Radius für mehr weiterführende Schulen in der Umgebung – oder prüfe für Grundschulen deinen zuständigen Schulbezirk vor Ort.",
      ];
      for (const sample of samples) expect(translate(language, sample)).not.toBe(sample);
    },
  );
});
