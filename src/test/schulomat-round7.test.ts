import { describe, expect, it } from "vitest";
import { deadlineFor, deadlineSteps, stateFromAddress, type Deadline } from "@/lib/schulomat/model";
import { languageOptions, translate } from "@/lib/schulomat/i18n";

const addr = (d: Record<string, string>) => ({ display_name: "", addressdetails: d });
const list: Deadline[] = [
  { state: "Bremen", level: "secondary", period: "Ende Januar", steps: "A\nB\n\nC" },
  { state: "Niedersachsen", level: "primary", period: "Frühjahr", steps: "" },
  { state: "Hamburg", level: "secondary", period: "  ", steps: "X" },
];

describe("Runde 7 – Bundesland & Fristen", () => {
  it("detects the state from Nominatim's ISO code or name", () => {
    expect(stateFromAddress(addr({ "ISO3166-2-lvl4": "DE-HB", state: "Bremen" }))).toBe("Bremen");
    expect(stateFromAddress(addr({ state: "Niedersachsen" }))).toBe("Niedersachsen");
    expect(stateFromAddress(addr({ postcode: "28816" }))).toBeNull();
  });
  it("shows a deadline only for the exact state and level", () => {
    expect(deadlineFor(list, "Bremen", "secondary")?.period).toBe("Ende Januar");
    expect(deadlineFor(list, "Bremen", "primary")).toBeNull();
    expect(deadlineFor(list, "Bayern", "secondary")).toBeNull();
    expect(deadlineFor(list, null, "secondary")).toBeNull();
  });
  it("hides a deadline whose period is empty", () => {
    expect(deadlineFor(list, "Hamburg", "secondary")).toBeNull();
  });
  it("hides maintained primary deadlines without changing the stored entries", () => {
    const entries: Deadline[] = ["Bremen", "Niedersachsen", "Schleswig-Holstein"].map((state) => ({ state, level: "primary", period: "Frühjahr", steps: "Anmelden" }));
    const before = structuredClone(entries);
    for (const entry of entries) expect(deadlineFor(entries, entry.state, "primary")).toBeNull();
    expect(entries).toEqual(before);
  });
  it("splits steps per line", () => {
    const entry = list[0];
    if (!entry) throw new Error("Missing deadline fixture");
    expect(deadlineSteps(entry)).toEqual(["A", "B", "C"]);
  });
  it("translates the deadline hint into all languages", () => {
    for (const { id } of languageOptions.filter((l) => l.id !== "de"))
      expect(translate(id, "Nicht sicher, wie die Anmeldung abläuft? Hier klicken")).not.toContain("Hier klicken");
  });
});
