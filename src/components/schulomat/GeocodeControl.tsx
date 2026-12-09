import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { MapPin, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { adminGeocode } from "@/lib/schulomat/admin.functions";
import { coordinateStats, GEOCODE_RETRY_MS, NOMINATIM_PAUSE_MS, needsStreetCoordinates, shouldGeocode } from "@/lib/schulomat/geocoding";
import type { School } from "@/lib/schulomat/model";

export function GeocodeControl({ pin, schools, onSchool, onRunning, autoRunIds, disabled = false, label = "Straßen-Koordinaten prüfen & aktualisieren" }: {
  /** Schools to look up without a click, e.g. those a CSV import just added. */
  autoRunIds?: string[];
  label?: string; pin: string; schools: School[]; onSchool: (school: School) => void; onRunning: (running: boolean) => void; disabled?: boolean;
}) {
  const geocode = useServerFn(adminGeocode);
  const cancelled = useRef(false);
  const active = useRef(false);
  const mounted = useRef(true);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ total: 0, checked: 0, updated: 0, failed: 0 });
  const [current, setCurrent] = useState("");
  const [status, setStatus] = useState("");
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; cancelled.current = true; };
  }, []);
  const stats = coordinateStats(schools);
  const waiting = schools.filter((s) => needsStreetCoordinates(s) && !shouldGeocode(s));
  const nextRetry = waiting.reduce((min, s) => Math.min(min, Date.parse(s.geocode_checked_at ?? "") + GEOCODE_RETRY_MS), Infinity);
  const blockedReason = running || stats.ready > 0 ? "" : !pin
    ? "Gesperrt: Bitte zuerst mit der Admin-PIN anmelden."
    : disabled ? "Gesperrt: Eine andere Prüfung oder ein Upload läuft gerade."
    : waiting.length ? `Gesperrt: Alle ${waiting.length} offenen Schulen dieser Auswahl wurden in den letzten 24 Stunden ohne bestätigten Treffer geprüft. Erneute Prüfung ab ${new Date(nextRetry).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" })} Uhr – oder Adresse bzw. Koordinaten einzeln korrigieren.`
    : stats.withoutAddress ? "Gesperrt: Die offenen Schulen dieser Auswahl haben keine vollständige Adresse."
    : "Gesperrt: Keine offene Schule in dieser Auswahl.";

  async function run(only?: string[]) {
    if (active.current) return;
    active.current = true;
    cancelled.current = false;
    setRunning(true);
    onRunning(true);
    setStatus("");
    const pending = schools.filter((s) => shouldGeocode(s) && (!only || only.includes(s.id)));
    const count = { total: pending.length, checked: 0, updated: 0, failed: 0 };
    setProgress({ ...count });
    try {
      for (const school of pending) {
        if (cancelled.current) break;
        setCurrent(school.name);
        let result;
        let busyRetries = 0;
        do {
          if (cancelled.current) break;
          result = await geocode({ data: { pin, id: school.id } });
          if (result.status !== "busy" || cancelled.current) break;
          busyRetries++;
          if (busyRetries >= 30) throw new Error("Die Standortprüfung ist ausgelastet. Bitte später erneut starten.");
          await new Promise((resolve) => setTimeout(resolve, NOMINATIM_PAUSE_MS));
        } while (!cancelled.current);
        if (!result || result.status === "busy") break;
        if (result.school && mounted.current) onSchool(result.school);
        count.checked++;
        if (result.status === "updated") count.updated++;
        if (["not_found", "unavailable", "skipped"].includes(result.status)) count.failed++;
        if (mounted.current) setProgress({ ...count });
        if (result.status === "unavailable") throw new Error("OpenStreetMap ist gerade nicht erreichbar; bereits gespeicherte Treffer bleiben erhalten.");
        if (!cancelled.current && count.checked < count.total) await new Promise((resolve) => setTimeout(resolve, NOMINATIM_PAUSE_MS));
      }
      if (mounted.current) setStatus(cancelled.current ? "Abgebrochen. Bereits gespeicherte Koordinaten bleiben erhalten." : "Prüfung abgeschlossen.");
    } catch (error) {
      if (mounted.current) setStatus(error instanceof Error ? error.message : "Prüfung fehlgeschlagen.");
    } finally {
      active.current = false;
      if (mounted.current) { setRunning(false); setCurrent(""); onRunning(false); }
    }
  }

  // The import hands over fresh ids together with the refreshed school list.
  useEffect(() => {
    if (autoRunIds?.length) void run(autoRunIds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRunIds]);

  return (
    <div className="min-w-0 flex-1 basis-full">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" className="h-auto min-h-11 whitespace-normal text-left" disabled={disabled || running || stats.ready === 0} onClick={() => void run()}>
          <MapPin className="shrink-0" /> {label}
        </Button>
        {running && <Button variant="outline" onClick={() => { cancelled.current = true; setStatus("Abbruch nach der laufenden Anfrage …"); }}><Square /> Abbrechen</Button>}
      </div>
      {blockedReason && <p className="mt-2 text-xs text-warning" role="status">{blockedReason}</p>}
      <p className="mt-2 text-xs text-muted-foreground" role="status">
        {stats.approximate} ungeprüfte Mittelpunkt-/Näherungskoordinaten · {stats.missing} ohne Koordinaten · {stats.exact} straßengenau geprüft · {stats.manual} manuell bestätigt · {stats.withoutAddress} ohne Adresse · {stats.ready} jetzt prüfbar
      </p>
      {progress.total > 0 && (
        <div className="mt-3 max-w-xl space-y-2">
          <Progress aria-label="Fortschritt der Koordinatenprüfung" value={100 * progress.checked / progress.total} />
          <p className="text-xs" aria-live="polite">{progress.checked} von {progress.total} geprüft · {progress.updated} aktualisiert · {progress.failed} ohne bestätigten Treffer</p>
          {current && <p className="break-words text-xs text-muted-foreground">{current}</p>}
        </div>
      )}
      {status && <p className="mt-2 text-xs" role="status">{status}</p>}
      <a className="mt-2 inline-block text-xs text-muted-foreground underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">Koordinaten © OpenStreetMap-Mitwirkende</a>
    </div>
  );
}