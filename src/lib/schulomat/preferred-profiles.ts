export const preferredProfileOptions = [
  { id: "mint", label: "MINT bevorzugen", badge: "MINT-Treffer" },
  { id: "sport", label: "Sport bevorzugen", badge: "Sport-Treffer" },
  { id: "art", label: "Kunst & Kreativität bevorzugen", badge: "Kunst-Treffer" },
] as const;
export type PreferredProfileId = (typeof preferredProfileOptions)[number]["id"];

/** Only explicit individual values 1/2 count; legacy profiles and descriptions never qualify. */
export function preferredProfileHits(school: { features: Record<string, number> }, selected: readonly PreferredProfileId[]) {
  return preferredProfileOptions.filter(({ id }) => selected.includes(id) &&
    (school.features[id] === 1 || school.features[id] === 2));
}

/** Input is already distance ordered; matching-count ties retain that order. No school is removed. */
export function sortPreferredProfiles<T extends { features: Record<string, number> }>(schools: T[], selected: readonly PreferredProfileId[]) {
  return [...schools].sort((a, b) => preferredProfileHits(b, selected).length - preferredProfileHits(a, selected).length);
}