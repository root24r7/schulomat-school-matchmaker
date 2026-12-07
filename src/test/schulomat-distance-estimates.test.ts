import { describe, expect, it } from "vitest";
import { schoolGoogleMapsRoute, schoolJourneyEstimates } from "@/lib/schulomat/distance-estimates";

describe("School journey estimates from straight-line kilometres", () => {
  it("uses bicycle distance factor 1.25, speed 14 km/h and whole-minute rounding", () => {
    expect(schoolJourneyEstimates(2.1)?.bicycleMinutes).toBe(11);
    expect(schoolJourneyEstimates(5)?.bicycleMinutes).toBe(27);
  });
  it("omits the bicycle estimate strictly above 5 km", () => {
    expect(schoolJourneyEstimates(5.000001)?.bicycleMinutes).toBeNull();
    expect(schoolJourneyEstimates(10)).toEqual({ distanceKm: 10, bicycleMinutes: null });
  });
  it("rounds half a minute upwards for bicycles", () => {
    expect(schoolJourneyEstimates(0.09333333333333334)?.bicycleMinutes).toBe(1);
    expect(schoolJourneyEstimates(0.09)?.bicycleMinutes).toBe(0);
  });
  it("does not use rounded displayed distance to admit an over-5-km estimate", () => {
    expect(schoolJourneyEstimates(5.01)?.bicycleMinutes).toBeNull();
  });
  it("uses full precision distance, not the displayed rounded kilometres", () => {
    expect(schoolJourneyEstimates(2.14)).toEqual({ distanceKm: 2.14, bicycleMinutes: 11 });
  });
  it("does not add a buffer at zero distance", () => {
    expect(schoolJourneyEstimates(0)).toEqual({ distanceKm: 0, bicycleMinutes: 0 });
  });
  it("hands the confirmed origin and school coordinates to Maps without choosing mode or time", () => {
    const link = schoolGoogleMapsRoute({ lat: 53.08, lng: 8.8 }, { lat: 53.1, lng: 8.9 });
    if (!link) throw new Error("Missing route link");
    const url = new URL(link);
    expect(url.origin).toBe("https://www.google.com");
    expect(url.searchParams.get("origin")).toBe("53.08,8.8");
    expect(url.searchParams.get("destination")).toBe("53.1,8.9");
    expect(url.searchParams.get("api")).toBe("1");
    expect(url.searchParams.has("travelmode")).toBe(false);
    expect(url.searchParams.has("departure_time")).toBe(false);
  });
  it("does not manufacture a Maps destination for missing or invalid coordinates", () => {
    expect(schoolGoogleMapsRoute({ lat: 53, lng: 8 }, null)).toBeNull();
    expect(schoolGoogleMapsRoute(undefined, { lat: 53, lng: 8 })).toBeNull();
    expect(schoolGoogleMapsRoute({ lat: NaN, lng: 8 }, { lat: 53, lng: 8 })).toBeNull();
  });
  it.each([undefined, NaN, Infinity, -1])("does not invent times for invalid/missing distance %s", distance => {
    expect(schoolJourneyEstimates(distance)).toBeNull();
  });
});