import { describe, expect, it } from "vitest";
import { availableCriterionIds, plannedCriteria, pruneUnavailablePriorities, type CriterionAvailability } from "@/lib/schulomat/criterion-availability";
import { initialPriorities, searchStates, selectedCriterionIds, toggleCriterion } from "@/lib/schulomat/model";
const rows: CriterionAvailability[] = [
  { state: "Bremen", level: "secondary", criterion: "mint", entries: 10 },
  { state: "Bremen", level: "secondary", criterion: "sport", entries: 3 },
  { state: "Niedersachsen", level: "secondary", criterion: "sport", entries: 1 },
  { state: "Bremen", level: "primary", criterion: "care", entries: 2 },
];
describe("Evidence-driven state and level criterion selection", () => {
  it("offers Bremen MINT but not unmaintained Niedersachsen MINT", () => {
    expect(availableCriterionIds(rows, ["Bremen"], "secondary").has("mint")).toBe(true);
    expect(availableCriterionIds(rows, ["Niedersachsen"], "secondary").has("mint")).toBe(false);
  });
  it("hides all unmaintained meal wishes and creative profiles, without inferring from canteen data", () => {
    const available = availableCriterionIds([...rows, { state: "Bremen", level: "secondary", criterion: "canteen", entries: 100 }], ["Bremen"], "secondary");
    for (const id of ["halal", "vegetarian", "allergyFriendly", "art", "music", "theater"]) expect(available.has(id)).toBe(false);
  });
  it("does not mix school levels or states", () => {
    expect([...availableCriterionIds(rows, ["Bremen"], "primary")]).toEqual(["care"]);
    expect([...availableCriterionIds(rows, ["Schleswig-Holstein"], "secondary")]).toEqual([]);
  });
  it("requires a confirmed state and excludes unknown/removed fields and zero entry counts", () => {
    expect([...availableCriterionIds(rows, [], "secondary")]).toEqual([]);
    const invalid: CriterionAvailability[] = [{ state: "Bremen", level: "secondary", criterion: "profile", entries: 5 }, { state: "Bremen", level: "secondary", criterion: "mint", entries: 0 }];
    expect([...availableCriterionIds(invalid, ["Bremen"], "secondary")]).toEqual([]);
  });
  it("automatically offers a criterion when a later import supplies explicit state data", () => {
    const after: CriterionAvailability[] = [...rows, { state: "Niedersachsen", level: "secondary", criterion: "mint", entries: 1 }];
    expect(availableCriterionIds(after, ["Niedersachsen"], "secondary").has("mint")).toBe(true);
  });
  it("re-evaluates availability once neighbouring states are included", () => {
    const withNeighbor: CriterionAvailability[] = [...rows, { state: "Niedersachsen", level: "secondary", criterion: "theater", entries: 2 }];
    expect(availableCriterionIds(withNeighbor, searchStates("Bremen", false), "secondary").has("theater")).toBe(false);
    expect(availableCriterionIds(withNeighbor, searchStates("Bremen", true), "secondary").has("theater")).toBe(true);
    expect(availableCriterionIds(withNeighbor, searchStates("Bremen", true), "primary").has("theater")).toBe(false);
  });
  it("clears a selection when the school level changes to one without positive entries", () => {
    const chosen = toggleCriterion(initialPriorities(), "mint", true);
    const reset = pruneUnavailablePriorities(chosen, availableCriterionIds(rows, ["Bremen"], "primary"));
    expect(reset["mint"]).toEqual({ value: 0, reviewed: false });
  });
  it("clears unavailable selections and preserves available ones when switching state", () => {
    const chosen = toggleCriterion(toggleCriterion(initialPriorities(), "mint", true), "sport", true);
    const reset = pruneUnavailablePriorities(chosen, availableCriterionIds(rows, ["Niedersachsen"], "secondary"));
    expect(reset["mint"]).toEqual({ value: 0, reviewed: false });
    expect(reset["sport"]).toEqual({ value: 2, reviewed: true });
    expect(selectedCriterionIds(reset, "secondary")).toEqual(["sport"]);
    expect(pruneUnavailablePriorities(reset, availableCriterionIds(rows, ["Bremen"], "secondary"))["mint"]?.value).toBe(0);
  });
  it("also clears stale meal choices so hidden criteria cannot affect results", () => {
    const chosen = toggleCriterion(toggleCriterion(initialPriorities(), "canteen", true), "halal", true);
    const reset = pruneUnavailablePriorities(chosen, new Set(["canteen"]));
    expect(selectedCriterionIds(reset, "secondary")).toEqual(["canteen"]);
    expect(reset["halal"]?.value).toBe(0);
  });
  it("names planned criteria only while they are not selectable", () => {
    expect(plannedCriteria(new Set(), "secondary").map(({ id }) => id)).toEqual(["halal", "vegetarian", "allergyFriendly", "inclusion", "accessibility"]);
    expect(plannedCriteria(new Set(["halal", "inclusion", "mint"]), "secondary").map(({ id }) => id)).toEqual(["vegetarian", "allergyFriendly", "accessibility"]);
  });
});
