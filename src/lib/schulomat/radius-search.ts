import { eligibleInRadius, isPrimarySchool, matchesProfiles, passesFullDay, sortByDistance, type Filters, type School } from "./model";
import { isPrivateSchool } from "./private-schools";

export const RADIUS_OPTIONS = [3, 5, 10, 20] as const;
export const MAX_SEARCH_RADIUS = 45;
export function searchRadii(radius: number) {
  return [radius, ...[5, 10, 20, 30, MAX_SEARCH_RADIUS].filter((next) => next > radius)];
}
export function matchesSchoolType(school: School, filters: Filters) {
  return matchesProfiles(school, filters) && passesFullDay(school, filters.fullDayOnly) && isPrimarySchool(school) === (filters.level === "primary") &&
    (!isPrivateSchool(school) || filters.private) &&
    (filters.level === "primary" || filters.goal === "all" ||
      school.upper === true);
}
export function matchesAtRadius(schools: School[], filters: Filters, home: { lat: number; lng: number }, radius: number) {
  const wishIds = [...(filters.preferredCriteria ?? []), ...(filters.level === "secondary" ? filters.preferredProfiles ?? [] : [])];
  return sortByDistance(schools.filter((school) => eligibleInRadius(school, { ...filters, radiusKm: radius }, home)), home, wishIds);
}
/** Only the radius changes; every other eligibility rule stays intact. */
export function selectRadiusResults(schools: School[], filters: Filters, home: { lat: number; lng: number }) {
  for (const radius of searchRadii(filters.radiusKm)) {
    const matches = matchesAtRadius(schools, filters, home, radius);
    if (matches.length) return { matches, radius };
  }
  return { matches: [], radius: MAX_SEARCH_RADIUS };
}