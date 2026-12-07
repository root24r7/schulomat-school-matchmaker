import { schoolGoogleMapsRoute, schoolJourneyEstimates, type JourneyCoordinates } from "@/lib/schulomat/distance-estimates";
import type { Translator } from "@/lib/schulomat/i18n";
import { Button } from "@/components/ui/button";
import { ExternalLink } from "lucide-react";

export function SchoolDistance({ distance, t, locale, origin, destination }: {
  distance: number | undefined; t: Translator; locale: string;
  origin?: JourneyCoordinates | null; destination?: JourneyCoordinates | null;
}) {
  const estimates = schoolJourneyEstimates(distance);
  if (!estimates) return null;
  const route = schoolGoogleMapsRoute(origin, destination);
  return <div className="space-y-1">
    <p>{t("Luftlinie")}: {estimates.distanceKm.toLocaleString(locale, { maximumFractionDigits: 1 })} km</p>
    {estimates.bicycleMinutes !== null && <p>{t("Richtwert Fahrrad")}: {t("ca.")} {estimates.bicycleMinutes.toLocaleString(locale)} {t("Min.")}</p>}
    {route && <Button asChild variant="outline" size="sm" className="mt-2 h-auto min-h-10 w-full justify-start whitespace-normal text-left text-xs no-print">
      <a href={route} target="_blank" rel="noopener noreferrer"><ExternalLink className="shrink-0" />{t("In Google Maps Route prüfen")}</a>
    </Button>}
  </div>;
}