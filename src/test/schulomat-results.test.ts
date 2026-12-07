import { describe, expect, it } from "vitest";
import {
  addExtra,
  csvToSchools,
  eventLabel,
  matchReasons,
  reviewReasons,
  schoolSchema,
  schoolsToCsv,
  selectSchools,
  selectedCriteria,
  toggleCriterion,
  initialPriorities,
  setPriority,
} from "@/lib/schulomat/model";

const mk = (id: string, extra: Record<string, unknown> = {}) =>
  schoolSchema.parse({
    id,
    name: `Schule ${id}`,
    state: "Bremen",
    city: "Bremen",
    type: "Gymnasium",
    upper: true,
    private: false,
    source: "Test",
    ...extra,
  });
const today = new Date(2026, 11, 3);

describe("Ergebnis-Auswahl", () => {
  const list = ["a", "b", "c", "d", "e", "f", "g"].map((id) => mk(id));
  it("shows the top 5 automatically", () =>
    expect(selectSchools(list, list, []).top.map((s) => s.id)).toEqual(["a", "b", "c", "d", "e"]));
  it("removes a deselected recommendation from comparison and print without promoting another school", () => {
    const selection = selectSchools(list, list, ["g"], false, ["b"]);
    expect(selection.top.map((s) => s.id)).toEqual(["a", "b", "c", "d", "e"]);
    expect(selection.all.map((s) => s.id)).toEqual(["a", "c", "d", "e", "g"]);
  });
  it("lists only the criteria the household selected, even when a school offers more", () => {
    const priorities = toggleCriterion(initialPriorities(), "languages", true);
    expect(selectedCriteria(priorities, "secondary").map(({ id }) => id)).toEqual(["languages"]);
    expect(selectedCriteria(initialPriorities(), "secondary")).toEqual([]);
  });
  it("allows at most 3 extra schools", () =>
    expect(addExtra(["x", "y", "z"], "w")).toEqual(["x", "y", "z"]));
  it("adds extras after the top 5 without duplicates", () =>
    expect(selectSchools(list, list, ["a", "g"]).all.map((s) => s.id)).toEqual([
      "a",
      "b",
      "c",
      "d",
      "e",
      "g",
    ]));
  it("gives at most 3 reasons from chosen priorities", () => {
    let p = initialPriorities();
    for (const id of ["languages", "music", "practice", "eco"]) p = setPriority(p, id, 2);
    expect(
      matchReasons(mk("r", { features: { languages: 2, music: 2, practice: 2, eco: 2 } }), p),
    ).toHaveLength(3);
  });
});

describe("Termine & Aktualität", () => {
  it("hides past dates entirely", () =>
    expect(eventLabel("2026-11-01", today)).toBeNull());
  it("shows future dates", () => expect(eventLabel("2027-01-15", today)).toBe("15.01.2027"));
  it("flags reviews older than 12 months", () =>
    expect(reviewReasons(mk("o", { zuletzt_geprueft: "2025-11-01" }), today)).toContain(
      "Prüfung älter als 12 Monate",
    ));
  it("flags secondary schools not checked since 1 October", () =>
    expect(reviewReasons(mk("s", { zuletzt_geprueft: "2026-09-01" }), today)).toContain(
      "Stichtag 1. Oktober überschritten",
    ));
  it("flags primary schools not checked since 1 July", () =>
    expect(
      reviewReasons(mk("p", { schulstufe: "Grundschule", zuletzt_geprueft: "2026-06-15" }), today),
    ).toContain("Stichtag 1. Juli überschritten"));
  it("is up to date when checked recently", () =>
    expect(reviewReasons(mk("u", { zuletzt_geprueft: "2026-10-15" }), today)).toEqual([]));
  it("ignores expired single-school visit dates", () =>
    expect(
      reviewReasons(
        mk("t", { zuletzt_geprueft: "2026-10-15", tag_der_offenen_tuer: "2026-11-20", elterninfoabend: "2026-11-01" }),
        today,
      ),
    ).toEqual([]));
});

describe("CSV", () => {
  it("round-trips; same id updates, same name+city with new id is skipped", () => {
    const csv = schoolsToCsv([mk("a"), mk("b", { name: "Neue; Schule" }), mk("c", { name: "Schule a" })]);
    const res = csvToSchools(csv, [mk("a")]);
    expect(res.schools.map((s) => s.name)).toEqual(["Schule a", "Neue; Schule"]);
    expect(res.updates).toEqual(["Schule a"]);
    expect(res.duplicates).toEqual(["Schule a"]);
  });
  it("rejects missing required columns", () =>
    expect(csvToSchools("id;name\nx;y", []).errors[0]).toContain("Pflichtspalten fehlen"));
});

import {
  csvToSchools as csvParse,
  defaultFilters as df,
  eligible as isEligible,
  schoolSchema as sch,
  initialPriorities as initP,
  modeLabels as ml,
} from "@/lib/schulomat/model";
describe("Schul-O-Mat – Grundschul-Weiche", () => {
  const base = sch.parse({
    id: "g",
    name: "GS",
    state: "Bremen",
    city: "Bremen",
    type: "Grundschule",
    upper: null,
    private: false,
    times: { bike: 5 },
    source: "T",
    schulstufe: "grundschule",
  });
  it("primary mode shows primary schools, ignoring Abitur rules", () =>
    expect(isEligible(base, { ...df, level: "primary", goal: "abitur" })).toBe(true));
  it("secondary mode hides primary schools, even if pinned", () =>
    expect(isEligible(base, { ...df, pinned: ["g"] })).toBe(false));
  it("primary mode hides secondary schools", () =>
    expect(isEligible({ ...base, schulstufe: "weiterfuehrend" }, { ...df, level: "primary" })).toBe(
      false,
    ));
  it("both levels offer the eco criterion", () => {
    expect(initP("primary")).toHaveProperty("eco");
    expect(initP("secondary")).toHaveProperty("eco");
    expect(initP("primary")).toHaveProperty("languages", { value: 0, reviewed: false });
  });
  it("labels transit options clearly", () => {
    expect(ml.direct).toBe("Bus / Bahn (ohne Umsteigen)");
    expect(ml.transit).toBe("Bus / Bahn");
  });
  it("CSV oekologisch_nachhaltig accepts only 0–2", () => {
    const h = "id;name;state;city;type;source;schulstufe;oekologisch_nachhaltig";
    expect(
      csvParse(`${h}\nx;X;Bremen;Bremen;GS;T;grundschule;2`, []).schools[0]?.features["eco"],
    ).toBe(2);
    expect(csvParse(`${h}\nx;X;Bremen;Bremen;GS;T;grundschule;5`, []).errors.length).toBe(1);
  });
});
import { criteriaFor as cf } from "@/lib/schulomat/model";
describe("Schul-O-Mat – Kriterien", () => {
  it("secondary mode has 14 main criteria and 3 optional meal criteria, none about degrees", () => {
    const ids = cf("secondary").map((c) => c.label);
    expect(ids).toHaveLength(17);
    expect(ids.some((l) => /Abitur|G8|G9|Mittlere Reife/.test(l))).toBe(false);
  });
  it("primary mode has 14 main criteria and 3 optional meal criteria", () => expect(cf("primary")).toHaveLength(17));
});
import { limitTimes, nextSchoolMorning, csvToSchools as csv2, schoolSchema as sch2 } from "@/lib/schulomat/model";
describe("Schul-O-Mat – Wegzeiten & Daten", () => {
  it("walking only under 15 minutes", () => {
    expect(limitTimes({ walk: 14.4 })).toEqual({ walk: 14 });
    expect(limitTimes({ walk: 15 })).toEqual({});
  });
  it("cycling up to and including 30 minutes", () => {
    expect(limitTimes({ bike: 30 })).toEqual({ bike: 30 });
    expect(limitTimes({ bike: 31 })).toEqual({});
  });
  it("transit arrives 08:00 Berlin on the next weekday", () => {
    expect(nextSchoolMorning(new Date("2026-12-04T12:00:00Z"))).toBe("2026-12-07T07:00:00Z"); // Fri → Mon, winter
    expect(nextSchoolMorning(new Date("2026-06-01T12:00:00Z"))).toBe("2026-06-02T06:00:00Z"); // summer
  });
  it("CSV row with an existing id becomes an update, not a duplicate", () => {
    const old = sch2.parse({ id: "a", name: "A", state: "Bremen", city: "Bremen", type: "GS", upper: null, private: false, source: "T" });
    const r = csv2("id;name;state;city;type;source;tag_der_offenen_tuer\na;A;Bremen;Bremen;GS;T;2027-01-10", [old]);
    expect(r.updates).toEqual(["A"]);
    expect(r.schools).toHaveLength(1);
    expect(r.errors).toEqual([]);
    expect(r.schools[0]?.tag_der_offenen_tuer).toBeNull();
  });
  it("CSV rejects unknown states", () =>
    expect(csv2("id;name;state;city;type;source\nb;B;Bremerhaven;X;GS;T", []).errors[0]).toMatch(/Bundesland/));
});
import { wishSchoolMatches } from "@/lib/schulomat/model";
describe("Wunschschule", () => {
  it("finds schools in the state regardless of radius, excluding other states and listed ids", () => {
    const list = [mk("w1", { name: "Lessing" }), mk("w2", { name: "Lessing Nord", state: "Hamburg" }), mk("w3", { name: "Lessing Süd" })];
    expect(wishSchoolMatches(list, "lessing", "secondary", "Bremen", ["w3"]).map((s) => s.id)).toEqual(["w1"]);
  });
});
import { chunkRows } from "@/lib/schulomat/model";
describe("CSV-Speichern in Paketen", () => {
  it("splits 1,501 rows into 7 packages of at most 250", () => {
    const chunks = chunkRows(Array.from({ length: 1501 }, (_, i) => i));
    expect(chunks).toHaveLength(7);
    expect(chunks.every((c) => c.length <= 250)).toBe(true);
    expect(chunks.flat()).toHaveLength(1501);
  });
});
import { filterAdminSchools } from "@/lib/schulomat/model";
describe("Admin-Tabellenfilter", () => {
  it("matches name, city or postcode", () => {
    const list = [mk("p1", { adresse: "Weg 1, 27749 Delmenhorst" }), mk("p2", { city: "Stuhr" })];
    expect(filterAdminSchools(list, "27749").map((s) => s.id)).toEqual(["p1"]);
    expect(filterAdminSchools(list, "stuhr").map((s) => s.id)).toEqual(["p2"]);
  });
});
import { areaAround, availableStates, distanceKm } from "@/lib/schulomat/model";
describe("Regionales Laden", () => {
  it("loaded area covers the largest 30 km radius in every direction", () => {
    const home = { lat: 53.08, lng: 8.8 };
    const a = areaAround(home);
    expect(distanceKm(home, { lat: a.max_lat, lng: home.lng })).toBeGreaterThan(30);
    expect(distanceKm(home, { lat: home.lat, lng: a.max_lng })).toBeGreaterThan(30);
  });
  it("lists only states with at least one school", () =>
    expect(availableStates([{ state: "Niedersachsen", schools: 2593 }, { state: "Bremen", schools: 125 }, { state: "Bayern", schools: 0 }])).toEqual(["Bremen", "Niedersachsen"]));
});
