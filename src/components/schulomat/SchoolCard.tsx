import {
  Building2,
  CheckCircle2,
  ExternalLink,
  Globe,
  Heart,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  profileCriteria,
  criteriaFor,
  isPrimarySchool,
  criterionState,
  criterionStateLabels,
  childFeelingLabel,
  type Priorities,
  type School,
} from "@/lib/schulomat/model";
import type { Translator } from "@/lib/schulomat/i18n";
import { CriterionDots } from "./CriterionDots";

export function SchoolCard({
  school: s,
  distance,
  selectedRadius,
  sameDistrict = false,
  extra,
  rank,
  priorities,
  onRemove,
  favorite,
  favoriteDisabled,
  onToggleFavorite,
  t,
  locale,
  childName = "",
}: {
  distance?: number | undefined;
  selectedRadius?: number | undefined;
  sameDistrict?: boolean;
  school: School;
  extra: boolean;
  rank?: number | undefined;
  priorities: Priorities;
  onRemove: () => void;
  favorite: boolean;
  favoriteDisabled: boolean;
  onToggleFavorite: () => void;
  t: Translator;
  locale: string;
  childName?: string;
}) {
  const chosen = criteriaFor(isPrimarySchool(s) ? "primary" : "secondary").filter((criterion) =>
    (priorities[criterion.id]?.value ?? 0) > 0 ||
    (profileCriteria.some(([id]) => id === criterion.id) && (s.features[criterion.id] ?? 0) > 0),
  );
  return (
    <article className="school-card">
      <div className="mb-2 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
        <div className="min-w-0 text-xs text-muted-foreground">
          {s.city} · {s.type}
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            aria-label={`${s.name}: ${t(favorite ? "Gemerkt" : "Merken")}`}
            aria-pressed={favorite}
            disabled={favoriteDisabled && !favorite}
            title={favoriteDisabled && !favorite ? t("Maximal 4 Schulen können gemerkt werden.") : undefined}
            onClick={onToggleFavorite}
          >
            <Heart className={favorite ? "favorite-active" : undefined} />
            {t(favorite ? "Gemerkt" : "Merken")}
          </Button>
          {extra && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              aria-label={`${s.name} ${t("aus dem Vergleich entfernen")}`}
              onClick={onRemove}
            >
              {t("Eigene Wahl")} <X />
            </Button>
          )}
        </div>
      </div>
      <h2>{s.name}</h2>
      {sameDistrict && <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground"><Building2 size={13} />{t("Gleicher Stadtteil")}</p>}
      {rank !== undefined && <div className="rank-badge mt-3">{t("Rang {rank}", { rank })}</div>}
      {distance !== undefined && <p className="mt-2 text-xs text-muted-foreground">{t("{distance} km Luftlinie", { distance: distance.toLocaleString(locale, { maximumFractionDigits: 1 }) })}</p>}
      {distance !== undefined && selectedRadius !== undefined && distance > selectedRadius && <p className="mt-2 text-sm font-semibold text-warning">{t("Außerhalb eures gewählten Umkreises")}</p>}
      <ul className="school-facts">
        {s.students !== null && s.students > 0 && (
          <li>
            <Users />
            <span>{t("ca. {count} Schüler:innen", { count: s.students.toLocaleString(locale) })}</span>
          </li>
        )}
        {s.building.trim() && (
          <li>
            <Building2 />
            <span>{s.building}</span>
          </li>
        )}
      </ul>
      {chosen.length > 0 && (
        <dl className="mt-4 grid gap-2 text-xs">
          {chosen.map(({ id, label }) => {
            const state = criterionState(s.features[id]);
            return <div key={id} className={`criterion-field criterion-${state}`}>
              <dt className="font-semibold">{t(label)}</dt>
              <dd className="mt-1 flex items-center gap-2"><CriterionDots state={state} />{t(criterionStateLabels[state])}</dd>
            </div>;
          })}
        </dl>
      )}
      <div className="mt-4 grid gap-2">
        <p className="border-t border-border pt-3 text-xs text-muted-foreground">{childFeelingLabel(childName, t)}</p>
        {s.website_url?.trim() && (
          <Button asChild variant="outline" className="min-h-11 w-full">
            <a href={s.website_url} target="_blank" rel="noopener noreferrer">
              <Globe />
              {t("Schul-Website")}
            </a>
          </Button>
        )}
      </div>
    </article>
  );
}
