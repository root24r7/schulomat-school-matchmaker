import { describe, expect, it } from "vitest";
import { criteriaFor, criterionDots, printCriterion } from "@/lib/schulomat/model";

describe("Handwritten PDF criteria", () => {
  const missingFeatures: Partial<Record<string, number>> = {};
  for (const level of ["primary", "secondary"] as const) {
    for (const criterion of criteriaFor(level)) {
      it(`offers a visit field for missing ${level} ${criterion.id}`, () => {
        expect(printCriterion(missingFeatures[criterion.id])).toEqual({ state: "unknown", selfFill: true });
      });
    }
  }
  it("keeps strong green and three filled dots for rating 2", () => {
    const cell = printCriterion(2);
    expect(cell).toEqual({ state: "strong", selfFill: false });
    expect(criterionDots[cell.state]).toBe(3);
  });
  it("keeps light green and two filled dots for rating 1", () => {
    const cell = printCriterion(1);
    expect(cell).toEqual({ state: "partial", selfFill: false });
    expect(criterionDots[cell.state]).toBe(2);
  });
  it("keeps missing data neutral with one dot, not an invented rating", () => {
    const cell = printCriterion(undefined);
    expect(cell.state).toBe("unknown");
    expect(criterionDots[cell.state]).toBe(1);
  });
  it("keeps explicit zero red with no filled dots and no missing-data field", () => {
    const cell = printCriterion(0);
    expect(cell).toEqual({ state: "unmet", selfFill: false });
    expect(criterionDots[cell.state]).toBe(0);
  });
});