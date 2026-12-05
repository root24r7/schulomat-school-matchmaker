import { describe, expect, it } from "vitest";
import { localPlaces, localPlaceInput, placeSlug, resolveLocalPlace } from "@/lib/schulomat/local-schools";
const row = (stadtteil = "", city = "Bremen", state = "Bremen") => ({ state, city, stadtteil, schulstufe: "weiterfuehrend" });
describe("Public local school pages", () => {
  it("keeps an empty catalog empty without placeholder locations", () => expect(localPlaces([])).toEqual([]));
  it("does not create thin pages with fewer than three recorded schools", () => expect(localPlaces([row(), row()])).toEqual([]));
  it("creates a city page from three actual schools without inventing districts", () => {
    expect(localPlaces([row(), row(), row()])).toEqual([{ state: "Bremen", city: "Bremen", district: "", region: "bremen", ort: "bremen", count: 3, primaryCount: 0, secondaryCount: 3, path: "/schulen/bremen/bremen" }]);
  });
  it("only creates district pages from explicit district values with enough schools", () => {
    const places = localPlaces([row("Neustadt"), row("Neustadt"), row("Neustadt"), row("Mitte")]);
    expect(places.map((place) => place.path)).toEqual(["/schulen/bremen/bremen", "/schulen/bremen/bremen/neustadt"]);
    expect(places[0]?.count).toBe(4);
    expect(places[1]?.count).toBe(3);
  });
  it("counts school levels separately and retains state boundaries", () => {
    const places = localPlaces([{ ...row(), schulstufe: "grundschule" }, row(), row(), row("", "Bremen", "Niedersachsen"), row("", "Bremen", "Niedersachsen"), row("", "Bremen", "Niedersachsen")]);
    expect(places[0]).toMatchObject({ state: "Bremen", primaryCount: 1, secondaryCount: 2 });
    expect(places[1]).toMatchObject({ state: "Niedersachsen", primaryCount: 0, secondaryCount: 3 });
  });
  it("ignores invalid states, empty cities and ambiguous slug collisions", () => {
    expect(localPlaces([row("", "", "Bremen"), row("", "", "Bremen"), row("", "", "Bremen")])).toEqual([]);
    expect(localPlaces([row("", "Bremen", "unbekannt"), row("", "Bremen", "unbekannt"), row("", "Bremen", "unbekannt")])).toEqual([]);
    expect(localPlaces([row("", "Straße"), row("", "Straße"), row("", "Straße"), row("", "Strasse"), row("", "Strasse"), row("", "Strasse")])).toEqual([]);
  });
  it("only resolves existing public city/district records", () => {
    const places = localPlaces([row(), row(), row()]);
    expect(resolveLocalPlace(places, { region: "bremen", ort: "bremen" })?.count).toBe(3);
    expect(resolveLocalPlace(places, { region: "bremen", ort: "bremen", bezirk: "neustadt" })).toBeNull();
  });
  it("validates URL inputs and handles umlauts without unsafe paths", () => {
    expect(placeSlug("Schleswig-Holstein")).toBe("schleswig-holstein");
    expect(placeSlug("Lübeck / St. Jürgen")).toBe("luebeck-st-juergen");
    expect(localPlaceInput.safeParse({ region: "bremen", ort: "../private" }).success).toBe(false);
  });
  it("merges casing/spacing variants while retaining exact query values", () => {
    const places = localPlaces([row(), row("", "bremen", "bremen"), row("", "Bremen ")]);
    expect(places).toHaveLength(1);
    expect(places[0]).toMatchObject({ count: 3, state: "Bremen", city: "Bremen", stateValues: ["Bremen", "bremen"], cityValues: ["Bremen", "bremen", "Bremen "] });
  });
  it("does not generate a district duplicate of the whole city list", () => {
    expect(localPlaces([row("Neustadt"), row("Neustadt"), row("Neustadt")]).map((place) => place.path)).toEqual(["/schulen/bremen/bremen"]);
  });
});