import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { criterionState, csvToSchools, type School } from "@/lib/schulomat/model";
import { importConflicts } from "@/lib/schulomat/geocoding";
import { Check, RefreshCw } from "lucide-react";
import { CriterionRating } from "./CriterionRating";

type ImportResult = ReturnType<typeof csvToSchools>;
export function CsvImportPreview({ text, existing, busy, onClose, onImport }: {
  text: string; existing: School[]; busy: boolean; onClose: () => void; onImport: (result: ImportResult, overwrite: boolean) => Promise<void>;
}) {
  const [source, setSource] = useState(text);
  const [dirty, setDirty] = useState(false);
  const editor = useRef<HTMLTextAreaElement>(null);
  const [overwrite, setOverwrite] = useState(false);
  const result = useMemo(() => csvToSchools(source, existing), [source, existing]);
  /** Schools whose stored values the file would change; they are only written after explicit approval. */
  const conflicts = useMemo(() => {
    const stored = new Map(existing.map((school) => [school.id, school]));
    return result.schools.flatMap((school) => {
      const found = stored.get(school.id);
      const lines = found ? importConflicts(found, school) : [];
      return lines.length ? [{ id: school.id, name: school.name, lines }] : [];
    });
  }, [result, existing]);
  return <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}><DialogContent className="no-print max-h-[90vh] w-[calc(100%-24px)] max-w-5xl overflow-y-auto">
    <DialogTitle>CSV-Import prüfen</DialogTitle><DialogDescription>Noch nicht gespeichert.</DialogDescription>
    <p role="status" className="text-sm">{result.schools.length} gültige Einträge · {result.updates.length} Aktualisierungen · {result.errors.length} Fehler · {result.warnings.length} Hinweise</p>
    {result.errors.length > 0 && <div role="alert" className="border-l-4 border-destructive pl-3"><h3 className="font-semibold text-destructive">Fehler vor dem Import korrigieren</h3><ul className="mt-2 space-y-1 text-sm">{result.errors.slice(0, 50).map((message, index) => <li key={index}>{message}</li>)}</ul>{result.errors.length > 50 && <p className="mt-2 text-sm">{result.errors.length - 50} weitere Fehler</p>}</div>}
    {conflicts.length > 0 && <div role="alert" className="border-l-4 border-destructive pl-3"><h3 className="font-semibold text-destructive">{conflicts.length} Schulen weichen von den gespeicherten Daten ab</h3><p className="mt-1 text-sm">Ohne Freigabe wird nichts überschrieben; diese Schulen bleiben unverändert.</p><ul className="mt-2 space-y-1 text-sm">{conflicts.slice(0, 30).map((school) => <li key={school.id}><strong>{school.name}</strong>: {school.lines.join(" · ")}</li>)}</ul>{conflicts.length > 30 && <p className="mt-2 text-sm">{conflicts.length - 30} weitere Schulen</p>}<label className="mt-3 flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={overwrite} onChange={(event) => setOverwrite(event.target.checked)} />Abweichungen freigeben und gespeicherte Daten überschreiben</label></div>}
    {result.warnings.length > 0 && <details><summary className="cursor-pointer text-sm font-semibold">{result.warnings.length} Hinweise prüfen</summary><ul className="mt-2 space-y-1 text-sm">{result.warnings.slice(0, 50).map((message, index) => <li key={index}>{message}</li>)}</ul>{result.warnings.length > 50 && <p className="mt-2 text-sm">{result.warnings.length - 50} weitere Hinweise</p>}</details>}
    {result.duplicates.length > 0 && <p className="text-sm text-muted-foreground">Schon vorhandene Einträge übersprungen: {result.duplicates.slice(0, 10).join(", ")}</p>}
    {result.schools.length > 0 && <div className="overflow-x-auto"><table className="w-full text-left text-xs"><caption className="mb-2 text-left font-semibold">Vorschau · erste {Math.min(20, result.schools.length)} Einträge</caption><thead><tr>{["Schule", "Ort / Bundesland", "Schulstufe", "MINT", "Musik", "Theater", "Kunst", "Sport", "Inklusion", "Barrierefreiheit", "Barrierefreiheit-Hinweis"].map((label) => <th key={label} className="border-b border-border px-2 py-2">{label}</th>)}</tr></thead><tbody>{result.schools.slice(0, 20).map((school) => <tr key={school.id}><th className="border-b border-border px-2 py-2 font-medium">{school.name}</th><td className="border-b border-border px-2 py-2">{school.city} · {school.state}</td><td className="border-b border-border px-2 py-2">{school.schulstufe}</td>{["mint", "music", "theater", "art", "sport", "inclusion", "accessibility"].map((id) => <td key={id} className={`border-b border-border px-2 py-2 criterion-${criterionState(school.features[id])}`}><CriterionRating state={criterionState(school.features[id])} t={(text) => text} compact /></td>)}<td className="border-b border-border px-2 py-2">{school.barrierefreiheit_hinweis || "Keine Angabe"}</td></tr>)}</tbody></table></div>}
    <div><label htmlFor="csv-editor" className="field-label">CSV korrigieren</label><textarea id="csv-editor" ref={editor} defaultValue={text} className="field min-h-40 font-mono text-xs" spellCheck={false} onChange={() => setDirty(true)} /><Button variant="outline" className="mt-2" disabled={busy} onClick={() => { setSource(editor.current?.value ?? source); setDirty(false); setOverwrite(false); }}><RefreshCw />Vorschau aktualisieren</Button></div>
    <div className="flex flex-wrap justify-end gap-3"><Button variant="outline" disabled={busy} onClick={onClose}>Abbrechen</Button><Button disabled={busy || dirty || result.errors.length > 0 || result.schools.length === 0} onClick={() => void onImport(result, overwrite && conflicts.length > 0)}><Check />{busy ? "Speichere …" : "Import bestätigen"}</Button></div>
  </DialogContent></Dialog>;
}
