import {
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Globe,
  TrainFront,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  eventLabel,
  fastestRoute,
  mapsLink,
  matchReasons,
  matchScore,
  modeLabels,
  type Mode,
  type Priorities,
  type School,
} from "@/lib/schulomat/model";

export const PAYPAL_URL = "https://www.paypal.com/paypalme/Root24r7/2";

export function SchoolCard({
  school: s,
  extra,
  priorities,
  modes,
  address,
  live,
  onRemove,
}: {
  live: boolean;
  school: School;
  extra: boolean;
  priorities: Priorities;
  modes: Mode[];
  address: string;
  onRemove: () => void;
}) {
  const score = matchScore(s, priorities);
  const route = fastestRoute(s, modes);
  const reasons = matchReasons(s, priorities);
  const openDay = eventLabel(s.tag_der_offenen_tuer);
  const infoEvening = eventLabel(s.elterninfoabend);
  return (
    <article className="school-card">
      <div className="mb-2 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
        <div className="min-w-0 text-xs text-muted-foreground">
          {s.city} · {s.type}
        </div>
        {extra && (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            aria-label={`${s.name} aus dem Vergleich entfernen`}
            onClick={onRemove}
          >
            Eigene Wahl <X />
          </Button>
        )}
      </div>
      <h2>{s.name}</h2>
      <div className="score mt-3">
        {score.percent === null ? "–" : `${score.percent} %`}
        <small>Übereinstimmung</small>
      </div>
      <ul className="school-facts">
        {route && (
          <li>
            <Clock3 />
            <span>
              <strong>{route.minutes} Min.</strong> · {modeLabels[route.mode]}{" "}
              <small className="text-muted-foreground">
                {!live
                  ? "(Beispielzeit)"
                  : route.mode === "transit" || route.mode === "direct"
                    ? "(Richtwert morgens 08:00 Uhr)"
                    : "(ab Haustür)"}
              </small>
            </span>
          </li>
        )}
        {s.students !== null && s.students > 0 && (
          <li>
            <Users />
            <span>ca. {s.students.toLocaleString("de-DE")} Schüler:innen</span>
          </li>
        )}
        {s.building.trim() && (
          <li>
            <Building2 />
            <span>{s.building}</span>
          </li>
        )}
      </ul>
      {reasons.length > 0 && (
        <div className="school-highlight">
          <strong className="mb-1 block">Warum diese Schule passt</strong>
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
      {(openDay || infoEvening) && (
        <div className="mt-4 grid gap-1 text-xs">
          {openDay && (
            <span className="flex items-center gap-2">
              <CalendarDays size={14} className="shrink-0 text-muted-foreground" />
              Tag der offenen Tür: <strong>{openDay}</strong>
            </span>
          )}
          {infoEvening && (
            <span className="flex items-center gap-2">
              <CalendarDays size={14} className="shrink-0 text-muted-foreground" />
              Elterninfoabend: <strong>{infoEvening}</strong>
            </span>
          )}
        </div>
      )}
      <div className="mt-4 grid gap-2">
        {s.website_url?.trim() && (
          <Button asChild variant="outline" className="min-h-11 w-full">
            <a href={s.website_url} target="_blank" rel="noopener noreferrer">
              <Globe />
              Zur Website der Schule
            </a>
          </Button>
        )}
        {address.trim() ? (
          <Button asChild variant="outline" className="h-auto min-h-11 w-full whitespace-normal">
            <a href={mapsLink(address, s)} target="_blank" rel="noopener noreferrer">
              <TrainFront />
              Bus-/Bahnverbindung ab Haustür öffnen
              <ExternalLink />
            </a>
          </Button>
        ) : (
          <p className="text-xs text-muted-foreground">
            Für die Verbindung: Adresse in Schritt 1 eingeben.
          </p>
        )}
      </div>
    </article>
  );
}
