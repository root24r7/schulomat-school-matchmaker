import { queryOptions } from "@tanstack/react-query";
import { getLocalPlaces, getLocalSchoolPage } from "./local-schools.functions";
import type { z } from "zod";
import type { localPlaceInput } from "./local-schools";
export const localPlacesQuery = queryOptions({ queryKey: ["public-school-places"], queryFn: () => getLocalPlaces(), staleTime: 300_000 });
export const localSchoolPageQuery = (input: z.infer<typeof localPlaceInput>) => queryOptions({
  queryKey: ["public-school-place", input.region, input.ort, input.bezirk ?? null],
  queryFn: () => getLocalSchoolPage({ data: input }), staleTime: 300_000,
});
