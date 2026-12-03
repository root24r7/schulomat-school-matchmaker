import { queryOptions } from "@tanstack/react-query";
import { getDeadlines, getSchools } from "./functions";
export const schoolsQuery = queryOptions({
  queryKey: ["schools"],
  queryFn: () => getSchools(),
  staleTime: 300000,
});
export const deadlinesQuery = queryOptions({
  queryKey: ["deadlines"],
  queryFn: () => getDeadlines(),
  staleTime: 300000,
});
