import { z } from "zod";
import { activeFeatures, activeCriterionDetails, schoolSchema, csvCriterionColumns, type School, withinRadius } from "./model";
import { missingCriterionText } from "./csv-parser";
import { verifiedSchoolWebsite } from "./school-website";

export const NOMINATIM_PAUSE_MS = 1100;
export const BACKGROUND_PAUSE_MS = 15000;
export const GEOCODE_RETRY_MS = 24 * 60 * 60 * 1000;

export function hasStreetCoordinates(school: School) {
  return school.lat !== null && school.lng !== null &&
    ["street", "manual"].includes(school.geocode_status) && school.geocoded_address === school.adresse.trim();
}

export function hasUnconfirmedCoordinates(school: School) {
  return !hasStreetCoordinates(school);
}

export function needsStreetCoordinates(school: School) {
  return Boolean(school.adresse.trim()) && !hasStreetCoordinates(school);
}

export function shouldGeocode(school: School, now = Date.now()) {
  if (!needsStreetCoordinates(school)) return false;
  if (school.geocoded_address !== school.adresse.trim()) return true;
  const checked = Date.parse(school.geocode_checked_at ?? "");
  return !Number.isFinite(checked) || now - checked >= GEOCODE_RETRY_MS;
}

export function nearbyGeocodingCandidates(schools: School[], home: { lat: number; lng: number }, radiusKm: number) {
  return schools.filter((school) => shouldGeocode(school) && withinRadius(school, home, radiusKm));
}

export function coordinateStats(schools: School[]) {
  const pending = schools.filter(needsStreetCoordinates);
  return {
    exact: schools.filter((s) => hasStreetCoordinates(s) && s.geocode_status === "street").length,
    manual: schools.filter((s) => hasStreetCoordinates(s) && s.geocode_status === "manual").length,
    approximate: pending.filter((s) => s.lat !== null && s.lng !== null).length,
    missing: pending.filter((s) => s.lat === null || s.lng === null).length,
    withoutAddress: schools.filter((s) => !s.adresse.trim()).length,
    ready: schools.filter((s) => shouldGeocode(s)).length,
  };
}

export function mergeImportedSchool(stored: School, imported: School): School {
  const filled = Object.fromEntries(Object.entries(imported).filter(([key, value]) =>
    key !== "csv_fields" && !key.startsWith("geocode") && value !== null && value !== "" &&
    (!imported.csv_fields || ["features", "criterion_details"].includes(key) || imported.csv_fields.includes(key)) &&
    !(typeof value === "object" && !Array.isArray(value) && !Object.keys(value).length),
  ));
  const changed = Boolean(imported.adresse && imported.adresse !== stored.adresse) ||
    (imported.lat !== null && imported.lat !== stored.lat) || (imported.lng !== null && imported.lng !== stored.lng);
  const websiteChanged = Boolean(imported.website_url && imported.website_url !== stored.website_url);
  const features = activeFeatures({ ...stored.features, ...imported.features });
  for (const [column, value] of Object.entries(imported.criterion_details)) {
    const criterion = column === "oekologisch_nachhaltig" ? "eco" : csvCriterionColumns[column];
    if (criterion && imported.features[criterion] === undefined && value.trim() && missingCriterionText(value)) delete features[criterion];
  }
  return schoolSchema.parse({
    ...stored, ...filled,
    features,
    criterion_details: activeCriterionDetails({ ...stored.criterion_details, ...imported.criterion_details }),
    ...(websiteChanged ? { website_verified_url: verifiedSchoolWebsite(imported) } : {}),
    ...(changed ? { geocode_status: "unverified" as const, geocoded_address: "", geocode_checked_at: null } : {}),
  });
}

const isEmpty = (value: unknown) => value === null || value === undefined || value === "" ||
  (typeof value === "object" && !Object.keys(value as object).length);
const shown = (value: unknown) => isEmpty(value) ? "leer" : typeof value === "string" ? value : JSON.stringify(value);

/** Stored values an import would replace or clear, as readable lines; filling an empty field is no conflict. */
export function importConflicts(stored: School, imported: School): string[] {
  const flat = ({ features, criterion_details, csv_fields: _csvFields, ...rest }: School): Record<string, unknown> => ({
    ...rest,
    ...Object.fromEntries(Object.entries(features).map(([id, value]) => [`Kriterium ${id}`, value])),
    ...Object.fromEntries(Object.entries(criterion_details).map(([column, value]) => [column, value])),
  });
  const before = flat(stored);
  const after = flat(mergeImportedSchool(stored, imported));
  return Object.entries(before)
    // Location and website checks are derived from the address and link, not imported values.
    .filter(([key, value]) => !key.startsWith("geoc") && key !== "website_verified_url" && !isEmpty(value) && JSON.stringify(value) !== JSON.stringify(after[key]))
    .map(([key, value]) => `${key}: „${shown(value)}“ → „${shown(after[key])}“`);
}

const hitSchema = z.object({
  lat: z.coerce.number().min(47).max(56),
  lon: z.coerce.number().min(5).max(16),
  address: z.object({
    country_code: z.string(),
    road: z.string(),
    house_number: z.string(),
    postcode: z.string(),
  }),
});

function normalize(text: string) {
  return text.toLocaleLowerCase("de").replace(/ß/g, "ss").replace(/str\.(?=\s|$)/g, "strasse").replace(/[^a-zäöü0-9]/g, " ").trim().replace(/\s+/g, " ");
}

/** Only a matching German street/house-number/postcode hit may replace a coarse location. */
export function streetHit(body: unknown, schoolAddress: string) {
  const first = Array.isArray(body) ? body[0] : null;
  const hit = hitSchema.safeParse(first);
  if (!hit.success || hit.data.address.country_code.toLowerCase() !== "de") return null;
  const { road, house_number, postcode } = hit.data.address;
  const input = ` ${normalize(schoolAddress)} `;
  if (!input.includes(` ${normalize(`${road} ${house_number}`)} `) || !input.includes(` ${normalize(postcode)} `)) return null;
  return { lat: hit.data.lat, lng: hit.data.lon };
}

export type GeocodeResult = {
  status: "updated" | "cached" | "not_found" | "busy" | "unavailable" | "skipped";
  school: School | null;
};