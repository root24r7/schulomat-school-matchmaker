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
  selectedCriterionIds,
  criterionPreferenceHits,
  type Priorities,
  type School,
} from "@/lib/schulomat/model";
import type { Translator } from "@/lib/schulomat/i18n";
import { CriterionRating } from "./CriterionRating";
import { SchoolDistance } from "./SchoolDistance";
import { verifiedSchoolWebsite } from "@/lib/schulomat/school-website";
import { preferredProfileHits, type PreferredProfileId } from "@/lib/schulomat/preferred-profiles";
import type { JourneyCoordinates } from "@/lib/schulomat/distance-estimates";

export function SchoolCard({
  school: s,
  distance,
  origin = null,
  selectedRadius,
  sameDistrict = false,
  extra,
  rank,
  priorities,
  preferredProfiles = [],
  onRemove,
  favorite,
  favoriteDisabled,
  onToggleFavorite,
  t,
  locale,
}: {
  distance?: number | undefined;
  origin?: JourneyCoordinates | null;
  selectedRadius?: number | undefined;
  sameDistrict?: boolean;
  school: School;
  extra: boolean;
  rank?: number | undefined;
  priorities: Priorities;
  preferredProfiles?: PreferredProfileId[];
  onRemove: () => void;
  favorite: boolean;
  favoriteDisabled: boolean;
  onToggleFavorite: () => void;
  t: Translator;
  locale: string;
}) {
  const website = verifiedSchoolWebsite(s);
  const hits = preferredProfileHits(s, preferredProfiles);
  const selected = selectedCriterionIds(priorities, isPrimarySchool(s) ? "primary" : "secondary");
  const fulfilled = criterionPreferenceHits(s, selected);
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
      {hits.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{hits.map(({ id, badge }) => (
        <span key={id} className="inline-flex items-center gap-1 rounded-sm bg-secondary px-2 py-1 text-xs font-semibold text-secondary-foreground"><CheckCircle2 size={14} />{t(badge)}</span>
      ))}</div>}
      {sameDistrict && <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground"><Building2 size={13} />{t("Gleicher Stadtteil")}</p>}
      {rank !== undefined && <div className="rank-badge mt-3">{t("Rang {rank}", { rank })}</div>}
      {selected.length > 0 && <p className="mt-2 text-xs font-medium text-muted-foreground">{t("{count} von {total} Wünschen erfüllt", { count: fulfilled, total: selected.length })}</p>}
      {distance !== undefined && <div className="mt-3 text-xs text-muted-foreground"><SchoolDistance distance={distance} t={t} locale={locale} origin={origin} destination={s.lat !== null && s.lng !== null ? { lat: s.lat, lng: s.lng } : null} /></div>}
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
              <dd className="mt-1"><CriterionRating state={state} t={t} /></dd>
              {id === "accessibility" && s.barrierefreiheit_hinweis && <dd className="mt-1">{s.barrierefreiheit_hinweis}</dd>}
            </div>;
          })}
        </dl>
      )}
      <div className="mt-4 grid gap-2">
        {website && (
          <Button asChild variant="outline" className="min-h-11 w-full">
            <a href={website} target="_blank" rel="noopener noreferrer">
              <Globe />
              {t("Schul-Website")}
            </a>
          </Button>
        )}
      </div>
    </article>
  );
}
