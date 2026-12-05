/** Editorial release is independent of imported data: paused states stay available to admins. */
export const PUBLIC_CATALOG_STATES: readonly string[] = ["Bremen"];
export const PUBLIC_CATALOG_NOTICE = "Schuldaten verfügbar zurzeit für Bremen.";

export function isPublicCatalogState(state: string | null | undefined): boolean {
  return typeof state === "string" && PUBLIC_CATALOG_STATES.includes(state.trim());
}

export function publicCatalogRows<T extends { state: string }>(rows: readonly T[]): T[] {
  return rows.filter((row) => isPublicCatalogState(row.state));
}