import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ExternalLink, Globe, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { adminSaveSchoolWebsite } from "@/lib/schulomat/admin.functions";
import { publicWebsiteUrl, schoolWebsiteEditSchema, verifiedSchoolWebsite } from "@/lib/schulomat/school-website";
import type { School } from "@/lib/schulomat/model";

export function SchoolWebsiteEditor({ school, pin, disabled, onSchool }: {
  school: School; pin: string; disabled: boolean; onSchool: (school: School) => void;
}) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState(school.website_url ?? "");
  const [confirmed, setConfirmed] = useState(Boolean(verifiedSchoolWebsite(school)));
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const save = useServerFn(adminSaveSchoolWebsite);
  const preview = publicWebsiteUrl(url);
  async function submit() {
    if (running || disabled) return;
    const parsed = schoolWebsiteEditSchema.safeParse({ id: school.id, expectedUrl: school.website_url, url, confirmed });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Bitte Website prüfen."); return; }
    setRunning(true); setError("");
    try { onSchool(await save({ data: { pin, ...parsed.data } })); setOpen(false); }
    catch (e) { setError(e instanceof Error ? e.message : "Speichern fehlgeschlagen."); }
    finally { setRunning(false); }
  }
  return <>
    <Button variant="outline" size="sm" disabled={disabled} aria-label={`${school.name}: Website prüfen`} onClick={() => {
      setUrl(school.website_url ?? ""); setConfirmed(Boolean(verifiedSchoolWebsite(school))); setError(""); setOpen(true);
    }}><Globe size={14} />{verifiedSchoolWebsite(school) ? "Website bestätigt" : "Website prüfen"}</Button>
    <Dialog open={open} onOpenChange={(value) => { if (!running) setOpen(value); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>{school.name} · Website</DialogTitle></DialogHeader>
        <label className="text-sm">Website-Adresse<input className="field mt-1" type="url" value={url} onChange={(e) => { setUrl(e.target.value); setConfirmed(false); }} disabled={running} /></label>
        {preview && <Button asChild variant="outline"><a href={preview} target="_blank" rel="noopener noreferrer"><ExternalLink /> Website öffnen</a></Button>}
        <label className="flex items-start gap-2 text-sm"><Checkbox checked={confirmed} disabled={running || !preview} onCheckedChange={(value) => setConfirmed(value === true)} />Geöffnet und geprüft: Diese Website gehört zu dieser Schule.</label>
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        <Button disabled={running || disabled} onClick={() => void submit()}><Save />{running ? "Speichere …" : "Website speichern"}</Button>
      </DialogContent>
    </Dialog>
  </>;
}