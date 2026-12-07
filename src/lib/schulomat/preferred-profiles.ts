export const preferredProfileOptions = [
  { id: "mint", badge: "MINT-Treffer" },
  { id: "sport", badge: "Sport-Treffer" },
  { id: "art", badge: "Kunst-Treffer" },
] as const;
export type PreferredProfileId = (typeof preferredProfileOptions)[number]["id"];

/** Only explicit individual values 1/2 count; legacy profiles and descriptions never qualify. */
export function preferredProfileHits(school: { features: Record<string, number> }, selected: readonly PreferredProfileId[]) {
  return preferredProfileOptions.filter(({ id }) => selected.includes(id) &&
    (school.features[id] === 1 || school.features[id] === 2));
}
