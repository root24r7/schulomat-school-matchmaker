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
  schoolSchema.parse({ id, name: `Schule ${id}`, state: "Bremen", city: "Bremen", type: "Gymnasium", upper: true, private: false, source: "Test", ...extra });
const today = new Date(2026, 11, 3);

describe("Ergebnis-Auswahl", () => {
  const list = ["a", "b", "c", "d", "e", "f", "g"].map((id) => mk(id));
  it("shows the top 5 automatically", () =>
    expect(selectSchools(list, list, []).top.map((s) => s.id)).toEqual(["a", "b", "c", "d", "e"]));
  it("allows at most 3 extra schools", () => expect(addExtra(["x", "y", "z"], "w")).toEqual(["x", "y", "z"]));
  it("adds extras after the top 5 without duplicates", () =>
    expect(selectSchools(list, list, ["a", "g"]).all.map((s) => s.id)).toEqual(["a", "b", "c", "d", "e", "g"]));
  it("gives at most 3 reasons from chosen priorities", () => {
    let p = initialPriorities();
    for (const id of ["mint", "sport", "music", "art"]) p = setPriority(p, id, 2);
    expect(matchReasons(mk("r", { features: { mint: 2, sport: 2, music: 2, art: 2 } }), p)).toHaveLength(3);
  });
});

describe("Termine & Aktualität", () => {
  it("shows 'Neuer Termin folgt' for past dates", () =>
    expect(eventLabel("2026-11-01", today)).toBe("Neuer Termin folgt"));
  it("shows future dates", () => expect(eventLabel("2027-01-15", today)).toBe("15.01.2027"));
  it("flags reviews older than 12 months", () =>
    expect(reviewReasons(mk("o", { zuletzt_geprueft: "2025-11-01" }), today)).toContain("Prüfung älter als 12 Monate"));
  it("flags secondary schools not checked since 1 October", () =>
    expect(reviewReasons(mk("s", { zuletzt_geprueft: "2026-09-01" }), today)).toContain("Stichtag 1. Oktober überschritten"));
  it("flags primary schools not checked since 1 July", () =>
    expect(reviewReasons(mk("p", { schulstufe: "Grundschule", zuletzt_geprueft: "2026-06-15" }), today)).toContain("Stichtag 1. Juli überschritten"));
  it("is up to date when checked recently", () =>
    expect(reviewReasons(mk("u", { zuletzt_geprueft: "2026-10-15" }), today)).toEqual([]));
  it("flags expired open days", () =>
    expect(reviewReasons(mk("t", { zuletzt_geprueft: "2026-10-15", tag_der_offenen_tuer: "2026-11-20" }), today)).toContain("Tag der offenen Tür abgelaufen"));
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
