import { describe, expect, it } from "vitest";
import { schoolJourneyEstimates } from "@/lib/schulomat/distance-estimates";

describe("School journey estimates from straight-line kilometres", () => {
  it("uses bicycle distance factor 1.25, speed 14 km/h and whole-minute rounding", () => {
    expect(schoolJourneyEstimates(2.1)?.bicycleMinutes).toBe(11);
    expect(schoolJourneyEstimates(10)?.bicycleMinutes).toBe(54);
  });
  it("uses bus distance factor 1.45, speed 18 km/h plus six minutes before rounding", () => {
    expect(schoolJourneyEstimates(2.1)?.busMinutes).toBe(16);
    expect(schoolJourneyEstimates(10)?.busMinutes).toBe(54);
  });
  it("rounds half a minute upwards for bicycles", () => {
    expect(schoolJourneyEstimates(0.09333333333333334)?.bicycleMinutes).toBe(1);
    expect(schoolJourneyEstimates(0.09)?.bicycleMinutes).toBe(0);
  });
  it("rounds half a minute upwards after adding the bus buffer", () => {
    expect(schoolJourneyEstimates(1.5517241379310345)?.busMinutes).toBe(14);
    expect(schoolJourneyEstimates(1.55)?.busMinutes).toBe(13);
  });
  it("uses full precision distance, not the displayed rounded kilometres", () => {
    expect(schoolJourneyEstimates(2.14)).toEqual({ distanceKm: 2.14, bicycleMinutes: 11, busMinutes: 16 });
  });
  it("retains the buffer at zero distance", () => {
    expect(schoolJourneyEstimates(0)).toEqual({ distanceKm: 0, bicycleMinutes: 0, busMinutes: 6 });
  });
  it.each([undefined, NaN, Infinity, -1])("does not invent times for invalid/missing distance %s", distance => {
    expect(schoolJourneyEstimates(distance)).toBeNull();
  });
});