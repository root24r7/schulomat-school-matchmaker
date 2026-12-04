import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { calculateRoutes } from "@/lib/schulomat/functions";
import { distanceKm, withinRadius, type Filters, type School } from "@/lib/schulomat/model";
import { matchesAtRadius, matchesSchoolType, searchRadii } from "@/lib/schulomat/radius-search";

type Result = { key: string; source: School[]; times: Record<string, Record<string, number>>; radius: number; pending: boolean; failed: boolean };
/** Sequential distance stages and small route requests; household coordinates remain transient. */
export function useRadiusSearch(catalog: School[], home: { lat: number; lng: number } | null, filters: Filters, catalogLoading: boolean) {
  const routes = useServerFn(calculateRoutes);
  const key = JSON.stringify([home?.lat, home?.lng, filters.level, filters.goal, filters.private, filters.radiusKm, filters.maxTime, filters.modes]);
  const [result, setResult] = useState<Result | null>(null);
  const lat = home?.lat;
  const lng = home?.lng;
  useEffect(() => {
    if (lat === undefined || lng === undefined || catalogLoading) return;
    let cancelled = false;
    const point = { lat, lng };
    const times: Record<string, Record<string, number>> = {};
    let failed = false;
    const publish = (radius: number, pending: boolean) => {
      if (!cancelled) setResult({ key, source: catalog, times: { ...times }, radius, pending, failed });
    };
    publish(filters.radiusKm, true);
    void (async () => {
      for (const radius of searchRadii(filters.radiusKm)) {
        if (cancelled) return;
        publish(radius, true);
        const candidates = catalog.filter((school): school is School & { lat: number; lng: number } =>
          school.lat !== null && school.lng !== null && matchesSchoolType(school, filters) &&
          withinRadius(school, point, radius) && times[school.id] === undefined,
        ).sort((a, b) => distanceKm(point, a) - distanceKm(point, b));
        for (let i = 0; i < candidates.length; i += 10) {
          if (cancelled) return;
          const batch = candidates.slice(i, i + 10);
          try {
            const response = await routes({ data: { ...point, schools: batch.map(({ id, lat: schoolLat, lng: schoolLng }) => ({ id, lat: schoolLat, lng: schoolLng })) } });
            if (cancelled) return;
            failed ||= response.failed;
            for (const school of batch) times[school.id] = response.times[school.id] ?? {};
          } catch {
            if (cancelled) return;
            failed = true;
            for (const school of batch) times[school.id] = {};
          }
          const checked = catalog.map((school) => ({ ...school, times: times[school.id] ?? {} }));
          // Candidates are distance-ordered: once the nearest five are known, farther routes cannot enter the top five.
          if (matchesAtRadius(checked, filters, point, radius).length >= 5) break;
        }
        const withRoutes = catalog.map((school) => ({ ...school, times: times[school.id] ?? {} }));
        if (matchesAtRadius(withRoutes, filters, point, radius).length) {
          publish(radius, false);
          return;
        }
      }
      publish(45, false);
    })();
    return () => { cancelled = true; };
  }, [catalog, catalogLoading, key, lat, lng, routes, filters]);
  const current = result?.key === key && result.source === catalog ? result : null;
  return {
    times: current?.times ?? {},
    radius: current?.radius ?? filters.radiusKm,
    pending: !!home && (catalogLoading || !current || current.pending),
    failed: current?.failed ?? false,
  };
}