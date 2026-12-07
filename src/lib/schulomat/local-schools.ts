import { z } from "zod";
import { isPrimarySchool, normalizedState } from "./model";
import { isPublicCatalogState } from "./public-catalog";

export const LOCAL_MIN_SCHOOLS = 3;
export const PUBLIC_SITE = "https://schulomat.ruthluebke.de";
export type LocalPlace = {
  state: string; city: string; district: string; region: string; ort: string;
  count: number; primaryCount: number; secondaryCount: number; path: string;
  stateValues?: string[]; cityValues?: string[]; districtValues?: string[];
};
export const localPlaceInput = z.object({
  region: z.string().min(1).max(100).regex(/^[a-z0-9-]+$/),
  ort: z.string().min(1).max(150).regex(/^[a-z0-9-]+$/),
  bezirk: z.string().min(1).max(150).regex(/^[a-z0-9-]+$/).optional(),
});
export function placeSlug(value: string) {
  return value.toLocaleLowerCase("de").replaceAll("ä", "ae").replaceAll("ö", "oe").replaceAll("ü", "ue").replaceAll("ß", "ss")
    .normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
/** Only documented locations with enough actual schools get pages; no district inference from addresses. */
export function localPlaces(rows: { state: string; city: string; stadtteil: string; schulstufe: string }[]): LocalPlace[] {
  const groups = new Map<string, LocalPlace>();
  for (const row of rows) {
    const state = normalizedState(row.state), city = row.city.trim(), district = row.stadtteil.trim();
    if (!state || !isPublicCatalogState(state) || !city) continue;
    for (const area of district ? ["", district] : [""]) {
      const region = placeSlug(state), ort = placeSlug(city);
      if (!region || !ort || (area && !placeSlug(area))) continue;
      const key = JSON.stringify([state, city.toLocaleLowerCase("de"), area.toLocaleLowerCase("de")]);
      const group = groups.get(key) ?? { state, city, district: area, region, ort, count: 0, primaryCount: 0, secondaryCount: 0,
        path: `/schulen/${region}/${ort}${area ? `/${placeSlug(area)}` : ""}` };
      group.count++;
      if (row.state !== group.state) group.stateValues = [...new Set([...(group.stateValues ?? [group.state]), row.state])];
      if (row.city !== group.city) group.cityValues = [...new Set([...(group.cityValues ?? [group.city]), row.city])];
      if (area && row.stadtteil !== group.district) group.districtValues = [...new Set([...(group.districtValues ?? [group.district]), row.stadtteil])];
      if (isPrimarySchool(row)) group.primaryCount++;
      else group.secondaryCount++;
      groups.set(key, group);
    }
  }
  const eligible = [...groups.values()].filter((group) => group.count >= LOCAL_MIN_SCHOOLS && (!group.district ||
    group.count < (groups.get(JSON.stringify([group.state, group.city.toLocaleLowerCase("de"), ""]))?.count ?? 0)));
  const counts = new Map<string, number>();
  for (const group of eligible) counts.set(group.path, (counts.get(group.path) ?? 0) + 1);
  return eligible.filter((group) => counts.get(group.path) === 1 && (!group.district || counts.get(`/schulen/${group.region}/${group.ort}`) === 1))
    .sort((a, b) => a.state.localeCompare(b.state, "de") || a.city.localeCompare(b.city, "de") || a.district.localeCompare(b.district, "de"));
}
export function localPlaceName(place: LocalPlace) { return place.district ? `${place.city} · ${place.district}` : place.city; }
export function localPageTitle(place: LocalPlace) {
  const category = !place.secondaryCount ? "Grundschulen" : !place.primaryCount ? "Weiterführende Schulen" : "Grundschulen und weiterführende Schulen";
  return `${category} in ${localPlaceName(place)}`;
}
export function resolveLocalPlace(places: LocalPlace[], input: z.infer<typeof localPlaceInput>) {
  return places.find((place) => place.region === input.region && place.ort === input.ort &&
    (input.bezirk ? placeSlug(place.district) === input.bezirk : !place.district)) ?? null;
}
