/**
 * Stand der Schuldaten, sichtbar oben auf der Seite.
 * month: 0 = noch kein Monat hinterlegt (dann erscheint nur die Jahreszahl).
 * 1–12 = Monat, der automatisch in der gerade gewählten Sprache ausgeschrieben wird.
 */
export const SCHOOL_DATA_STAND: { year: number; month: number } = { year: 2026, month: 0 };

export function dataStandLabel(
  locale: string,
  stand: { year: number; month: number } = SCHOOL_DATA_STAND,
) {
  if (stand.month >= 1 && stand.month <= 12) {
    return new Date(stand.year, stand.month - 1, 1).toLocaleDateString(locale, {
      month: "long",
      year: "numeric",
    });
  }
  return String(stand.year);
}
