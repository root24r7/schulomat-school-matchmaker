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
    for (const id of ["languages", "profile", "practice", "eco"]) p = setPriority(p, id, 2);
    expect(
      matchReasons(mk("r", { features: { languages: 2, profile: 2, practice: 2, eco: 2 } }), p),
    ).toHaveLength(3);
  });
});

describe("Termine & Aktualität", () => {
  it("shows 'Neuer Termin folgt' for past dates", () =>
    expect(eventLabel("2026-11-01", today)).toBe("Neuer Termin folgt"));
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
  it("flags expired open days", () =>
    expect(
      reviewReasons(
        mk("t", { zuletzt_geprueft: "2026-10-15", tag_der_offenen_tuer: "2026-11-20" }),
        today,
      ),
    ).toContain("Tag der offenen Tür abgelaufen"));
});

describe("CSV", () => {
  it("round-trips and skips duplicates", () => {
    const csv = schoolsToCsv([mk("a"), mk("b", { name: "Neue; Schule" })]);
    const res = csvToSchools(csv, [mk("a")]);
    expect(res.schools.map((s) => s.name)).toEqual(["Neue; Schule"]);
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
    expect(initP("primary")).not.toHaveProperty("languages");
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
  it("secondary mode has exactly 9 criteria, none about degrees", () => {
    const ids = cf("secondary").map((c) => c.label);
    expect(ids).toHaveLength(9);
    expect(ids.some((l) => /Abitur|G8|G9|Mittlere Reife/.test(l))).toBe(false);
  });
  it("primary mode has 6 criteria", () => expect(cf("primary")).toHaveLength(6));
});
