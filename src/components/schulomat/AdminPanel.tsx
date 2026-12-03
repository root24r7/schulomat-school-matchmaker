import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Compass,
  Download,
  LockKeyhole,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { adminImportSchools, adminListSchools } from "@/lib/schulomat/admin.functions";
import {
  csvColumns,
  csvToSchools,
  reviewReasons,
  schoolsToCsv,
  type School,
} from "@/lib/schulomat/model";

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
    onSuccess: setSchools,
  });
  const upload = useMutation({
    mutationFn: (rows: School[]) => importFn({ data: { pin, schools: rows } }),
  });

  async function handleFile(file: File) {
    if (!schools) return;
    const result = csvToSchools(await file.text(), schools);
    const lines = [...result.errors];
    if (result.duplicates.length)
      lines.push(`Übersprungen (schon vorhanden): ${result.duplicates.join(", ")}`);
    if (!result.schools.length) {
      setMessage({ ok: false, lines: lines.length ? lines : ["Keine neuen Schulen gefunden."] });
      return;
    }
    try {
      const { added } = await upload.mutateAsync(result.schools);
      setSchools(await list({ data: { pin } }));
      await queryClient.invalidateQueries({ queryKey: ["schools"] });
      setMessage({ ok: true, lines: [`${added} Schulen hinzugefügt.`, ...lines] });
    } catch (e) {
      setMessage({ ok: false, lines: [e instanceof Error ? e.message : "Upload fehlgeschlagen."] });
    }
  }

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
      <div className="mb-6 flex flex-wrap gap-2">
        <Button
          variant="outline"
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
        <Button asChild disabled={upload.isPending}>
          <label className="cursor-pointer">
            <Upload /> {upload.isPending ? "Lade hoch …" : "CSV-Datei hochladen"}
            <input
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void handleFile(f);
              }}
            />
          </label>
        </Button>
      </div>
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
      <div className="overflow-x-auto">
        <table className="compare-table">
          <thead>
            <tr>
              <th>Schule</th>
              <th>Stufe</th>
              <th>Tag der offenen Tür</th>
              <th>Elterninfoabend</th>
              <th>Zuletzt geprüft</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {schools.map((s) => {
              const reasons = reviewReasons(s);
              return (
                <tr key={s.id} className={reasons.length ? "review-due" : undefined}>
                  <th>
                    {s.name}
                    <small className="block font-normal text-muted-foreground">{s.city}</small>
                  </th>
                  <td>{s.schulstufe}</td>
                  <td>{s.tag_der_offenen_tuer ?? "–"}</td>
                  <td>{s.elterninfoabend ?? "–"}</td>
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
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </main>
  );
}
