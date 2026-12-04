import { useMemo } from "react";
import type { Filters, School } from "@/lib/schulomat/model";
import { selectRadiusResults } from "@/lib/schulomat/radius-search";

/** Local straight-line matching; no routing providers or household persistence. */
export function useRadiusSearch(catalog: School[], home: { lat: number; lng: number } | null, filters: Filters, catalogLoading: boolean) {
  const lat = home?.lat;
  const lng = home?.lng;
  const selected = useMemo(() => {
    if (lat === undefined || lng === undefined || catalogLoading) return { matches: [], radius: filters.radiusKm };
    return selectRadiusResults(catalog, filters, { lat, lng });
  }, [catalog, catalogLoading, filters, lat, lng]);
  return { ...selected, pending: !!home && catalogLoading };
}
