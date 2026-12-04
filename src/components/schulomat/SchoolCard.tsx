import {
  Building2,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Globe,
  Heart,
  TrainFront,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  fastestRoute,
  mapsLink,
  matchReasons,
  profileCriteria,
  modeLabels,
  type Mode,
  type Priorities,
  type School,
} from "@/lib/schulomat/model";
import type { Translator } from "@/lib/schulomat/i18n";

export const PAYPAL_URL = "https://www.paypal.com/paypalme/Root24r7/2";

export function SchoolCard({
  school: s,
  distance,
  selectedRadius,
  extra,
  rank,
  priorities,
  modes,
  address,
  live,
  onRemove,
  favorite,
  favoriteDisabled,
  onToggleFavorite,
  t,
  locale,
}: {
  live: boolean;
  distance?: number | undefined;
  selectedRadius?: number | undefined;
  school: School;
  extra: boolean;
  rank?: number | undefined;
  priorities: Priorities;
  modes: Mode[];
  address: string;
  onRemove: () => void;
  favorite: boolean;
  favoriteDisabled: boolean;
  onToggleFavorite: () => void;
  t: Translator;
  locale: string;
}) {
  const route = fastestRoute(s, modes);
  const reasons = matchReasons(s, priorities, t, t("teilweise"));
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
      {rank !== undefined && <div className="rank-badge mt-3">{t("Rang {rank}", { rank })}</div>}
      {distance !== undefined && <p className="mt-2 text-xs text-muted-foreground">{t("{distance} km Luftlinie", { distance: distance.toLocaleString(locale, { maximumFractionDigits: 1 }) })}</p>}
      {distance !== undefined && selectedRadius !== undefined && distance > selectedRadius && <p className="mt-2 text-sm font-semibold text-warning">{t("Außerhalb eures gewählten Umkreises")}</p>}
      <ul className="school-facts">
        {route && (
          <li>
            <Clock3 />
            <span>
              <strong>
                {route.minutes} {t("Min.")}
              </strong>{" "}
              · {t(modeLabels[route.mode])}{" "}
              <small className="text-muted-foreground">
                {!live
                  ? t("(Beispielzeit)")
                  : route.mode === "transit" || route.mode === "direct"
                    ? t("(Richtwert morgens 08:00 Uhr)")
                    : t("(ab Haustür)")}
              </small>
            </span>
          </li>
        )}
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
      {profileCriteria.some(([id]) => s.features[id] === 1 || s.features[id] === 2) && (
        <ul className="mt-3 grid gap-1 text-xs">
          {profileCriteria.filter(([id]) => s.features[id] === 1 || s.features[id] === 2).map(([id, label]) => (
            <li key={id}>{t(label)} · {t(s.features[id] === 2 ? "Ausgeprägter Schwerpunkt" : "Dokumentiertes Angebot")}</li>
          ))}
        </ul>
      )}
      {profileCriteria.some(([id]) => (priorities[id]?.value ?? 0) > 0 && s.features[id] === undefined) && (
        <ul className="mt-3 grid gap-1 text-xs text-muted-foreground">
          {profileCriteria.filter(([id]) => (priorities[id]?.value ?? 0) > 0 && s.features[id] === undefined).map(([id, label]) => (
            <li key={id}>{t(label)} · {t("Keine Angabe")}</li>
          ))}
        </ul>
      )}
      {reasons.length > 0 && (
        <div className="school-highlight">
          <strong className="mb-1 block">{t("Warum diese Schule passt")}</strong>
          <ul className="grid gap-1">
            {reasons.map((r) => (
              <li key={r} className="flex items-start gap-1.5">
                <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
                {r}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-4 grid gap-2">
        {s.website_url?.trim() && (
          <Button asChild variant="outline" className="min-h-11 w-full">
            <a href={s.website_url} target="_blank" rel="noopener noreferrer">
              <Globe />
              {t("Zur Website der Schule")}
            </a>
          </Button>
        )}
        {address.trim() ? (
          <Button asChild variant="outline" className="h-auto min-h-11 w-full whitespace-normal">
            <a href={mapsLink(address, s)} target="_blank" rel="noopener noreferrer">
              <TrainFront />
              {t("Schulweg prüfen (ÖPNV & Rad)")}
              <ExternalLink />
            </a>
          </Button>
        ) : (
          <p className="text-xs text-muted-foreground">
            {t("Für die Verbindung: Adresse in Schritt 1 eingeben.")}
          </p>
        )}
      </div>
    </article>
  );
}
