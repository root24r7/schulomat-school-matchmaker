import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { submitFeedback, submitMissingSchool } from "@/lib/schulomat/functions";
import { missingSchoolReportSchema } from "@/lib/schulomat/feedback";
import type { School } from "@/lib/schulomat/model";
import type { Translator } from "@/lib/schulomat/i18n";

export const FEEDBACK_EMAIL = "lastwagen23@gmail.com";
export function FeedbackDialog({ open, onOpenChange, schools, t, missing = false }: {
  open: boolean; onOpenChange: (open: boolean) => void; schools: School[]; t: Translator; missing?: boolean;
}) {
  const [message, setMessage] = useState("");
  const [schoolId, setSchoolId] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [lastSentAt, setLastSentAt] = useState(0);
  const send = useServerFn(submitFeedback);
  const sendMissing = useServerFn(submitMissingSchool);
  const school = schools.find((s) => s.id === schoolId);
  const report = missingSchoolReportSchema.safeParse({ email, message, website });
  const valid = missing ? report.success : message.trim().length >= 3 && message.trim().length <= 300;
  const save = useMutation<{ ok: boolean; emailSent?: boolean }, Error, void>({
    mutationFn: () => {
      if (missing) {
        if (lastSentAt && Date.now() - lastSentAt < 30_000) throw new Error("cooldown");
        return sendMissing({ data: missingSchoolReportSchema.parse({ email, message, website }) });
      }
      return send({ data: { message: message.trim(), schoolId: school?.id ?? null, schoolName: school?.name ?? null } });
    },
    onSuccess: () => setLastSentAt(Date.now()),
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="no-print max-h-[85vh] w-[calc(100%-32px)] max-w-md overflow-y-auto rounded-lg">
        <DialogTitle>{t(missing ? "Fehlende Schule melden" : "Fehler melden")}</DialogTitle>
        <DialogDescription>{t(missing ? "Name und Ort der Schule nennen; E-Mail nur für Rückfragen." : "Bitte keine persönlichen Daten senden.")}</DialogDescription>
        <form className="grid gap-3" noValidate onSubmit={(event) => { event.preventDefault(); setAttempted(true); if (valid && !save.isPending && !save.isSuccess) save.mutate(); }}>
          {missing ? <>
            <div><label htmlFor="missing-email" className="field-label">{t("Deine E-Mail-Adresse")}</label>
              <input id="missing-email" className="field" type="email" autoComplete="email" required maxLength={254} value={email} aria-invalid={attempted && !report.success} onBlur={() => setAttempted(true)} onChange={(e) => setEmail(e.target.value)} /></div>
            <div className="bot-field" aria-hidden="true"><label htmlFor="missing-website">Website</label><input id="missing-website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></div>
          </> : <div>
            <label htmlFor="fb-school" className="field-label">{t("Schule (optional)")}</label>
            <select id="fb-school" className="field" value={schoolId} onChange={(e) => setSchoolId(e.target.value)}>
              <option value="">{t("Keine bestimmte Schule")}</option>
              {schools.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.city})</option>)}
            </select>
          </div>}
          <div><label htmlFor={missing ? "missing-note" : "fb-message"} className="field-label">{t("Deine Nachricht")}</label>
            <textarea id={missing ? "missing-note" : "fb-message"} className="field min-h-24" required maxLength={300} value={message} onChange={(e) => setMessage(e.target.value)} />
            <p className="mt-1 text-right text-xs text-muted-foreground" aria-live="polite">{message.length} / 300</p>
          </div>
          {missing && attempted && !valid && <p role="alert" className="warning-notice">{t("Bitte gültige E-Mail und Nachricht eingeben.")}</p>}
          {save.isError && <p role="alert" className="warning-notice">{t("Senden fehlgeschlagen. Bitte 30 Sekunden warten und erneut versuchen.")}</p>}
          {save.isSuccess ? <p role="status" className="text-sm font-semibold text-primary">{t("Danke! Deine Meldung ist angekommen.")}{missing && "emailSent" in save.data && !save.data.emailSent && <span className="mt-1 block">{t("Gespeichert; E-Mail gerade nicht verfügbar.")}</span>}</p> :
            <Button type="submit" className="min-h-11" disabled={!valid || save.isPending}><Send />{t(save.isPending ? "Wird gesendet …" : "Meldung senden")}</Button>}
        </form>
      </DialogContent>
    </Dialog>
  );
}
