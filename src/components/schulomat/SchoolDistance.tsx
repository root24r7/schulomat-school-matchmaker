import { schoolJourneyEstimates } from "@/lib/schulomat/distance-estimates";
import type { Translator } from "@/lib/schulomat/i18n";

export function SchoolDistance({ distance, t, locale }: { distance: number | undefined; t: Translator; locale: string }) {
  const estimates = schoolJourneyEstimates(distance);
  if (!estimates) return null;
  return <div className="space-y-1">
    <p>{t("Luftlinie")}: {estimates.distanceKm.toLocaleString(locale, { maximumFractionDigits: 1 })} km</p>
    <p>{t("Richtwert Bus")}: {t("ca.")} {estimates.busMinutes.toLocaleString(locale)} {t("Min.")}</p>
    <p>{t("Richtwert Fahrrad")}: {t("ca.")} {estimates.bicycleMinutes.toLocaleString(locale)} {t("Min.")}</p>
  </div>;
}