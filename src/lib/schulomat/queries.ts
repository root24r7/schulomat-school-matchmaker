import { queryOptions } from "@tanstack/react-query";
import { getSchools } from "./functions";
export const schoolsQuery = queryOptions({
  queryKey: ["schools"],
  queryFn: () => getSchools(),
  staleTime: 300000,
});
