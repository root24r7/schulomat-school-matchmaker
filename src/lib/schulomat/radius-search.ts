import { eligibleInRadius, isPrimarySchool, matchesProfiles, sortByDistance, type Filters, type School } from "./model";

export const RADIUS_OPTIONS = [10, 20, 30] as const;
export const MAX_SEARCH_RADIUS = 45;
export function searchRadii(radius: number) {
  return [radius, ...[20, 30, MAX_SEARCH_RADIUS].filter((next) => next > radius)];
}
export function matchesSchoolType(school: School, filters: Filters) {
  return matchesProfiles(school, filters) && isPrimarySchool(school) === (filters.level === "primary") &&
    (!school.private || filters.private) &&
    (filters.level === "primary" || filters.goal === "all" ||
      (filters.goal === "abitur" ? school.upper === true : school.upper === false));
}
export function matchesAtRadius(schools: School[], filters: Filters, home: { lat: number; lng: number }, radius: number) {
  return sortByDistance(schools.filter((school) => eligibleInRadius(school, { ...filters, radiusKm: radius }, home)), home);
}
/** Only the radius changes; every other eligibility rule stays intact. */
export function selectRadiusResults(schools: School[], filters: Filters, home: { lat: number; lng: number }) {
  for (const radius of searchRadii(filters.radiusKm)) {
    const matches = matchesAtRadius(schools, filters, home, radius);
    if (matches.length) return { matches, radius };
  }
  return { matches: [], radius: MAX_SEARCH_RADIUS };
}