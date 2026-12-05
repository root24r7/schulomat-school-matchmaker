import { createServerFn } from "@tanstack/react-start";
import { localPlaceInput, resolveLocalPlace } from "./local-schools";

export const getLocalPlaces = createServerFn({ method: "GET" }).handler(async () => {
  const { readLocalPlaces } = await import("./local-schools.server");
  return readLocalPlaces();
});
export const getLocalSchoolPage = createServerFn({ method: "GET" }).inputValidator((input: unknown) => localPlaceInput.parse(input)).handler(async ({ data }) => {
  const { readLocalPlaces, readLocalPage } = await import("./local-schools.server");
  const places = await readLocalPlaces();
  const place = resolveLocalPlace(places, data);
  return place ? readLocalPage(place, places) : null;
});
