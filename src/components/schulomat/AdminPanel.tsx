import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Compass,
  Download,
  Trash2,
  LockKeyhole,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  adminClearSchools,
  adminDeleteSchool,
  adminImportSchools,
  adminListFeedback,
  adminListPartnerRequests,
  adminListSchools,
} from "@/lib/schulomat/admin.functions";
import { DeadlineAdmin } from "./DeadlineAdmin";
import { GeocodeControl } from "./GeocodeControl";
import { SchoolLocationEditor } from "./SchoolLocationEditor";
import { SchoolWebsiteEditor } from "./SchoolWebsiteEditor";
import { CsvImportPreview } from "./CsvImportPreview";
import { hasUnconfirmedCoordinates } from "@/lib/schulomat/geocoding";
import {
  catalogStats,
  chunkRows,
  ADMIN_PAGE_SIZE,
  filterAdminSchools,
  csvColumns,
  csvToSchools,
  reviewReasons,
  schoolsToCsv,
  criterionState,
  type School,
} from "@/lib/schulomat/model";
import { CriterionRating } from "./CriterionRating";
import { CriterionCoverage } from "./CriterionCoverage";

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob(["\uFEFF" + text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function AdminPanel() {
  const [pin, setPin] = useState("");
  const [schools, setSchools] = useState<School[] | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; lines: string[] } | null>(null);
  const queryClient = useQueryClient();
  const list = useServerFn(adminListSchools);
  const importFn = useServerFn(adminImportSchools);
  const login = useMutation({
    mutationFn: () => list({ data: { pin } }),
    onSuccess: afterLogin,
  });
  const clearFn = useServerFn(adminClearSchools);
  const deleteFn = useServerFn(adminDeleteSchool);
  const removeOne = useMutation({
    mutationFn: (school: School) => deleteFn({ data: { pin, id: school.id } }),
    onSuccess: async (_r, school) => {
      setSchools((rows) => (rows ?? []).filter((s) => s.id !== school.id));
      await queryClient.invalidateQueries({ queryKey: ["schools"] });
      setMessage({ ok: true, lines: [`„${school.name}“ wurde gelöscht.`] });
    },
    onError: (e) => setMessage({ ok: false, lines: [e instanceof Error ? e.message : "Löschen fehlgeschlagen."] }),
  });
  const confirmDelete = (school: School) => {
    if (window.confirm(`Schule „${school.name}“ (${school.city}) wirklich endgültig löschen? Das lässt sich nicht rückgängig machen.`)) removeOne.mutate(school);
  };
  const [geocoding, setGeocoding] = useState(false);
  const feedbackFn = useServerFn(adminListFeedback);
  const partnerFn = useServerFn(adminListPartnerRequests);
  const [partnerRequests, setPartnerRequests] = useState<{ id: string; created_at: string; email: string; message: string }[]>([]);
  const [feedback, setFeedback] = useState<
    { id: string; created_at: string; message: string; school_name: string | null }[]
  >([]);
  const [monthly, setMonthly] = useState<string | null>(null);
  const [tableQuery, setTableQuery] = useState("");
  const [page, setPage] = useState(0);
  const [unconfirmedOnly, setUnconfirmedOnly] = useState(false);
  const [stateFilter, setStateFilter] = useState("");
  const [cityFilter, setCityFilter] = useState("");
  const clear = useMutation({
    mutationFn: (state?: string) => clearFn({ data: state ? { pin, state } : { pin } }),
    onSuccess: async ({ removed }, state) => {
      setSchools((rows) => (state ? (rows ?? []).filter((s) => s.state !== state) : []));
      await queryClient.invalidateQueries({ queryKey: ["schools"] });
      setMessage({
        ok: true,
        lines: [state ? `${removed} Schulen aus ${state} gelöscht.` : `${removed} Schulen gelöscht. Der Datenpool ist leer.`],
      });
    },
  });
  function afterLogin(rows: School[]) {
    setSchools(rows);
    void feedbackFn({ data: { pin } })
      .then(setFeedback)
      .catch(() => setFeedback([]));
    void partnerFn({ data: { pin } })
      .then(setPartnerRequests)
      .catch(() => setPartnerRequests([]));
    // Monthly check: runs on the first admin visit of each month.
    const month = new Date().toISOString().slice(0, 7);
    if (localStorage.getItem("schulomat-monthly-check") !== month) {
      const due = rows.filter((s) => reviewReasons(s).length > 0).length;
      const incomplete = rows.filter((s) => !s.website_url || s.lat === null).length;
      setMonthly(
        `Monats-Check ${new Date().toLocaleDateString("de-DE", { month: "long", year: "numeric" })}: ${due} Schulen mit fälliger Prüfung, ${incomplete} mit fehlenden Angaben (Website oder Standort).`,
      );
      localStorage.setItem("schulomat-monthly-check", month);
    }
  }
  const upload = useMutation({
    mutationFn: async ({ rows, overwrite }: { rows: School[]; overwrite: boolean }) => {
      const chunks = chunkRows(rows);
      let added = 0;
      let updated = 0;
      const blocked: string[] = [];
      for (const [i, chunk] of chunks.entries()) {
        setProgress({ done: i, total: chunks.length });
        const res = await importFn({ data: { pin, schools: chunk, overwrite } });
        added += res.added;
        updated += res.updated;
        blocked.push(...res.blocked.map((school) => school.name));
      }
      setProgress(null);
      return { added, updated, blocked };
    },
    onError: () => setProgress(null),
  });
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [pendingCsv, setPendingCsv] = useState<string | null>(null);
  /** Newly imported schools whose location is looked up right away, so they get their map point. */
  const [newSchoolIds, setNewSchoolIds] = useState<string[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    if (!schools) return;
    setPendingCsv(await file.text());
  }
  async function confirmCsvImport(result: ReturnType<typeof csvToSchools>, overwrite: boolean) {
    if (!schools || result.errors.length || !result.schools.length) return;
    const lines: string[] = [];
    if (result.duplicates.length)
      lines.push(`Übersprungen (schon vorhanden): ${result.duplicates.join(", ")}`);
    try {
      const known = new Set(schools.map((school) => school.id));
      const { added, updated, blocked } = await upload.mutateAsync({ rows: result.schools, overwrite });
      const refreshed = await list({ data: { pin } });
      setSchools(refreshed);
      setNewSchoolIds(result.schools.filter((school) => !known.has(school.id)).map((school) => school.id));
      setPendingCsv(null);
      await queryClient.invalidateQueries({ queryKey: ["schools"] });
      await queryClient.invalidateQueries({ queryKey: ["public-school-places"] });
      await queryClient.invalidateQueries({ queryKey: ["public-school-place"] });
      const stats = catalogStats(refreshed);
      setMessage({
        ok: blocked.length === 0,
        lines: [
          ...(blocked.length ? [`Fehler: ${blocked.length} Schulen weichen von den gespeicherten Daten ab und wurden ohne Freigabe nicht überschrieben: ${blocked.join(", ")}`] : []),
          `${added} Schulen hinzugefügt, ${updated} aktualisiert.`,
          ...(added ? ["Für neue Schulen mit Adresse wird der Standort jetzt automatisch gesucht, damit sie einen Kartenpunkt erhalten."] : []),
          `Schulen insgesamt: ${stats.total}`,
          ...Object.entries(stats.perState).filter(([, count]) => count > 0).map(([state, count]) => `${state}: ${count} Schulen`),
          ...lines,
          ...(result.warnings.length ? [`${result.warnings.length} Hinweise wurden in der Vorschau angezeigt.`] : []),
        ],
      });
    } catch (e) {
      setMessage({ ok: false, lines: [e instanceof Error ? e.message : "Upload fehlgeschlagen."] });
    }
  }

  const unconfirmed = (schools ?? []).filter(hasUnconfirmedCoordinates);
  const unconfirmedStates = [...new Set(unconfirmed.map((s) => s.state))].sort((a, b) => a.localeCompare(b, "de"));
  const regionRows = unconfirmedOnly
    ? unconfirmed.filter((s) => (!stateFilter || s.state === stateFilter) &&
        (!cityFilter.trim() || s.city.toLocaleLowerCase("de").includes(cityFilter.trim().toLocaleLowerCase("de"))))
    : schools ?? [];
  const filteredRows = filterAdminSchools(regionRows, tableQuery);
  const pageCount = Math.max(1, Math.ceil(filteredRows.length / ADMIN_PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = filteredRows.slice(safePage * ADMIN_PAGE_SIZE, (safePage + 1) * ADMIN_PAGE_SIZE);

  if (!schools)
    return (
      <main className="page-width max-w-md py-16">
        <Link to="/" className="mb-8 flex items-center gap-2 text-sm text-muted-foreground">
          <ArrowLeft size={16} /> Zurück zum Schul-O-Mat
        </Link>
        <h1 className="mb-2 flex items-center gap-2 text-2xl font-bold">
          <LockKeyhole className="text-primary" /> Schuldaten verwalten
        </h1>
        <form
          className="mt-6 grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            login.mutate();
          }}
        >
          <label htmlFor="pin" className="field-label">
            PIN
          </label>
          <input
            id="pin"
            className="field"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
          />
          {login.isError && (
            <p role="alert" className="text-sm text-destructive">
              Falsche PIN.
            </p>
          )}
          <Button type="submit" size="lg" disabled={login.isPending || !pin}>
            {login.isPending ? "Prüfe …" : "Öffnen"}
          </Button>
        </form>
      </main>
    );

  const due = schools.filter((s) => reviewReasons(s).length > 0).length;
  return (
    <main className="page-width py-10">
      <div className="mb-6 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h1 className="flex min-w-0 items-center gap-2 text-2xl font-bold">
          <Compass className="shrink-0 text-primary" /> Schuldaten verwalten
        </h1>
        <Link to="/" className="text-sm text-muted-foreground hover:underline">
          Zur App
        </Link>
      </div>
      <p className="mb-4 text-sm text-muted-foreground">
        {schools.length} Schulen · <strong className="text-warning">{due} Prüfung fällig</strong>
      </p>
      <p className="mb-4 text-sm" role="status">{unconfirmed.length} Schulen mit unbestätigten / fehlenden Koordinaten · {unconfirmed.filter((s) => s.lat === null || s.lng === null).length} ohne Koordinaten</p>
      <div className="mb-6 flex flex-wrap gap-2">
        <Button
          variant="outline"
          className="h-auto min-h-11 max-w-full whitespace-normal text-left"
          onClick={() => download("schul-o-mat-vorlage.csv", csvColumns.join(";"))}
        >
          <Download /> Leere CSV-Vorlage für neue Bundesländer herunterladen
        </Button>
        <Button
          variant="outline"
          onClick={() => download("schul-o-mat-datenpool.csv", schoolsToCsv(schools))}
        >
          <Download /> Datenpool als CSV sichern
        </Button>
        <Button disabled={upload.isPending || geocoding} onClick={() => fileInput.current?.click()}>
            <Upload /> {upload.isPending ? (progress ? `Speichere Paket ${progress.done + 1} von ${progress.total} …` : "Lade hoch …") : "CSV-Datei hochladen"}
        </Button>
            <input
              ref={fileInput}
              tabIndex={-1}
              aria-label="CSV-Datei auswählen"
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              disabled={upload.isPending || geocoding}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void handleFile(f);
              }}
            />
        <GeocodeControl
          disabled={upload.isPending || geocoding}
          pin={pin}
          schools={schools}
          autoRunIds={newSchoolIds}
          onSchool={(school) => {
            setSchools((rows) => rows?.map((row) => row.id === school.id ? school : row) ?? null);
            void queryClient.invalidateQueries({ queryKey: ["schools"] });
          }}
          onRunning={setGeocoding}
        />
      </div>
      {monthly && (
        <div role="status" className="mb-4 rounded-md bg-warning-soft p-3 text-sm text-warning">
          {monthly}
        </div>
      )}
      {pendingCsv !== null && <CsvImportPreview text={pendingCsv} existing={schools} busy={upload.isPending} onClose={() => setPendingCsv(null)} onImport={confirmCsvImport} />}
      <CriterionCoverage schools={schools} t={(text, values) => text.replaceAll("{count}", String(values?.["count"] ?? ""))} />
      <details className="mb-5 text-sm"><summary className="cursor-pointer font-semibold">CSV-Werte und Schwerpunkte</summary><p className="mt-2">1 und 2 zählen gleich als erfüllt; 0 / nein = nicht erfüllt. Alte Angaben wie ja, stark oder teilweise bleiben importierbar, ohne unterschiedliche Trefferstufen. 1.0 und 2.0 werden als 1 und 2 gelesen. Leere Felder erfinden keinen Wert und ändern vorhandene Werte nicht; „Keine Angabe“ entfernt eine vorhandene Kriterienbewertung.</p><p className="mt-2">MINT: mint_freundlich und schwerpunkt_mint verwenden denselben Wert. Vorhandene Schulen werden per schul_id oder eindeutigem Name + Ort aktualisiert; bei Name + Ort nur MINT und das angegebene Prüfdatum.</p><p className="mt-2">MINT, Musik, Theater, Kunst und Sport haben getrennte Spalten. Aus alten Sammelwerten entstehen keine Einzelbewertungen. Gefüllte Einzelspalten haben Vorrang vor abweichenden JSON-Werten; die Vorschau zeigt den Konflikt.</p></details>
      {message && (
        <div
          role="status"
          className={`mb-6 rounded-md p-3 text-sm ${message.ok ? "bg-secondary text-secondary-foreground" : "bg-warning-soft text-warning"}`}
        >
          {message.lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
        </div>
      )}
      <DeadlineAdmin pin={pin} />
      {partnerRequests.length > 0 && (
        <section className="mb-8 rounded-lg border border-border p-4">
          <h2 className="mb-2 text-lg font-bold">Werbeplatz-Anfragen</h2>
          <ul className="grid gap-2 text-sm">
            {partnerRequests.map((r) => (
              <li key={r.id} className="border-b border-border pb-2">
                <small className="text-muted-foreground">
                  {new Date(r.created_at).toLocaleDateString("de-DE")} · <a className="underline" href={`mailto:${r.email}`}>{r.email}</a>
                </small>
                <p className="whitespace-pre-wrap break-words">{r.message}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {feedback.length > 0 && (
        <section className="mb-8 rounded-lg border border-border p-4">
          <h2 className="mb-2 text-lg font-bold">Gemeldete Vorschläge (unbestätigt)</h2>
          <ul className="grid gap-2 text-sm">
            {feedback.map((f) => (
              <li key={f.id} className="border-b border-border pb-2">
                <small className="text-muted-foreground">
                  {new Date(f.created_at).toLocaleDateString("de-DE")}
                  {f.school_name ? ` · ${f.school_name}` : ""}
                </small>
                <p>{f.message}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={unconfirmedOnly} onChange={(e) => { setUnconfirmedOnly(e.target.checked); setPage(0); }} />
          Unbestätigte / fehlende Koordinaten
        </label>
        <input
          className="field max-w-sm"
          aria-label="Schulen filtern"
          placeholder="Schule nach Name, Ort oder PLZ filtern…"
          value={tableQuery}
          onChange={(e) => {
            setTableQuery(e.target.value);
            setPage(0);
          }}
        />
        <span className="text-sm text-muted-foreground">
          {filteredRows.length.toLocaleString("de-DE")} Schulen · Seite {safePage + 1} von {pageCount}
        </span>
        <Button variant="outline" size="sm" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>
          Vorherige Seite
        </Button>
        <Button variant="outline" size="sm" disabled={safePage >= pageCount - 1} onClick={() => setPage(safePage + 1)}>
          Nächste Seite
        </Button>
      </div>
      {unconfirmedOnly && (
        <div className="mb-4 grid gap-3 rounded-lg border border-border p-4">
          <div className="flex flex-wrap items-center gap-2">
            <select className="field max-w-xs" aria-label="Bundesland filtern" value={stateFilter} onChange={(e) => { setStateFilter(e.target.value); setPage(0); }}>
              <option value="">Alle Bundesländer</option>
              {unconfirmedStates.map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
            <input className="field max-w-xs" aria-label="Ort filtern" placeholder="Ort filtern…" value={cityFilter} onChange={(e) => { setCityFilter(e.target.value); setPage(0); }} />
            <span className="text-sm font-semibold" role="status">{filteredRows.length.toLocaleString("de-DE")} offene Schulen in dieser Auswahl</span>
          </div>
          <GeocodeControl
            label="Stapel-Prüfung für gefilterte Schulen starten"
            disabled={upload.isPending || geocoding}
            pin={pin}
            schools={filteredRows}
            onSchool={(school) => {
              setSchools((rows) => rows?.map((row) => row.id === school.id ? school : row) ?? null);
              void queryClient.invalidateQueries({ queryKey: ["schools"] });
            }}
            onRunning={setGeocoding}
          />
        </div>
      )}
      {unconfirmedOnly ? (
        <div className="grid gap-4">
          {pageRows.map((school) => <div key={school.id} className="grid gap-2"><SchoolLocationEditor key={school.id} school={school} pin={pin} disabled={upload.isPending || geocoding} onRunning={setGeocoding} onSchool={(updated) => {
            setSchools((rows) => rows?.map((row) => row.id === updated.id ? updated : row) ?? null);
            void queryClient.invalidateQueries({ queryKey: ["schools"] });
          }} /><Button variant="outline" size="sm" className="justify-self-end text-destructive" disabled={removeOne.isPending} onClick={() => confirmDelete(school)}><Trash2 size={14} /> Schule löschen</Button></div>)}
          {!pageRows.length && <p className="py-4 text-sm text-muted-foreground">Keine Schulen mit unbestätigten oder fehlenden Koordinaten für diese Suche.</p>}
        </div>
      ) : <div className="overflow-x-auto">
        <table className="compare-table">
          <thead>
            <tr>
              <th>Schule</th>
              <th>Stufe</th>
              <th>MINT</th>
              <th>Zuletzt geprüft</th>
              <th>Status</th>
              <th><span className="sr-only">Aktionen</span></th>
            </tr>
          </thead>
          <tbody>
            {pageRows.map((s) => {
              const reasons = reviewReasons(s);
              return (
                <tr key={s.id} className={reasons.length ? "review-due" : undefined}>
                  <th>
                    {s.name}
                    <small className="block font-normal text-muted-foreground">{s.city}</small>
                  </th>
                  <td>{s.schulstufe}</td>
                  <td className={`criterion-cell criterion-${criterionState(s.features["mint"])}`}><CriterionRating state={criterionState(s.features["mint"])} compact t={(text) => text} /></td>
                  <td>{s.zuletzt_geprueft ?? "–"}</td>
                  <td>
                    {reasons.length ? (
                      <span className="flex items-start gap-1">
                        <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                        Prüfung fällig: {reasons.join(", ")}
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-primary">
                        <CheckCircle2 size={14} />
                        Aktuell
                      </span>
                    )}
                  </td>
                  <td>
                    <SchoolWebsiteEditor school={s} pin={pin} disabled={upload.isPending || geocoding} onSchool={(updated) => {
                      setSchools((rows) => rows?.map((row) => row.id === updated.id ? updated : row) ?? null);
                      void queryClient.invalidateQueries({ queryKey: ["schools"] });
                    }} />
                    <Button variant="ghost" size="sm" className="text-destructive" aria-label={`${s.name} löschen`} disabled={removeOne.isPending} onClick={() => confirmDelete(s)}>
                      <Trash2 size={14} /> Löschen
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>}
      <section className="mt-12 rounded-lg border border-dashed border-destructive/40 bg-muted/40 p-4">
        <h2 className="mb-1 text-base font-bold">Datenpool zurücksetzen</h2>
        <p className="mb-3 text-sm text-muted-foreground">Vorher den Datenpool als CSV sichern. Löschen lässt sich nicht rückgängig machen.</p>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="destructive"
          className="h-auto min-h-11 max-w-full whitespace-normal text-left"
          disabled={clear.isPending || geocoding || !schools.length}
          onClick={() => {
            if (
              window.confirm(
                `Wirklich alle ${schools.length} Schulen löschen? Sichere vorher den Datenpool als CSV.`,
              )
            )
              clear.mutate(undefined);
          }}
        >
          <Trash2 /> Alle Schuldaten löschen (Datenpool leeren)
        </Button>
      </div>
      {Object.entries(catalogStats(schools).perState).some(([, n]) => n > 0) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {Object.entries(catalogStats(schools).perState)
            .filter(([, n]) => n > 0)
            .map(([state, n]) => (
              <span key={state} className="flex items-center gap-2 rounded-md border border-border px-3 py-1 text-sm">
                {state}: {n.toLocaleString("de-DE")}
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-auto min-h-9 text-destructive"
                  disabled={clear.isPending || upload.isPending || geocoding}
                  onClick={() => {
                    if (window.confirm(`Wirklich alle ${n} Schulen aus ${state} löschen? Andere Bundesländer bleiben erhalten.`))
                      clear.mutate(state);
                  }}
                >
                  <Trash2 /> Nur {state} löschen
                </Button>
              </span>
            ))}
        </div>
      )}
      </section>
    </main>
  );
}
