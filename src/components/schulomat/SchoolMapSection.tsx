import { lazy, Suspense, useMemo, useState } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MAX_EXTRA, type School } from "@/lib/schulomat/model";
import type { Translator } from "@/lib/schulomat/i18n";
import { SchoolDistance } from "./SchoolDistance";
import type { MapSchool } from "./ResultMap";

const ResultMap = lazy(() => import("./ResultMap"));
export const EXTRA_LIMIT_HINT = "Höchstens 3 zusätzliche Schulen. Entfernt eine, um eine andere zu wählen.";

/** Map of the result step: recommended schools get the ring, any other school can join the comparison. */
export function SchoolMapSection({ home, radiusKm, top, shownTop, extras, others, distances, onAdd, onRemove, t, locale }: {
  home: { lat: number; lng: number }; radiusKm: number;
  /** `top` are all recommendations, `shownTop` those still in the comparison. */
  top: School[]; shownTop: School[]; extras: School[]; others: School[];
  distances: Record<string, number>;
  onAdd: (school: School) => void; onRemove: (school: School) => void;
  t: Translator; locale: string;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const points = useMemo(() => {
    const kinds: [MapSchool["kind"], School[]][] = [["other", others], ["top-off", top.filter((school) => !shownTop.includes(school))], ["extra", extras], ["top", shownTop]];
    return kinds.flatMap(([kind, list]) => list.flatMap((school): MapSchool[] =>
      school.lat === null || school.lng === null ? [] : [{ id: school.id, name: school.name, lat: school.lat, lng: school.lng, kind }]));
  }, [top, shownTop, extras, others]);
  const active = [...top, ...extras, ...others].find((school) => school.id === activeId);
  const full = extras.length >= MAX_EXTRA;
  const isTop = (school: School) => top.includes(school);
  const inComparison = (school: School) => shownTop.includes(school) || extras.includes(school);
  /** Recommendations can always return; other schools only while an extra place is free. */
  const canAdd = (school: School) => isTop(school) || !full;
  function pick(id: string) {
    setActiveId(id);
    const school = [...top, ...extras, ...others].find((candidate) => candidate.id === id);
    if (!school) return;
    if (inComparison(school)) onRemove(school);
    else if (canAdd(school)) onAdd(school);
  }
  const placeholder = <div className="result-map" aria-hidden />;
  return (
    <section className="map-section no-print" aria-label={t("Karte der Schulen")}>
      <p className="mb-2 text-sm">{t("Die größeren gelben Punkte sind die nächsten Schulen. Kleine rote Punkte sind weitere Schulen; gelb heißt im Vergleich, weiß heißt abgewählt. Ein Klick auf einen Punkt nimmt die Schule in den Vergleich auf, ein weiterer Klick wählt sie wieder ab. Am Handy zeigt das erste Tippen den Namen, das zweite wählt aus oder ab.")}</p>
      <ClientOnly fallback={placeholder}>
        <Suspense fallback={placeholder}>
          <ResultMap home={home} homeLabel={t("Euer Startpunkt")} radiusKm={radiusKm} schools={points} activeId={activeId} onFocus={setActiveId} onPick={pick} />
        </Suspense>
      </ClientOnly>
      <div className="map-info" role="status">
        <p className="text-xs text-muted-foreground">{t("{count} von {total} Empfehlungen im Vergleich", { count: shownTop.length, total: top.length })} · {t("{count} von 3 gewählt", { count: extras.length })}{full && ` · ${t(EXTRA_LIMIT_HINT)}`}</p>
        {active && (
          <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <div className="min-w-0 text-xs text-muted-foreground">
              <strong className="block text-sm text-foreground">{active.name}</strong>
              {isTop(active) && <span className="rank-badge mb-1">{t("Empfohlen")}</span>}{" "}
              {active.city} · {active.type}
              <SchoolDistance distance={distances[active.id]} t={t} locale={locale} />
            </div>
            {inComparison(active) ? <Button variant="outline" onClick={() => onRemove(active)}><X />{t("Aus dem Vergleich entfernen")}</Button>
              : <Button disabled={!canAdd(active)} onClick={() => onAdd(active)}><Plus />{t("Zum Vergleich hinzufügen")}</Button>}
          </div>
        )}
      </div>
    </section>
  );
}
