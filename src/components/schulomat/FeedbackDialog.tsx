import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { submitFeedback } from "@/lib/schulomat/functions";
import { missingSchoolSchema } from "@/lib/schulomat/feedback";
import type { School } from "@/lib/schulomat/model";
import type { Translator } from "@/lib/schulomat/i18n";

export const FEEDBACK_EMAIL = "lastwagen23@gmail.com";
export function FeedbackDialog({ open, onOpenChange, schools, t, missing = false }: {
  open: boolean; onOpenChange: (open: boolean) => void; schools: School[]; t: Translator; missing?: boolean;
}) {
  const [message, setMessage] = useState("");
  const [schoolId, setSchoolId] = useState("");
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const send = useServerFn(submitFeedback);
  const school = schools.find((s) => s.id === schoolId);
  const report = missingSchoolSchema.safeParse({ name, city, note: message });
  const baseLength = `Fehlende Schule: ${name.trim()}\nOrt: ${city.trim()}${message.trim() ? "\n" : ""}`.length;
  const valid = missing ? report.success : message.trim().length >= 3 && message.trim().length <= 300;
  const save = useMutation({
    mutationFn: () => {
      if (missing) {
        const data = missingSchoolSchema.parse({ name, city, note: message });
        return send({ data });
      }
      return send({ data: { message: message.trim(), schoolId: school?.id ?? null, schoolName: school?.name ?? null } });
    },
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="no-print max-h-[85vh] w-[calc(100%-32px)] max-w-md overflow-y-auto rounded-lg">
        <DialogTitle>{t(missing ? "Fehlende Schule melden" : "Fehler melden")}</DialogTitle>
        <DialogDescription>{t("Bitte keine persönlichen Daten senden.")}</DialogDescription>
        <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); if (valid && !save.isPending && !save.isSuccess) save.mutate(); }}>
          {missing ? <>
            <div><label htmlFor="missing-name" className="field-label">{t("Name der Schule")}</label>
              <input id="missing-name" className="field" required maxLength={140} value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div><label htmlFor="missing-city" className="field-label">{t("Ort")}</label>
              <input id="missing-city" className="field" required maxLength={80} value={city} onChange={(e) => setCity(e.target.value)} /></div>
          </> : <div>
            <label htmlFor="fb-school" className="field-label">{t("Schule (optional)")}</label>
            <select id="fb-school" className="field" value={schoolId} onChange={(e) => setSchoolId(e.target.value)}>
              <option value="">{t("Keine bestimmte Schule")}</option>
              {schools.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.city})</option>)}
            </select>
          </div>}
          <div><label htmlFor={missing ? "missing-note" : "fb-message"} className="field-label">{t(missing ? "Hinweis (optional)" : "Deine Nachricht")}</label>
            <textarea id={missing ? "missing-note" : "fb-message"} className="field min-h-24" maxLength={missing ? Math.max(0, 300 - baseLength) : 300} value={message} onChange={(e) => setMessage(e.target.value)} />
            <p className="mt-1 text-right text-xs text-muted-foreground">{missing ? baseLength + message.trim().length : message.length} / 300</p>
          </div>
          {save.isError && <p role="alert" className="text-sm text-destructive">{t("Senden fehlgeschlagen. Bitte später erneut versuchen.")}</p>}
          {save.isSuccess ? <p role="status" className="text-sm font-semibold text-primary">{t("Danke! Deine Meldung ist angekommen.")}</p> :
            <Button type="submit" disabled={!valid || save.isPending}><Send />{t(save.isPending ? "Wird gesendet …" : "Meldung senden")}</Button>}
        </form>
      </DialogContent>
    </Dialog>
  );
}
