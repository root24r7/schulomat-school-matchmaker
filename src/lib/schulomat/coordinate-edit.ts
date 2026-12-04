import { z } from "zod";
import { states, type School } from "./model";
import { hasStreetCoordinates } from "./geocoding";

export const coordinateEditSchema = z.object({
  id: z.string().min(1).max(100),
  street: z.string().trim().min(1).max(160),
  houseNumber: z.string().trim().min(1).max(30),
  postcode: z.string().regex(/^\d{5}$/, "Bitte eine fünfstellige PLZ eingeben."),
  city: z.string().trim().min(1).max(120),
  state: z.string().refine((value) => states.includes(value), "Bitte ein Bundesland auswählen."),
  coordinates: z.object({ lat: z.number().min(47).max(56), lng: z.number().min(5).max(16) }).optional(),
});
export type CoordinateEdit = z.infer<typeof coordinateEditSchema>;
export const manualCoordinateSchema = coordinateEditSchema.pick({ id: true }).extend({ coordinates: z.object({ lat: z.number().min(47).max(56), lng: z.number().min(5).max(16) }) });

export function applyManualCoordinates(school: School, coordinates: { lat: number; lng: number }): School {
  if (hasStreetCoordinates(school)) throw new Error("Diese Koordinaten sind bereits bestätigt und bleiben geschützt. Bitte die Liste aktualisieren.");
  return { ...school, ...coordinates, geocode_status: "manual", geocoded_address: school.adresse.trim(), geocode_checked_at: new Date().toISOString() };
}

export function addressFields(school: School) {
  const match = school.adresse.match(/^(.*?)\s+(\d[^,]*),\s*(\d{5})\s+(.+)$/);
  return { street: match?.[1] ?? school.adresse.split(",")[0] ?? "", houseNumber: match?.[2] ?? "", postcode: match?.[3] ?? "", city: match?.[4] ?? school.city, state: school.state };
}

export function applyCoordinateEdit(school: School, edit: CoordinateEdit): School {
  if (hasStreetCoordinates(school)) throw new Error("Diese Koordinaten sind bereits bestätigt und bleiben geschützt. Bitte die Liste aktualisieren.");
  const adresse = `${edit.street} ${edit.houseNumber}, ${edit.postcode} ${edit.city}`;
  return {
    ...school, adresse, city: edit.city, state: edit.state,
    ...(edit.coordinates ? {
      lat: edit.coordinates.lat, lng: edit.coordinates.lng, geocode_status: "manual" as const,
      geocoded_address: adresse, geocode_checked_at: new Date().toISOString(),
    } : { geocode_status: "unverified" as const, geocoded_address: "", geocode_checked_at: null }),
  };
}