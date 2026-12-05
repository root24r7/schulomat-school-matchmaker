/** Local estimates only: never request routes or change radius/scoring eligibility. */
export function schoolJourneyEstimates(distanceKm: number | undefined) {
  if (distanceKm === undefined || !Number.isFinite(distanceKm) || distanceKm < 0) return null;
  return {
    distanceKm,
    bicycleMinutes: Math.round((distanceKm * 1.25 / 14) * 60),
    busMinutes: Math.round((distanceKm * 1.45 / 18) * 60 + 6),
  };
}