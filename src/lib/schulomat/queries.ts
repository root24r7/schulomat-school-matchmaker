import { queryOptions } from "@tanstack/react-query";
import { getCatalogStates, getConfirmedPopularSchoolIds, getCriterionAvailability, getDeadlines, getSchoolsInArea, searchSchoolsByName } from "./functions";
export const criterionAvailabilityQuery = queryOptions({
  queryKey: ["schools", "criterion-availability"],
  queryFn: () => getCriterionAvailability(),
  staleTime: 0,
  refetchOnMount: "always",
});
export const confirmedPopularSchoolsQuery = (schoolIds: string[]) => queryOptions({
  queryKey: ["schools", "confirmed-popular", schoolIds],
  queryFn: () => getConfirmedPopularSchoolIds({ data: schoolIds }),
  enabled: schoolIds.length > 0,
  staleTime: 300000,
});
export const deadlinesQuery = queryOptions({
  queryKey: ["deadlines"],
  queryFn: () => getDeadlines(),
  staleTime: 300000,
});
export const catalogStatesQuery = queryOptions({
  queryKey: ["schools", "states"],
  queryFn: () => getCatalogStates(),
  staleTime: 300000,
});
export const schoolsAreaQuery = (home: { lat: number; lng: number } | null) =>
  queryOptions({
    queryKey: ["schools", "area", home ? Math.round(home.lat * 100) / 100 : null, home ? Math.round(home.lng * 100) / 100 : null],
    queryFn: () => (home ? getSchoolsInArea({ data: home }) : Promise.resolve([])),
    enabled: !!home,
    staleTime: 300000,
  });
export const schoolNameSearchQuery = (state: string | null, query: string) =>
  queryOptions({
    queryKey: ["schools", "search", state, query.trim().toLocaleLowerCase("de")],
    queryFn: () => (state ? searchSchoolsByName({ data: { state, query: query.trim() } }) : Promise.resolve([])),
    enabled: !!state && query.trim().length >= 2,
    staleTime: 60000,
  });
