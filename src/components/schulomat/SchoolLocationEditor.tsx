import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { MapPin, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { adminRetrySchoolGeocode, adminSaveSchoolLocation, adminSaveSchoolCoordinates } from "@/lib/schulomat/admin.functions";
import { addressFields, coordinateEditSchema, manualCoordinateSchema } from "@/lib/schulomat/coordinate-edit";
import { states, type School } from "@/lib/schulomat/model";

export function SchoolLocationEditor({ school, pin, disabled, onSchool, onRunning }: {
  school: School; pin: string; disabled: boolean; onSchool: (school: School) => void; onRunning: (running: boolean) => void;
}) {
  const [fields, setFields] = useState(() => addressFields(school));
  const [lat, setLat] = useState(school.lat?.toString() ?? "");
  const [lng, setLng] = useState(school.lng?.toString() ?? "");
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const save = useServerFn(adminSaveSchoolLocation);
  const retry = useServerFn(adminRetrySchoolGeocode);
  const saveCoordinates = useServerFn(adminSaveSchoolCoordinates);

  async function saveManual() {
    if (disabled || running) return;
    setMessage(""); setFailed(false);
    const parsed = manualCoordinateSchema.safeParse({ id: school.id, coordinates: { lat: lat.trim() ? Number(lat.replace(",", ".")) : NaN, lng: lng.trim() ? Number(lng.replace(",", ".")) : NaN } });
    if (!parsed.success) { setFailed(true); setMessage("Bitte gültige Koordinaten in Deutschland eingeben (Latitude 47–56, Longitude 5–16)."); return; }
    setRunning(true); onRunning(true);
    try { onSchool(await saveCoordinates({ data: { pin, ...parsed.data } })); setMessage("Koordinaten manuell bestätigt und gespeichert."); }
    catch (error) { setFailed(true); setMessage(error instanceof Error ? error.message : "Speichern fehlgeschlagen."); }
    finally { setRunning(false); onRunning(false); }
  }

  async function submit(action: "address" | "retry") {
    if (disabled || running) return;
    setMessage(""); setFailed(false);
    const parsed = coordinateEditSchema.safeParse({ id: school.id, ...fields });
    if (!parsed.success) {
      setFailed(true); setMessage("Bitte Straße, Hausnummer, fünfstellige PLZ, Ort und Bundesland vollständig angeben."); return;
    }
    setRunning(true); onRunning(true);
    try {
      if (action === "retry") {
        const result = await retry({ data: { pin, ...parsed.data } });
        if (result.school) onSchool(result.school);
        else onSchool({ ...school, adresse: `${fields.street.trim()} ${fields.houseNumber.trim()}, ${fields.postcode} ${fields.city.trim()}`, city: fields.city.trim(), state: fields.state, geocode_status: "unverified", geocoded_address: "", geocode_checked_at: null });
        const messages = {
          updated: "Straßenkoordinaten bestätigt und gespeichert.", cached: "Die Koordinaten sind bereits bestätigt.",
          not_found: "Adresse gespeichert, aber kein bestätigter Straßentreffer. Bitte Adresse prüfen oder Koordinaten manuell eingeben.",
          busy: "Adresse gespeichert. Die Prüfung ist ausgelastet; bitte gleich erneut versuchen.",
          unavailable: "Adresse gespeichert. OpenStreetMap ist gerade nicht erreichbar; bitte später erneut prüfen.",
          skipped: "Die Schule wurde inzwischen geändert. Bitte die Liste aktualisieren.",
        };
        setMessage(messages[result.status]); setFailed(!["updated", "cached"].includes(result.status));
      } else {
        onSchool(await save({ data: { pin, ...parsed.data } }));
        setMessage("Adresse gespeichert. Die Koordinaten sind noch unbestätigt.");
      }
    } catch (error) { setFailed(true); setMessage(error instanceof Error ? error.message : "Speichern fehlgeschlagen."); }
    finally { setRunning(false); onRunning(false); }
  }

  return (
    <article className="min-w-0 rounded-md border border-border p-4">
      <h3 className="break-words font-bold">{school.name}</h3>
      <p className="mb-4 text-xs text-muted-foreground">{school.id} · {school.state} · {school.lat === null || school.lng === null ? "Ohne Koordinaten" : school.geocode_status === "not_found" ? "Kein bestätigter Straßentreffer" : "Ungeprüfte Näherungskoordinaten"}</p>
      <fieldset disabled={disabled || running} className="min-w-0">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {([ ["street", "Straße"], ["houseNumber", "Hausnummer"], ["postcode", "PLZ"], ["city", "Ort"] ] as const).map(([key, label]) => (
            <label key={key} className="min-w-0 text-sm">{label}<input className="field mt-1 w-full" value={fields[key]} inputMode={key === "postcode" ? "numeric" : "text"} onChange={(e) => setFields({ ...fields, [key]: e.target.value })} /></label>
          ))}
          <label className="min-w-0 text-sm">Bundesland<select className="field mt-1 w-full" value={fields.state} onChange={(e) => setFields({ ...fields, state: e.target.value })}>{states.map((state) => <option key={state}>{state}</option>)}</select></label>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => void submit("address")}><Save /> Adresse speichern</Button>
          <Button className="h-auto min-h-10 whitespace-normal" onClick={() => void submit("retry")}><MapPin /> {running ? "Speichere / prüfe …" : "Adresse speichern & nur diese Schule prüfen"}</Button>
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-border pt-4">
          <label className="min-w-0 flex-1 text-sm sm:max-w-64">Breitengrad (Latitude)<input className="field mt-1 w-full" inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} /></label>
          <label className="min-w-0 flex-1 text-sm sm:max-w-64">Längengrad (Longitude)<input className="field mt-1 w-full" inputMode="decimal" value={lng} onChange={(e) => setLng(e.target.value)} /></label>
          <Button variant="outline" className="h-auto min-h-10 whitespace-normal" onClick={() => void saveManual()}><Save /> Koordinaten manuell bestätigen & speichern</Button>
        </div>
      </fieldset>
      {message && <p className={`mt-3 text-sm ${failed ? "text-destructive" : "text-primary"}`} role={failed ? "alert" : "status"}>{message}</p>}
    </article>
  );
}