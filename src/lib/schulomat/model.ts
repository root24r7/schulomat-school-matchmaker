import { z } from "zod";
import { isPrivateSchool, privateCsvFlag } from "./private-schools";
import type { PreferredProfileId } from "./preferred-profiles";
import { readCsv, missingCriterionText } from "./csv-parser";
import { documentedAccessValue } from "./accessibility";

export const states = [
  "Baden-Württemberg",
  "Bayern",
  "Berlin",
  "Brandenburg",
  "Bremen",
  "Hamburg",
  "Hessen",
  "Mecklenburg-Vorpommern",
  "Niedersachsen",
  "Nordrhein-Westfalen",
  "Rheinland-Pfalz",
  "Saarland",
  "Sachsen",
  "Sachsen-Anhalt",
  "Schleswig-Holstein",
  "Thüringen",
];
export const profileCriteria = [
  ["mint", "MINT"],
  ["music", "Musik"],
  ["theater", "Theater"],
  ["art", "Kunst"],
  ["sport", "Sport"],
] as const;
export type ProfileId = (typeof profileCriteria)[number][0];
export const PROFILE_DATA_NOTE = "Keine Angabe heißt nicht: kein Angebot.";
export const mealCriteria = [
  ["halal", "halal"],
  ["vegetarian", "vegetarisch"],
  ["allergyFriendly", "allergikerfreundlich"],
] as const;
export const criterionGroups = [
  {
    title: "Betreuung & Essen",
    items: [
      ["fullDay", "Ganztagsbetreuung / Ganztagsschule mit Nachmittag / Nachmittagsbetreuung (Hort)"],
      ["canteen", "Mittagessen in der Schule (Mensa)"],
      ...mealCriteria,
    ],
  },
  {
    title: "Lernkultur",
    items: [
      ["building", "Gebäude und Ausstattung"],
      ["support", "Individuelle Förderung"],
      ["practice", "Berufsorientierung"],
      ["inclusion", "Inklusion"],
      ["accessibility", "Barrierefreiheit"],
    ],
  },
  {
    title: "Schwerpunkte",
    items: [
      ...profileCriteria,
      ["languages", "Sprachen und Austausch"],
      ["eco", "Umwelt und Nachhaltigkeit"],
    ],
  },
] as const;
export const primaryCriterionGroups = [
  {
    title: "Betreuung & Essen",
    items: [
      ["care", "Ganztagsbetreuung / Ganztagsschule mit Nachmittag / Nachmittagsbetreuung (Hort)"],
      ["healthyFood", "Mittagessen in der Schule (Mensa)"],
      ...mealCriteria,
    ],
  },
  {
    title: "Lernkultur",
    items: [
      ["building", "Gebäude und Ausstattung"],
      ["openLearning", "Individuelle Förderung"],
      ["smallYard", "Geschützter Schulhof & kleine Schule"],
      ["inclusion", "Inklusion"],
      ["accessibility", "Barrierefreiheit"],
    ],
  },
  {
    title: "Schwerpunkte",
    items: [...profileCriteria, ["languages", "Sprachen und Austausch"], ["eco", "Umwelt und Nachhaltigkeit"]],
  },
] as const;
export const criterionInfo: Record<string, string> = {
  accessibility: "Auch belegte Teil-Barrierefreiheit zählt, z. B. Aufzug, rollstuhlgerechtes WC oder Rampe.",
  inclusion: "Belegte Angebote für gemeinsames Lernen mit und ohne Behinderung.",
  mint: "MINT steht für Mathematik, Informatik, Naturwissenschaften und Technik (z. B. Programmieren, Robotik, Experimente und Technik).",
  eco: "Zum Beispiel Schulgarten, regionale Mensa oder Müllvermeidung.",
  safeWay: "Wenig Hauptstraßen, Zebrastreifen/Ampeln, kurze Wege.",
  openLearning: "Z. B. jahrgangsübergreifend, Montessori, Vorschulklasse, Sprachförderung.",
};
export type Level = "primary" | "secondary";
export function groupsFor(level: Level) {
  return level === "primary" ? primaryCriterionGroups : criterionGroups;
}
export function criteriaFor(level: Level) {
  return groupsFor(level).flatMap((group) =>
    group.items.map(([id, label]) => ({ id: id as string, label: label as string })),
  );
}
/** All criteria of both school levels, without duplicates. */
export const criteria = [...criteriaFor("secondary"), ...criteriaFor("primary")].filter(
  (c, i, all) => all.findIndex((x) => x.id === c.id) === i,
);
export const knownCriterionIds = new Set([...criteria.map((criterion) => criterion.id), "profile", "way", "safeWay"]);
export function isPrimarySchool(school: { schulstufe: string }) {
  return normalizedSchoolLevel(school.schulstufe) === "grundschule" || school.schulstufe.toLocaleLowerCase("de").includes("grund");
}
export type Priority = { value: number; reviewed: boolean };
export type Priorities = Record<string, Priority>;
export type Mode = "walk" | "bike" | "direct" | "transit" | "car";
export type Goal = "abitur" | "all";
export const modeLabels: Record<Mode, string> = {
  walk: "Zu Fuß",
  bike: "Fahrrad",
  direct: "Bus / Bahn (ohne Umsteigen)",
  transit: "Bus / Bahn",
  car: "Auto",
};
export function normalizedState(value: string) {
  return states.find((state) => state.toLocaleLowerCase("de") === value.trim().toLocaleLowerCase("de")) ?? null;
}
export function normalizedSchoolLevel(value: string) {
  const text = value.trim().toLocaleLowerCase("de").replaceAll("ü", "ue");
  if (["grundschule", "primary"].includes(text)) return "grundschule";
  if (["weiterfuehrend", "weiterfuehrende schule", "secondary"].includes(text)) return "weiterfuehrend";
  return null;
}
export const schoolSchema = z.object({
  id: z.string(),
  name: z.string(),
  state: z.string().transform((value) => normalizedState(value) ?? value.trim()),
  city: z.string().trim(),
  stadtteil: z.string().trim().default(""),
  type: z.string().trim(),
  upper: z.boolean().nullable(),
  private: z.boolean(),
  traegerschaft: z.string().optional(),
  students: z.number().nullable().default(null),
  size: z.string().default(""),
  times: z.record(z.string(), z.number()).default({}),
  connection: z.string().default(""),
  special: z.string().default(""),
  building: z.string().default(""),
  adresse: z.string().trim().max(400).default(""),
  criterion_details: z.record(z.string(), z.string()).default({}),
  barrierefreiheit_hinweis: z.string().trim().max(500).default(""),
  csv_fields: z.array(z.string()).optional(),
  geocode_status: z.enum(["unverified", "street", "manual", "not_found"]).default("unverified"),
  geocoded_address: z.string().default(""),
  geocode_checked_at: z.string().nullable().default(null),
  lat: z.number().nullable().default(null),
  lng: z.number().nullable().default(null),
  features: z.record(z.string(), z.number()).default({}),
  source: z.string(),
  grades: z.array(z.number()).optional(),
  custom: z.boolean().optional(),
  schulstufe: z.string().default("weiterfuehrend").transform((value) => normalizedSchoolLevel(value) ?? value.trim()),
  website_url: z.string().nullable().default(null),
  website_verified_url: z.string().nullable().optional(),
  tag_der_offenen_tuer: z.string().nullable().default(null),
  elterninfoabend: z.string().nullable().default(null),
  zuletzt_geprueft: z.string().nullable().default(null),
});
export type School = z.infer<typeof schoolSchema>;
export type Filters = {
  level: Level;
  state: string;
  neighbors: boolean;
  goal: Goal;
  private: boolean;
  radiusKm: number;
  requiredProfiles: ProfileId[];
  preferredProfiles?: PreferredProfileId[];
  preferredCriteria?: string[];
  /** Hard wish: only schools with a positive all-day entry. */
  fullDayOnly?: boolean;
  pinned: string[];
};
export const defaultFilters: Filters = {
  level: "secondary",
  state: "Bremen",
  neighbors: false,
  goal: "all",
  private: false,
  radiusKm: 10,
  requiredProfiles: [],
  preferredProfiles: [],
  preferredCriteria: [],
  pinned: [],
};
export function initialPriorities(level: Level = "secondary"): Priorities {
  return Object.fromEntries(criteriaFor(level).map((c) => [c.id, { value: 0, reviewed: false }]));
}
export function setPriority(priorities: Priorities, id: string, value: number): Priorities {
  return { ...priorities, [id]: { value: Math.max(0, Math.min(2, value)), reviewed: true } };
}
/** The wizard uses a binary choice; legacy weighted priorities remain import/API compatible. */
export function toggleCriterion(priorities: Priorities, id: string, enabled: boolean): Priorities {
  let next = setPriority(priorities, id, enabled ? 2 : 0);
  if (!enabled && (id === "canteen" || id === "healthyFood")) {
    for (const [mealId] of mealCriteria) next = setPriority(next, mealId, 0);
  }
  return next;
}
export function selectedCriterionIds(priorities: Priorities, level: Level): string[] {
  const mealEnabled = (priorities[level === "primary" ? "healthyFood" : "canteen"]?.value ?? 0) > 0;
  return criteriaFor(level).filter(({ id }) => (priorities[id]?.value ?? 0) > 0 &&
    (mealEnabled || !mealCriteria.some(([mealId]) => mealId === id))).map(({ id }) => id);
}
/** The criteria the household actually selected: the one list behind cards, hit counter, comparison and print. */
export function selectedCriteria(priorities: Priorities, level: Level) {
  const ids = selectedCriterionIds(priorities, level);
  return criteriaFor(level).filter(({ id }) => ids.includes(id));
}
/** Evidence-only count of fulfilled wishes; unknowns and explicit zero never count. */
export function criterionPreferenceHits(school: { features: Record<string, number> }, ids: readonly string[]) {
  const selected = [...new Set(ids)].filter((id) => criteria.some((c) => c.id === id));
  return selected.filter((id) => criterionState(school.features[id]) === "fulfilled").length;
}
export function appendWish(wishes: string[]) {
  return wishes.length < 3 ? [...wishes, ""] : wishes;
}
export function ownVisitCriteria(wishes: string[]) {
  return [...new Set(wishes.map((wish) => wish.trim()).filter(Boolean))];
}
export const neighborStates: Record<string, string[]> = {
  Bremen: ["Niedersachsen"],
  Niedersachsen: [
    "Bremen",
    "Hamburg",
    "Schleswig-Holstein",
    "Mecklenburg-Vorpommern",
    "Brandenburg",
    "Sachsen-Anhalt",
    "Thüringen",
    "Hessen",
    "Nordrhein-Westfalen",
  ],
  Hamburg: ["Niedersachsen", "Schleswig-Holstein"],
  Berlin: ["Brandenburg"],
  Brandenburg: ["Berlin", "Mecklenburg-Vorpommern", "Niedersachsen", "Sachsen-Anhalt", "Sachsen"],
  Bayern: ["Baden-Württemberg", "Hessen", "Thüringen", "Sachsen"],
  "Baden-Württemberg": ["Bayern", "Hessen", "Rheinland-Pfalz"],
  Hessen: [
    "Bayern",
    "Baden-Württemberg",
    "Rheinland-Pfalz",
    "Nordrhein-Westfalen",
    "Niedersachsen",
    "Thüringen",
  ],
  "Mecklenburg-Vorpommern": ["Schleswig-Holstein", "Niedersachsen", "Brandenburg"],
  "Nordrhein-Westfalen": ["Niedersachsen", "Hessen", "Rheinland-Pfalz"],
  "Rheinland-Pfalz": ["Nordrhein-Westfalen", "Hessen", "Baden-Württemberg", "Saarland"],
  Saarland: ["Rheinland-Pfalz"],
  Sachsen: ["Bayern", "Thüringen", "Sachsen-Anhalt", "Brandenburg"],
  "Sachsen-Anhalt": ["Niedersachsen", "Brandenburg", "Sachsen", "Thüringen"],
  "Schleswig-Holstein": ["Hamburg", "Niedersachsen", "Mecklenburg-Vorpommern"],
  Thüringen: ["Hessen", "Niedersachsen", "Sachsen-Anhalt", "Sachsen", "Bayern"],
};
export const WALK_MAX = 15; // walking shown only when under 15 minutes
export const BIKE_MAX = 30; // cycling shown up to 30 minutes
/** Applies the display limits to calculated travel times. */
export function limitTimes(times: { [K in Mode]?: number | undefined }) {
  const out: Record<string, number> = {};
  for (const [mode, minutes] of Object.entries(times)) {
    if (minutes === undefined || !Number.isFinite(minutes)) continue;
    if (mode === "walk" && minutes >= WALK_MAX) continue;
    if (mode === "bike" && minutes > BIKE_MAX) continue;
    out[mode] = Math.round(minutes);
  }
  return out;
}
/** Next school day (Mon–Fri) 08:00 Berlin time as ISO string, used as transit arrival. */
export function nextSchoolMorning(now = new Date()) {
  const d = new Date(now);
  d.setUTCDate(d.getUTCDate() + 1);
  while ([0, 6].includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate() + 1);
  const ymd = d.toISOString().slice(0, 10);
  // Berlin is UTC+1 in winter and UTC+2 in summer (last Sunday March–October).
  const month = d.getUTCMonth();
  const summer = month > 2 && month < 9;
  return `${ymd}T${summer ? "06" : "07"}:00:00Z`;
}
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
/** Kilometres as shown to parents (one decimal); the result order compares exactly this value. */
export function shownKm(km: number) {
  return Math.round(km * 10) / 10;
}
/**
 * The one result order for list, top recommendations and map: straight-line distance first.
 * Only schools at the same shown distance are ordered by fulfilled wishes, then by name; schools without a location go last.
 */
export function sortByDistance<T extends { lat: number | null; lng: number | null; name: string; features: Record<string, number> }>(
  schools: T[],
  home: { lat: number; lng: number },
  wishIds: readonly string[] = [],
) {
  const rank = new Map(schools.map((school) => [school, {
    km: school.lat === null || school.lng === null ? Number.POSITIVE_INFINITY : shownKm(distanceKm(home, { lat: school.lat, lng: school.lng })),
    hits: criterionPreferenceHits(school, wishIds),
  }]));
  const of = (school: T) => rank.get(school) ?? { km: Number.POSITIVE_INFINITY, hits: 0 };
  return [...schools].sort((a, b) => (of(a).km - of(b).km || 0) || of(b).hits - of(a).hits || a.name.localeCompare(b.name, "de"));
}
export type AddressSearchResult = {
  display_name: string;
  addresstype?: string | undefined;
  addressdetails: {
    country_code?: string | undefined;
    road?: string | undefined;
    house_number?: string | undefined;
    postcode?: string | undefined;
    city?: string | undefined;
    suburb?: string | undefined;
    town?: string | undefined;
    village?: string | undefined;
    municipality?: string | undefined;
    state?: string | undefined;
    "ISO3166-2-lvl4"?: string | undefined;
  };
};
const isoStates: Record<string, string> = {
  "DE-BW": "Baden-Württemberg", "DE-BY": "Bayern", "DE-BE": "Berlin", "DE-BB": "Brandenburg",
  "DE-HB": "Bremen", "DE-HH": "Hamburg", "DE-HE": "Hessen", "DE-MV": "Mecklenburg-Vorpommern",
  "DE-NI": "Niedersachsen", "DE-NW": "Nordrhein-Westfalen", "DE-RP": "Rheinland-Pfalz",
  "DE-SL": "Saarland", "DE-SN": "Sachsen", "DE-ST": "Sachsen-Anhalt",
  "DE-SH": "Schleswig-Holstein", "DE-TH": "Thüringen",
};
/** Federal state of a confirmed address, from Nominatim's ISO code or state name; null if unclear. */
export function stateFromAddress(result: AddressSearchResult): string | null {
  const a = result.addressdetails;
  const iso = a["ISO3166-2-lvl4"]?.toUpperCase();
  if (iso && isoStates[iso]) return isoStates[iso];
  const name = a.state?.trim();
  if (!name) return null;
  return states.find((s) => s === name) ?? states.find((s) => name.endsWith(s)) ?? null;
}
export type Deadline = { state: string; level: Level; period: string; steps: string };
/** Only secondary schools show a maintained entry; primary deadlines remain stored for administration. */
export function deadlineFor(list: Deadline[], state: string | null, level: Level) {
  if (!state || level === "primary") return null;
  const hit = list.find((d) => d.state === state && d.level === level);
  return hit && hit.period.trim() ? hit : null;
}
export function deadlineSteps(d: Deadline) {
  return d.steps.split("\n").map((x) => x.trim()).filter(Boolean);
}
/** Strict street-address check remains distinct from locality-centre searches. */
export function isVerifiedGermanAddress(result: AddressSearchResult) {
  const a = result.addressdetails;
  return Boolean(
    a.country_code?.toLowerCase() === "de" &&
      a.road?.trim() &&
      a.house_number?.trim() &&
      a.postcode?.trim() &&
      (a.city ?? a.town ?? a.village ?? a.municipality)?.trim(),
  );
}
export function shortAddressLabel(result: AddressSearchResult) {
  const a = result.addressdetails;
  const place = a.city ?? a.town ?? a.village ?? a.municipality ?? "";
  if (!isVerifiedGermanAddress(result)) return [a.postcode, place || a.suburb].filter(Boolean).join(" ") || result.display_name;
  return `${a.road ?? ""} ${a.house_number ?? ""}, ${a.postcode ?? ""} ${place}`.trim();
}
export const LOCATION_REQUIRED = "Bitte gib eine Adresse, einen Ort oder eine Postleitzahl ein, damit wir passende Schulen suchen können.";
export const LOCATION_CONFIRM = "Bitte Adresse, Ort oder PLZ mit der Lupe prüfen.";
export const LOCATION_CENTER_NOTE = "Ohne genaue Adresse: Entfernungen sind Richtwerte ab der Orts-/PLZ-Mitte.";
export const locationQuerySchema = z.object({ query: z.string().trim().min(2).max(250) });
export function locationInputHint(query: string) {
  return query.trim() ? LOCATION_CONFIRM : LOCATION_REQUIRED;
}
/** Localities and postal areas are allowed; incomplete street hits and regions are not. */
export function isVerifiedGermanLocation(result: AddressSearchResult) {
  if (isVerifiedGermanAddress(result)) return true;
  const a = result.addressdetails;
  if (a.country_code?.toLowerCase() !== "de" || a.road?.trim() || a.house_number?.trim()) return false;
  if (result.addresstype && !["city", "town", "village", "municipality", "suburb", "quarter", "hamlet", "postcode", "postal_code"].includes(result.addresstype)) return false;
  return Boolean((a.city ?? a.town ?? a.village ?? a.municipality)?.trim() || /^\d{5}$/.test(a.postcode ?? ""));
}
export function locationSearchParams(query: string) {
  const { query: text } = locationQuerySchema.parse({ query });
  const postal = /^(\d{5})(?:\s+(.+))?$/.exec(text);
  const params = new URLSearchParams({ format: "jsonv2", countrycodes: "de", addressdetails: "1", limit: "5" });
  if (postal?.[1]) {
    params.set("postalcode", postal[1]);
    if (postal[2]) params.set("city", postal[2]);
  } else params.set("q", text);
  return params;
}
export function childFeelingLabel(name: string, t: (text: string, values?: Record<string, string | number>) => string) {
  return name.trim() ? t("{name} · Bauchgefühl", { name: name.trim() }) : t("Bauchgefühl des Kindes");
}
/** Only explicit district and city data match; this is never a ranking signal. */
export function sameDistrict(school: School, home: AddressSearchResult | null) {
  if (!home) return false;
  const normalize = (value: string | undefined) => value?.trim().toLocaleLowerCase("de") ?? "";
  const district = normalize(home.addressdetails.suburb);
  const city = normalize(home.addressdetails.city ?? home.addressdetails.town ?? home.addressdetails.village ?? home.addressdetails.municipality);
  return Boolean(district && city && normalize(school.stadtteil) === district && normalize(school.city) === city);
}
export function fastestRoute(school: School, modes: Mode[]) {
  return modes
    .map((mode) => ({ mode, minutes: school.times[mode] }))
    .filter((r): r is { mode: Mode; minutes: number } => r.minutes !== undefined)
    .sort((a, b) => a.minutes - b.minutes)[0];
}
export function matchesProfiles(school: School, filters: Filters) {
  return filters.level === "primary" || filters.requiredProfiles.every((id) =>
    school.features[id] === 1 || school.features[id] === 2,
  );
}
/** The all-day criterion of a school level; the one id behind choice, exclusion, cards and print. */
export function fullDayCriterionId(level: Level) {
  return level === "primary" ? "care" : "fullDay";
}
/** Only a positive entry counts; an explicit zero and a missing value are both not a documented all-day school. */
export function isFullDaySchool(school: Pick<School, "schulstufe" | "features">) {
  return criterionState(school.features[fullDayCriterionId(isPrimarySchool(school) ? "primary" : "secondary")]) === "fulfilled";
}
/** "Important" means the all-day criterion is selected; "does not matter" leaves it unselected. */
export function wantsFullDayOnly(priorities: Priorities, level: Level) {
  return selectedCriterionIds(priorities, level).includes(fullDayCriterionId(level));
}
/** The hard all-day wish, shared by results, favorites, wish search and extras. */
export function passesFullDay(school: Pick<School, "schulstufe" | "features">, fullDayOnly: boolean | undefined) {
  return !fullDayOnly || isFullDaySchool(school);
}
export function eligible(school: School, filters: Filters) {
  // Pinned schools override state preferences, never private/qualification rules.
  if (isPrivateSchool(school) && !filters.private) return false;
  // Primary and secondary schools never mix, even when pinned.
  if (isPrimarySchool(school) !== (filters.level === "primary")) return false;
  if (!matchesProfiles(school, filters)) return false;
  if (!passesFullDay(school, filters.fullDayOnly)) return false;
  if (filters.level === "secondary" && filters.goal === "abitur" && school.upper !== true)
    return false;
  if (filters.pinned.includes(school.id)) return true;
  return searchStates(filters.state, filters.neighbors).includes(school.state);
}
/** The home state, plus its neighbours once the user has enabled them. */
export function searchStates(state: string, neighbors: boolean): string[] {
  return neighbors ? [state, ...(neighborStates[state] ?? [])] : [state];
}
export function withinRadius(
  school: School,
  home: { lat: number; lng: number },
  radiusKm: number,
) {
  return (
    school.lat !== null &&
    school.lng !== null &&
    distanceKm(home, { lat: school.lat, lng: school.lng }) <= radiusKm
  );
}
/** Address mode keeps both radius and state eligibility hard, even for favorites/pins. */
export function eligibleInRadius(
  school: School,
  filters: Filters,
  home: { lat: number; lng: number },
) {
  if (!withinRadius(school, home, filters.radiusKm)) return false;
  return eligible(school, { ...filters, pinned: [] });
}
export const DISTANCE_NOTE = "Luftlinie: Straßen, Brücken und Flüsse können den tatsächlichen Weg verlängern.";
export type CriterionState = "fulfilled" | "unknown" | "unmet";
export function criterionState(value: number | undefined): CriterionState {
  if (value === 1 || value === 2) return "fulfilled";
  return value === 0 ? "unmet" : "unknown";
}
/** Handwritten visit notes never become catalog values or matching scores. */
export function printCriterion(value: number | undefined) {
  const state = criterionState(value);
  return { state, selfFill: state === "unknown" };
}
export const criterionStateLabels: Record<CriterionState, string> = {
  fulfilled: "Erfüllt", unknown: "Keine Angabe", unmet: "Nicht erfüllt",
};
/** Binary hits among documented wishes; legacy weights/visit ratings never add points. */
export function matchScore(
  school: School,
  priorities: Priorities,
  _legacyRatings: Record<string, number> = {},
) {
  let earned = 0,
    possible = 0,
    requested = 0;
  for (const c of criteria) {
    if ((priorities[c.id]?.value ?? 0) <= 0) continue;
    requested += 1;
    const feature = school.features[c.id];
    if (feature === 0 || feature === 1 || feature === 2) {
      possible += 1;
      earned += criterionState(feature) === "fulfilled" ? 1 : 0;
    }
  }
  return {
    percent: possible ? Math.round((earned / possible) * 100) : null,
    coverage: requested ? Math.round((possible / requested) * 100) : 0,
  };
}
export function mapsLink(address: string, school: School) {
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(address)}&destination=${encodeURIComponent(school.name + ", " + school.city)}&travelmode=transit`;
}

export const MAX_EXTRA = 3;
export const TOP_COUNT = 5;
/** Top 5 eligible schools (already sorted) plus up to 3 extra schools, without duplicates. Deselected recommendations stay in `top` but leave `all`. */
export function selectSchools(sortedEligible: School[], all: School[], extraIds: string[], includePrivate = false, deselectedTopIds: readonly string[] = []) {
  const allowed = (school: School) => includePrivate || !isPrivateSchool(school);
  const top = sortedEligible.filter(allowed).slice(0, TOP_COUNT);
  const extras = extraIds
    .slice(0, MAX_EXTRA)
    .map((id) => all.find((s) => s.id === id))
    .filter((s): s is School => !!s && allowed(s) && !top.some((t) => t.id === s.id));
  const shownTop = top.filter((school) => !deselectedTopIds.includes(school.id));
  return { top, shownTop, extras, all: [...shownTop, ...extras] };
}
/** Wish-school search: every catalog school of the chosen level in the household's state, regardless of radius or criteria. */
export function wishSchoolMatches(
  catalog: School[],
  query: string,
  level: Level,
  state: string | null,
  excludeIds: string[],
  limit = 8,
  includePrivate = false,
) {
  const q = query.trim().toLocaleLowerCase("de");
  if (q.length < 2) return [];
  return catalog
    .filter(
      (s) =>
        isPrimarySchool(s) === (level === "primary") &&
        (includePrivate || !isPrivateSchool(s)) &&
        (!state || s.state === state) &&
        !excludeIds.includes(s.id) &&
        s.name.toLocaleLowerCase("de").includes(q),
    )
    .slice(0, limit);
}
export function addExtra(ids: string[], id: string) {
  return ids.length >= MAX_EXTRA || ids.includes(id) ? ids : [...ids, id];
}
export const MAX_FAVORITES = 4;
export function toggleFavorite(ids: string[], id: string) {
  if (ids.includes(id)) return ids.filter((savedId) => savedId !== id);
  return ids.length >= MAX_FAVORITES ? ids : [...ids, id];
}
/** Up to three documented hits, with no strength weighting or partial suffix. */
export function matchReasons(
  school: School,
  priorities: Priorities,
  translateLabel: (label: string) => string = (label) => label,
) {
  return criteria
    .filter((c) => (priorities[c.id]?.value ?? 0) > 0 && criterionState(school.features[c.id]) === "fulfilled")
    .slice(0, 3)
    .map((c) => translateLabel(c.label));
}
function parseDate(value: string | null) {
  if (!value) return null;
  const d = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}
function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
/** Visit date label: missing or past → null (nothing is shown then). */
export function eventLabel(value: string | null, today = new Date(), locale = "de-DE") {
  const d = parseDate(value);
  if (!d) return null;
  if (d < startOfDay(today)) return null;
  return d.toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric" });
}
/** Freshness guard: returns reasons why a school needs a review (empty = up to date). */
export function reviewReasons(school: School, today = new Date()) {
  const reasons: string[] = [];
  const now = startOfDay(today);
  const checked = parseDate(school.zuletzt_geprueft);
  if (!checked) {
    reasons.push("Noch nie geprüft");
    return reasons;
  }
  const yearAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
  if (checked < yearAgo) reasons.push("Prüfung älter als 12 Monate");
  const primary = isPrimarySchool(school);
  const cutoff = new Date(now.getFullYear(), primary ? 6 : 9, 1);
  if (now >= cutoff && checked < cutoff)
    reasons.push(primary ? "Stichtag 1. Juli überschritten" : "Stichtag 1. Oktober überschritten");
  return reasons;
}

/* ---------- CSV ---------- */
const modes: Mode[] = ["walk", "bike", "direct", "transit", "car"];
export const csvCriterionColumns: Record<string, string> = {
  schulweg_sicherheit: "way",
  ganztag_lernzeiten: "fullDay",
  mensa_essen: "canteen",
  mensa_halal: "halal",
  mensa_vegetarisch: "vegetarian",
  mensa_allergikerfreundlich: "allergyFriendly",
  gebaeude_ausstattung: "building",
  individuelle_foerderung: "support",
  inklusion_status: "inclusion",
  barrierefreiheit_status: "accessibility",
  berufsorientierung_praxis: "practice",
  sport_musik_kreativ: "profile",
  schwerpunkt_mint: "mint",
  mint_freundlich: "mint",
  schwerpunkt_musik: "music",
  schwerpunkt_theater: "theater",
  schwerpunkt_kunst: "art",
  schwerpunkt_sport: "sport",
  sprachen_austausch: "languages",
  gs_sicherer_schulweg: "safeWay",
  gs_betreuung_hort: "care",
  gs_offenes_lernen: "openLearning",
  gs_schulhof_groesse: "smallYard",
  gs_gesunde_verpflegung: "healthyFood",
};
export const extraCsvColumns = [
  "abitur_moeglich", "adresse", "schueleranzahl", "gebaeudezustand", "besonderheiten",
  "barrierefreiheit_hinweis",
  ...Object.keys(csvCriterionColumns),
] as const;

/** Descriptions are retained, but only explicit ratings/yes/no enter the score. */
export function csvFeatureValue(value: string): number | undefined {
  const normalized = value.trim().toLocaleLowerCase("de");
  if (/^[012](?:[.,]0+)?$/.test(normalized)) return Number(normalized.replace(",", "."));
  if (["ja", "true", "yes", "stark", "stark erfüllt", "strong"].includes(normalized)) return 2;
  if (["nein", "false", "no"].includes(normalized)) return 0;
  if (["teilweise", "partial"].includes(normalized)) return 1;
  return undefined;
}
export const csvColumns = [
  "schul_id",
  "name",
  "schulstufe",
  "state",
  "city",
  "stadtteil",
  "type",
  "upper",
  "private",
  "traegerschaft",
  "students",
  "size",
  "building",
  "special",
  "connection",
  "website_url",
  "website_verified_url",
  "zuletzt_geprueft",
  "source",
  "lat",
  "lng",
  ...modes.map((m) => `zeit_${m}`),
  "oekologisch_nachhaltig",
  "features",
  "criterion_details",
  ...extraCsvColumns,
] as const;
const requiredColumns = ["name", "state", "city", "type", "source"];
function esc(v: unknown) {
  const s = v === null || v === undefined ? "" : String(v);
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export function schoolsToCsv(schools: School[]) {
  const rows = schools.map((s) =>
    csvColumns
      .map((c) => {
        if (c === "schul_id") return esc(s.id);
        if (c === "abitur_moeglich") return esc(s.upper === null ? "" : s.upper ? "ja" : "nein");
        if (c === "schueleranzahl") return esc(s.students);
        if (c === "gebaeudezustand") return esc(s.building);
        if (c === "besonderheiten") return esc(s.special);
        const criterion = csvCriterionColumns[c];
        if (criterion) return esc(s.features[criterion] ?? s.criterion_details[c]);
        if (c.startsWith("zeit_")) return esc(s.times[c.slice(5)]);
        if (c === "oekologisch_nachhaltig") return esc(s.features["eco"]);
        if (c === "features") {
          const { eco: _eco, ...rest } = s.features;
          return esc(Object.keys(rest).length ? JSON.stringify(rest) : "");
        }
        if (c === "criterion_details") return esc(Object.keys(s.criterion_details).length ? JSON.stringify(s.criterion_details) : "");
        if (c === "upper") return esc(s.upper === null ? "" : s.upper ? "ja" : "nein");
        if (c === "private") return esc(isPrivateSchool(s) ? "ja" : "nein");
        return esc(s[c as keyof School] as unknown);
      })
      .join(";"),
  );
  return [csvColumns.join(";"), ...rows].join("\n");
}
function csvUpper(value: string) {
  const normalized = value.trim().toLocaleLowerCase("de");
  if (["ja", "true", "1", "x", "yes"].includes(normalized)) return true;
  if (["nein", "false", "0", "no"].includes(normalized)) return false;
  return null;
}
/** Dedicated criterion patches resolve existing IDs or exact name+city, never fuzzy/new schools. */
export function csvToSchools(text: string, existing: School[]) {
  const csv = readCsv(text);
  const [header, ...body] = csv.rows;
  const warnings = [...csv.warnings];
  if (!header)
    return {
      schools: [],
      errors: ["Die Datei ist leer."],
      duplicates: [] as string[],
      updates: [] as string[],
      warnings,
    };
  const headerAliases: Record<string, string> = { schul_name: "name", stadt: "city", bundesland: "state", quelle: "source" };
  const cols = header.map((h) => { const column = h.trim().toLocaleLowerCase("de"); return headerAliases[column] ?? column; });
  const columnIndex = new Map(cols.map((column, index) => [column, index]));
  const recognized = new Set<string>([...csvColumns, "stand_jahr", "id", "privat", "privatschule", "freie_traegerschaft", "freie_trägerschaft", "trägerschaft", "schultraeger", "schulträger", "traeger", "träger", "tag_der_offenen_tuer", "elterninfoabend"]);
  for (const column of cols) if (column && !recognized.has(column)) warnings.push(`Spalte „${column}“ ist unbekannt und wird nicht gespeichert.`);
  const missing = requiredColumns.filter((c) => !cols.includes(c));
  if (!cols.includes("schul_id") && !cols.includes("id")) missing.unshift("schul_id");
  const patchColumns = ["mint_freundlich", "schwerpunkt_mint", "inklusion_status", "barrierefreiheit_status", "barrierefreiheit_hinweis"];
  const criterionPatch = existing.length > 0 && patchColumns.some((column) => cols.includes(column));
  const patchCriterionIds = new Set(patchColumns.filter((column) => cols.includes(column)).map((column) => csvCriterionColumns[column]).filter((id): id is string => Boolean(id)));
  const canIdentify = cols.includes("schul_id") || cols.includes("id") || (cols.includes("name") && cols.includes("city"));
  const errors: string[] = [...csv.errors];
  if (cols.some((column) => !column)) errors.push("Die Kopfzeile enthält einen leeren Spaltennamen.");
  if (new Set(cols).size !== cols.length) errors.push("Die Kopfzeile enthält doppelte Spaltennamen.");
  if (missing.length && !(criterionPatch && canIdentify)) errors.push(`Pflichtspalten fehlen: ${missing.join(", ")}`);
  if (errors.length)
    return { schools: [], errors, duplicates: [] as string[], updates: [] as string[], warnings };
  const key = (s: { name: string; city: string }) =>
    `${s.name.trim().toLocaleLowerCase("de").replace(/\s+/g, " ")}|${s.city.trim().toLocaleLowerCase("de").replace(/\s+/g, " ")}`;
  const existingById = new Map(existing.map((school) => [school.id, school]));
  const existingByKey = new Map<string, School[]>();
  for (const school of existing) existingByKey.set(key(school), [...(existingByKey.get(key(school)) ?? []), school]);
  const seenIds = new Set(existing.map((s) => s.id));
  const existingIds = new Set(seenIds);
  const seenInFile = new Set<string>();
  const updates: string[] = [];
  const seenKeys = new Set(existing.map(key));
  const schools: School[] = [];
  const duplicates: string[] = [];
  const criterionIds = knownCriterionIds;
  body.forEach((cells, index) => {
    if (cells.length !== cols.length) { errors.push(`Zeile ${index + 2}: ${cells.length} Felder statt ${cols.length}. Trennzeichen und fehlende Felder prüfen.`); return; }
    const rawGet = (c: string) => { const position = columnIndex.get(c); return position === undefined ? "" : (cells[position] ?? "").trim(); };
    const byId = existingById.get(rawGet("schul_id") || rawGet("id"));
    const byName = (existingByKey.get(key({ name: rawGet("name"), city: rawGet("city") })) ?? [])
      .filter((school) => !rawGet("state") || school.state === normalizedState(rawGet("state")));
    if (criterionPatch && !byId && byName.length > 1) { errors.push(`Zeile ${index + 2}: Name und Ort sind nicht eindeutig. Bitte die vorhandene schul_id verwenden.`); return; }
    if (criterionPatch && byId && byName.length === 1 && byName[0]?.id !== byId.id) { errors.push(`Zeile ${index + 2}: schul_id und Name/Ort gehören zu verschiedenen Schulen.`); return; }
    const hasCriterionUpdate = patchColumns.some((column) => Boolean(rawGet(column))) || Boolean(rawGet("zuletzt_geprueft"));
    const target = criterionPatch ? byId ?? (hasCriterionUpdate ? byName[0] : undefined) : undefined;
    if (target && rawGet("state") && target.state !== normalizedState(rawGet("state"))) { errors.push(`Zeile ${index + 2}: Das Bundesland passt nicht zur vorhandenen Schule.`); return; }
    const get = (c: string) => {
      if ((c === "schul_id" || c === "id") && target) return target.id;
      const text = rawGet(c);
      return text || (target && requiredColumns.includes(c) ? String(target[c as keyof School] ?? "") : "");
    };
    const alias = (canonical: string, alternative: string) => get(canonical) || get(alternative);
    const missingFields = requiredColumns.filter((column) => !get(column) || missingCriterionText(get(column)));
    if ((!get("schul_id") && !get("id")) || missingCriterionText(get("schul_id") || get("id"))) missingFields.unshift("schul_id");
    if (missingFields.length) { errors.push(`Zeile ${index + 2}: Pflichtangaben fehlen: ${missingFields.join(", ")}.`); return; }
    for (const [column, min, max] of [["lat", 47, 56], ["lng", 5, 16]] as const) {
      const value = get(column);
      if (value && (!Number.isFinite(Number(value.replace(",", "."))) || Number(value.replace(",", ".")) < min || Number(value.replace(",", ".")) > max)) { errors.push(`Zeile ${index + 2}: „${column}“ muss eine gültige Koordinate zwischen ${min} und ${max} sein.`); return; }
    }
    for (const column of ["private", "privat", "privatschule", "freie_traegerschaft", "freie_trägerschaft"]) {
      const value = get(column);
      if (value && !missingCriterionText(value) && !privateCsvFlag(value) && !["0", "nein", "false", "no", "staatlich", "öffentlich"].includes(value.toLocaleLowerCase("de"))) { errors.push(`Zeile ${index + 2}, „${column}“: Unbekannte Kennzeichnung „${value}“. Bitte ja, nein oder Keine Angabe verwenden.`); return; }
    }
    const upperText = alias("upper", "abitur_moeglich");
    if (upperText && csvUpper(upperText) === null && !missingCriterionText(upperText)) warnings.push(`Zeile ${index + 2}: „${upperText}“ bestätigt keine Abitur-Möglichkeit.`);
    const checkedText = get("zuletzt_geprueft");
    if (checkedText && !parseDate(checkedText)) warnings.push(`Zeile ${index + 2}: Prüfdatum „${checkedText}“ ist ungültig.`);
    const times: Record<string, number> = {};
    for (const m of modes) {
      const n = Number(get(`zeit_${m}`).replace(",", "."));
      if (get(`zeit_${m}`) && Number.isFinite(n)) times[m] = n;
    }
    let features: Record<string, number> = {};
    try {
      features = get("features")
        ? z.record(z.string(), z.number().int().min(0).max(2)).parse(JSON.parse(get("features")))
        : {};
      if (Object.keys(features).some((id) => !criterionIds.has(id))) {
        throw new Error("Unknown criterion");
      }
    } catch {
      errors.push(
        `Zeile ${index + 2}: Spalte „features“ ist ungültig (nur bekannte Kriterien mit 0, 1 oder 2).`,
      );
      return;
    }
    let criterion_details: Record<string, string> = {};
    if (get("criterion_details")) {
      try { criterion_details = z.record(z.string(), z.string()).parse(JSON.parse(get("criterion_details"))); }
      catch { errors.push(`Zeile ${index + 2}: „criterion_details“ muss gültige JSON-Beschreibungen enthalten.`); return; }
    }
    const eco = get("oekologisch_nachhaltig");
    if (eco) {
      const ecoValue = csvFeatureValue(eco);
      if (ecoValue === undefined && !missingCriterionText(eco)) {
        errors.push(`Zeile ${index + 2}: „oekologisch_nachhaltig“ muss 0, 1 oder 2 sein.`);
        return;
      }
      if (ecoValue === undefined) { delete features["eco"]; criterion_details["oekologisch_nachhaltig"] = eco; }
      else features = { ...features, eco: ecoValue };
    }
    let invalidCriterion = false;
    const mintValues = ["schwerpunkt_mint", "mint_freundlich"].map(rawGet).filter(Boolean);
    if (mintValues.length === 2 && csvFeatureValue(mintValues[0] ?? "") !== csvFeatureValue(mintValues[1] ?? "")) {
      errors.push(`Zeile ${index + 2}: mint_freundlich und schwerpunkt_mint widersprechen sich. Bitte denselben MINT-Wert verwenden.`);
      return;
    }
    for (const [column, criterion] of Object.entries(csvCriterionColumns)) {
      const text = get(column);
      if (!text) continue;
      const rating = csvFeatureValue(text) ?? documentedAccessValue(column, text);
      if (rating !== undefined) {
        if (!criterion_details[column] || missingCriterionText(criterion_details[column] ?? "") || csvFeatureValue(criterion_details[column] ?? "") !== undefined) criterion_details[column] = text;
        if (features[criterion] !== undefined && features[criterion] !== rating) warnings.push(`Zeile ${index + 2}, „${column}“: ${rating} ersetzt den abweichenden JSON-Wert ${features[criterion]}.`);
        features[criterion] = rating;
      } else if (missingCriterionText(text)) {
        criterion_details[column] = text; delete features[criterion];
        if (criterion === "mint") { criterion_details["mint_freundlich"] = text; criterion_details["schwerpunkt_mint"] = text; }
      }
      else if (/^[+-]?\d+(?:[.,]\d+)?$/.test(text.trim())) { errors.push(`Zeile ${index + 2}, „${column}“: „${text}“ ist ungültig. Erlaubt: 0, 1, 2 oder Keine Angabe.`); invalidCriterion = true; }
      else { criterion_details[column] = text; warnings.push(`Zeile ${index + 2}, „${column}“: Text wird nur als Beschreibung gespeichert, nicht bewertet.`); }
      if (criterion === "profile") warnings.push(`Zeile ${index + 2}: Alter Sammelwert bleibt gespeichert; daraus entstehen keine Einzelbewertungen.`);
    }
    if (invalidCriterion) return;
    if (features["mint"] !== undefined && rawGet("stand_jahr") && rawGet("source")) {
      criterion_details["mint_freundlich"] = `Quelle: ${rawGet("source")}; Standjahr: ${rawGet("stand_jahr")}`;
    }
    const schulstufe = normalizedSchoolLevel(get("schulstufe"));
    if (get("schulstufe") && !schulstufe) {
      errors.push(`Zeile ${index + 2}: „schulstufe“ muss grundschule oder weiterfuehrend sein.`);
      return;
    }
    const state = normalizedState(get("state"));
    if (!state) { errors.push(`Zeile ${index + 2}: Unbekanntes Bundesland „${get("state")}“.`); return; }
    const opt = (c: string) => get(c) || undefined;
    const fieldAliases: Record<string, string> = { schul_id: "id", abitur_moeglich: "upper", schueleranzahl: "students", gebaeudezustand: "building", besonderheiten: "special", privat: "private", privatschule: "private", freie_traegerschaft: "private", freie_trägerschaft: "private", trägerschaft: "traegerschaft", schultraeger: "traegerschaft", schulträger: "traegerschaft", traeger: "traegerschaft", träger: "traegerschaft" };
    const csv_fields = cols.filter((column) => rawGet(column) &&
      (!(["private", "privat", "privatschule", "freie_traegerschaft", "freie_trägerschaft", "upper", "abitur_moeglich", "schulstufe"].includes(column)) || !missingCriterionText(get(column)))).map((column) => fieldAliases[column] ?? column);
    const parsed = schoolSchema.safeParse({
      id: get("schul_id") || get("id"),
      name: get("name"),
      state,
      city: get("city"),
      stadtteil: get("stadtteil"),
      type: get("type"),
      source: get("source"),
      schulstufe: schulstufe || undefined,
      upper: csvUpper(alias("upper", "abitur_moeglich")),
      private: ["private", "privat", "privatschule", "freie_traegerschaft", "freie_trägerschaft"].some((column) => privateCsvFlag(get(column))),
      traegerschaft: ["traegerschaft", "trägerschaft", "schultraeger", "schulträger", "traeger", "träger"].map(get).filter(Boolean).join(" · "),
      students: alias("students", "schueleranzahl") ? Number(alias("students", "schueleranzahl")) : null,
      size: opt("size"),
      building: alias("building", "gebaeudezustand") || undefined,
      special: alias("special", "besonderheiten") || undefined,
      adresse: get("adresse"),
      criterion_details,
      barrierefreiheit_hinweis: get("barrierefreiheit_hinweis"),
      csv_fields,
      connection: opt("connection"),
      website_url: get("website_url") || null,
      website_verified_url: get("website_verified_url") || null,
      // Single-school visit dates are no longer maintained: legacy columns are ignored, stored values stay untouched.
      zuletzt_geprueft: get("zuletzt_geprueft") || null,
      lat: get("lat") ? Number(get("lat").replace(",", ".")) : null,
      lng: get("lng") ? Number(get("lng").replace(",", ".")) : null,
      times,
      features,
    });
    if (!parsed.success || !parsed.data.id || !parsed.data.name) {
      errors.push(`Zeile ${index + 2}: Pflichtangaben fehlen oder sind ungültig${!parsed.success ? ` (${parsed.error.issues.map((issue) => issue.path.join(".")).join(", ")})` : ""}.`);
      return;
    }
    if (target) {
      if (seenInFile.has(target.id)) { duplicates.push(target.name); return; }
      seenInFile.add(target.id);
      updates.push(target.name);
      // Name+city patches update only the dedicated supplied criteria/hint and review date.
      schools.push({ ...parsed.data, id: target.id, ...(byId ? {} : {
        ...target, times: {}, zuletzt_geprueft: rawGet("zuletzt_geprueft") || null,
        features: Object.fromEntries(Object.entries(parsed.data.features).filter(([id]) => patchCriterionIds.has(id))),
        criterion_details: Object.fromEntries(Object.entries(parsed.data.criterion_details).filter(([column]) => patchCriterionIds.has(csvCriterionColumns[column] ?? ""))),
        ...(rawGet("barrierefreiheit_hinweis") ? { barrierefreiheit_hinweis: parsed.data.barrierefreiheit_hinweis } : {}),
        csv_fields: ["features", "criterion_details", ...(rawGet("barrierefreiheit_hinweis") ? ["barrierefreiheit_hinweis"] : []), ...(rawGet("zuletzt_geprueft") ? ["zuletzt_geprueft"] : [])],
      }) });
      return;
    }
    if (existingIds.has(parsed.data.id) && !seenInFile.has(parsed.data.id)) {
      // Same id as an existing school: an update (e.g. new visit dates), merged on the server.
      seenInFile.add(parsed.data.id);
      updates.push(parsed.data.name);
      schools.push(parsed.data);
      return;
    }
    if (seenIds.has(parsed.data.id) || seenKeys.has(key(parsed.data))) {
      duplicates.push(parsed.data.name);
      return;
    }
    seenIds.add(parsed.data.id);
    seenInFile.add(parsed.data.id);
    seenKeys.add(key(parsed.data));
    schools.push(parsed.data);
  });
  return { schools, errors, duplicates, updates, warnings };
}

export function catalogStats(schools: School[]) {
  const perState = Object.fromEntries(states.map((state) => [state, 0]));
  for (const school of schools) {
    if (school.state in perState) perState[school.state] = (perState[school.state] ?? 0) + 1;
  }
  return { total: schools.length, perState };
}

/** Rows per save request, so large CSV files never hit request or timeout limits. */
export const IMPORT_CHUNK_SIZE = 250;
export function chunkRows<T>(rows: T[], size = IMPORT_CHUNK_SIZE): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < rows.length; i += size) chunks.push(rows.slice(i, i + size));
  return chunks;
}

export const ADMIN_PAGE_SIZE = 25;
/** Admin table filter: name, city or postcode (from the stored address). */
export function filterAdminSchools(schools: School[], query: string) {
  const q = query.trim().toLocaleLowerCase("de");
  if (!q) return schools;
  return schools.filter((s) =>
    [s.name, s.city, s.adresse ?? ""].some((v) => v.toLocaleLowerCase("de").includes(q)),
  );
}

/** Regional bounding box covers the full 45 km fallback, including rounding and latitude margin. */
export const AREA_MARGIN_KM = 47;
export function areaAround(home: { lat: number; lng: number }, marginKm = AREA_MARGIN_KM) {
  const dLat = marginKm / 111;
  const dLng = marginKm / (111 * Math.max(0.2, Math.cos((home.lat * Math.PI) / 180)));
  return { min_lat: home.lat - dLat, max_lat: home.lat + dLat, min_lng: home.lng - dLng, max_lng: home.lng + dLng };
}
/** States with at least one imported school, in alphabetical order. */
export function availableStates(counts: { state: string; schools: number }[]) {
  return counts.filter((c) => c.schools > 0 && states.includes(c.state)).map((c) => c.state).sort((a, b) => a.localeCompare(b, "de"));
}
