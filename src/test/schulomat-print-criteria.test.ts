import { describe, expect, it } from "vitest";
import { criteriaFor, printCriterion } from "@/lib/schulomat/model";

describe("Handwritten PDF criteria", () => {
  const missingFeatures: Partial<Record<string, number>> = {};
  for (const level of ["primary", "secondary"] as const) {
    for (const criterion of criteriaFor(level)) {
      it(`offers a visit field for missing ${level} ${criterion.id}`, () => {
        expect(printCriterion(missingFeatures[criterion.id])).toEqual({ state: "unknown", selfFill: true });
      });
    }
  }
  it("uses the fulfilled state for rating 2 without an extra strength level", () => {
    const cell = printCriterion(2);
    expect(cell).toEqual({ state: "fulfilled", selfFill: false });
  });
  it("uses the same fulfilled state for rating 1", () => {
    const cell = printCriterion(1);
    expect(cell).toEqual({ state: "fulfilled", selfFill: false });
  });
  it("keeps missing data open for handwritten notes, not an invented rating", () => {
    const cell = printCriterion(undefined);
    expect(cell).toEqual({ state: "unknown", selfFill: true });
  });
  it("keeps explicit zero red with no filled dots and no missing-data field", () => {
    const cell = printCriterion(0);
    expect(cell).toEqual({ state: "unmet", selfFill: false });
  });
});