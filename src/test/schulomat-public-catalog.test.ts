import { describe, expect, it } from "vitest";
import { isPublicCatalogState, publicCatalogRows } from "@/lib/schulomat/public-catalog";
import { localPlaces } from "@/lib/schulomat/local-schools";

describe("Editorial public release is Bremen-only", () => {
  it("releases the state of Bremen", () => expect(isPublicCatalogState("Bremen")).toBe(true));
  it.each(["Niedersachsen", "Schleswig-Holstein"])("keeps %s out of public school rows and state counts", (state) => {
    expect(isPublicCatalogState(state)).toBe(false);
    const schools = [{ state, id: "paused" }, { state: "Bremen", id: "released" }];
    expect(publicCatalogRows(schools)).toEqual([{ state: "Bremen", id: "released" }]);
    expect(publicCatalogRows([{ state, schools: 100 }, { state: "Bremen", schools: 123 }]))
      .toEqual([{ state: "Bremen", schools: 123 }]);
    expect(schools).toHaveLength(2);
  });
  it.each(["Niedersachsen", "Schleswig-Holstein"])("does not generate public local pages or sitemap places for %s", (state) => {
    const rows = Array.from({ length: 3 }, () => ({ state, city: "Ort", stadtteil: "", schulstufe: "weiterfuehrend" }));
    expect(localPlaces(rows)).toEqual([]);
    expect(localPlaces(rows.map((row) => ({ ...row, state: "Bremen" }))).map((place) => place.path))
      .toEqual(["/schulen/bremen/ort"]);
  });
  it("does not expose paused criterion availability", () => {
    const rows = [{ state: "Niedersachsen", criterion: "mint", entries: 32 }, { state: "Bremen", criterion: "mint", entries: 11 }];
    expect(publicCatalogRows(rows)).toEqual([{ state: "Bremen", criterion: "mint", entries: 11 }]);
  });
});