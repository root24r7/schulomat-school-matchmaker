export type JourneyCoordinates = { lat: number; lng: number };
export const MAX_BICYCLE_ESTIMATE_KM = 5;

/** Local estimates only: never request routes or change radius/scoring eligibility. */
export function schoolJourneyEstimates(distanceKm: number | undefined) {
  if (distanceKm === undefined || !Number.isFinite(distanceKm) || distanceKm < 0) return null;
  return {
    distanceKm,
    bicycleMinutes: distanceKm <= MAX_BICYCLE_ESTIMATE_KM ? Math.round((distanceKm * 1.25 / 14) * 60) : null,
  };
}

/** A user-opened route link; no transport mode, departure time or automatic request. */
export function schoolGoogleMapsRoute(origin: JourneyCoordinates | null | undefined, destination: JourneyCoordinates | null | undefined) {
  const valid = (point: JourneyCoordinates | null | undefined): point is JourneyCoordinates =>
    Boolean(point && Number.isFinite(point.lat) && Number.isFinite(point.lng) && Math.abs(point.lat) <= 90 && Math.abs(point.lng) <= 180);
  if (!valid(origin) || !valid(destination)) return null;
  const url = new URL("https://www.google.com/maps/dir/");
  url.searchParams.set("api", "1");
  url.searchParams.set("origin", `${origin.lat},${origin.lng}`);
  url.searchParams.set("destination", `${destination.lat},${destination.lng}`);
  return url.toString();
}