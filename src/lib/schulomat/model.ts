import { z } from "zod";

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
export const criterionGroups = [
  {
    title: "Fächer & Praxis",
    items: [
      ["mint", "MINT & Technik"],
      ["languages", "Sprachen & Bilingualität"],
      ["sport", "Sport & Bewegung"],
      ["music", "Musik & Orchester"],
      ["art", "Theater & Kunst"],
      ["practice", "Praxis & Werkstätten"],
      ["digital", "Digitalisierung & Tablets"],
    ],
  },
  {
    title: "Zeit, Struktur & Lernkultur",
    items: [
      ["halfDay", "Halbtagsschule – früher Feierabend"],
      ["fullDay", "Gebundene Ganztagsschule"],
      ["study", "Lernzeiten statt Hausaufgaben"],
      ["gentle", "Sanfter Einstieg ohne strengen Notendruck"],
      ["small", "Kleine, überschaubare Schüleranzahl"],
      ["calm", "Ruhiges & leistungsstarkes Umfeld"],
      ["admission", "Hohe Aufnahmewahrscheinlichkeit"],
    ],
  },
  {
    title: "Essen, Ausstattung & Wohlbefinden",
    items: [
      ["canteen", "Gute Mensa"],
      ["veggie", "Vegetarisches / veganes Essen"],
      ["halal", "Kein Schweinefleisch / Halal-Optionen"],
      ["allergy", "Allergiefreundlichkeit"],
      ["support", "Unterstützung bei ADHS, Ängsten & LRS"],
      ["accessible", "Barrierefreies Gebäude"],
      ["building", "Gepflegte Räume, Gebäude & Toiletten"],
    ],
  },
] as const;
export const criteria = criterionGroups.flatMap((group) =>
  group.items.map(([id, label]) => ({ id, label })),
);
export type Priority = { value: number; reviewed: boolean };
export type Priorities = Record<string, Priority>;
export type Mode = "walk" | "bike" | "direct" | "transit" | "car";
export type Goal = "abitur" | "middle" | "practice" | "all";
export type Grade = "five" | "middle" | "upper";
export const modeLabels: Record<Mode, string> = {
  walk: "Zu Fuß",
  bike: "Fahrrad",
  direct: "Bus/Bahn direkt",
  transit: "Bus/Bahn",
  car: "Auto",
};
export const schoolSchema = z.object({
  id: z.string(),
  name: z.string(),
  state: z.string(),
  city: z.string(),
  type: z.string(),
  upper: z.boolean().nullable(),
  private: z.boolean(),
  students: z.number().nullable().default(null),
  size: z.string().default("Noch nicht bestätigt"),
  times: z.record(z.string(), z.number()).default({}),
  connection: z.string().default("Noch nicht bestätigt"),
  special: z.string().default("Schwerpunkte noch nicht bestätigt."),
  building: z.string().default("Noch keine verlässliche Angabe zum Gebäudezustand."),
  features: z.record(z.string(), z.number()).default({}),
  source: z.string(),
  grades: z.array(z.number()).optional(),
  custom: z.boolean().optional(),
});
export type School = z.infer<typeof schoolSchema>;
export type Filters = {
  state: string;
  neighbors: boolean;
  grade: Grade;
  goal: Goal;
  private: boolean;
  modes: Mode[];
  maxTime: number;
  pinned: string[];
};
export const defaultFilters: Filters = {
  state: "Bremen",
  neighbors: true,
  grade: "five",
  goal: "all",
  private: false,
  modes: ["bike", "direct"],
  maxTime: 25,
  pinned: [],
};
export function initialPriorities(): Priorities {
  return Object.fromEntries(criteria.map((c) => [c.id, { value: 0, reviewed: false }]));
}
export function setPriority(priorities: Priorities, id: string, value: number): Priorities {
  return { ...priorities, [id]: { value: Math.max(0, Math.min(2, value)), reviewed: true } };
}
export function appendWish(wishes: string[]) {
  return wishes.length < 3 ? [...wishes, ""] : wishes;
}
const neighbors: Record<string, string[]> = {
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
export function fastestRoute(school: School, modes: Mode[]) {
  return modes
    .map((mode) => ({ mode, minutes: school.times[mode] }))
    .filter((r): r is { mode: Mode; minutes: number } => r.minutes !== undefined)
    .sort((a, b) => a.minutes - b.minutes)[0];
}
export function eligible(school: School, filters: Filters) {
  // Pinned schools override geographical/time preferences, never private/qualification rules.
  if (school.private && !filters.private) return false;
  if ((filters.goal === "abitur" || filters.grade === "upper") && school.upper !== true)
    return false;
  if (
    school.grades &&
    !school.grades.some((g) =>
      filters.grade === "five" ? g === 5 : filters.grade === "middle" ? g >= 6 && g <= 10 : g >= 11,
    )
  )
    return false;
  if (filters.pinned.includes(school.id)) return true;
  if (
    school.state !== filters.state &&
    !(filters.neighbors && neighbors[filters.state]?.includes(school.state))
  )
    return false;
  const route = fastestRoute(school, filters.modes);
  return route !== undefined && route.minutes <= filters.maxTime;
}
export function matchScore(
  school: School,
  priorities: Priorities,
  ratings: Record<string, number> = {},
) {
  let earned = 0,
    possible = 0,
    covered = 0;
  for (const c of criteria) {
    const weight = priorities[c.id]?.value ?? 0;
    if (weight === 0) continue;
    possible += weight * 2;
    const feature = school.features[c.id];
    if (feature !== undefined) {
      earned += weight * feature;
      covered += weight * 2;
    }
  }
  for (const rating of Object.values(ratings)) {
    possible += 6;
    earned += rating * 2;
    covered += 6;
  }
  return {
    percent: possible ? Math.round((earned / possible) * 100) : null,
    coverage: possible ? Math.round((covered / possible) * 100) : 0,
  };
}
export function mapsLink(address: string, school: School) {
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(address)}&destination=${encodeURIComponent(school.name + ", " + school.city)}&travelmode=transit`;
}
