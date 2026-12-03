import { limitTimes, nextSchoolMorning } from "./model";

type Point = { lat: number; lng: number };
const UA = { "User-Agent": "Schul-O-Mat/1.0 (Schulvergleich)" };
const SPEED = { walk: 4.5, bike: 14 }; // km/h, as agreed with the operator

/** Real route distances via the OSM routing servers (foot and bike profiles). */
async function osmDistances(profile: "foot" | "bike", from: Point, to: Point[]) {
  const coords = [from, ...to].map((p) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`).join(";");
  const url = `https://routing.openstreetmap.de/routed-${profile}/table/v1/driving/${coords}?sources=0&annotations=distance`;
  try {
    const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(15000) });
    if (!res.ok) return null;
    const body = (await res.json()) as { distances?: (number | null)[][] };
    return body.distances?.[0]?.slice(1) ?? null;
  } catch {
    return null;
  }
}

/** Public transport arriving by 08:00 on the next school day (Transitous, Germany-wide). */
async function transit(from: Point, to: Point, arrival: string) {
  const params = new URLSearchParams({
    fromPlace: `${from.lat},${from.lng}`,
    toPlace: `${to.lat},${to.lng}`,
    time: arrival,
    arriveBy: "true",
    numItineraries: "5",
  });
  try {
    const res = await fetch(`https://api.transitous.org/api/v1/plan?${params}`, {
      headers: UA,
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return {};
    const body = (await res.json()) as {
      itineraries?: { duration: number; transfers: number; legs: { mode: string }[] }[];
    };
    const trips = (body.itineraries ?? []).filter((i) => i.legs.some((l) => l.mode !== "WALK"));
    const best = (list: typeof trips) =>
      list.length ? Math.min(...list.map((i) => i.duration / 60)) : undefined;
    return { transit: best(trips), direct: best(trips.filter((i) => i.transfers === 0)) };
  } catch {
    return {};
  }
}

export async function computeRoutes(from: Point, schools: (Point & { id: string })[]) {
  const arrival = nextSchoolMorning();
  const [foot, bike] = await Promise.all([
    osmDistances("foot", from, schools),
    osmDistances("bike", from, schools),
  ]);
  const transitTimes: Record<string, { transit?: number | undefined; direct?: number | undefined }> = {};
  for (let i = 0; i < schools.length; i += 4) {
    await Promise.all(
      schools.slice(i, i + 4).map(async (s) => {
        transitTimes[s.id] = await transit(from, s, arrival);
      }),
    );
  }
  const result: Record<string, Record<string, number>> = {};
  schools.forEach((s, i) => {
    const walkKm = foot?.[i];
    const bikeKm = bike?.[i];
    result[s.id] = limitTimes({
      walk: walkKm != null ? (walkKm / 1000 / SPEED.walk) * 60 : undefined,
      bike: bikeKm != null ? (bikeKm / 1000 / SPEED.bike) * 60 : undefined,
      ...transitTimes[s.id],
    });
  });
  return { arrival, times: result, failed: !foot && !bike };
}
