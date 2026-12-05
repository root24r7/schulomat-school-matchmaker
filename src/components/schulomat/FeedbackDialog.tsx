import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { submitFeedback, submitMissingSchool } from "@/lib/schulomat/functions";
import { feedbackSubmissionSchema, missingSchoolReportSchema, type FeedbackType } from "@/lib/schulomat/feedback";
import type { Translator } from "@/lib/schulomat/i18n";
import { ContactProtection, useContactProtection } from "./ContactProtection";

export function FeedbackDialog({ open, onOpenChange, t, missing = false, initialType = "error" }: {
  open: boolean; onOpenChange: (open: boolean) => void; t: Translator; missing?: boolean; initialType?: FeedbackType;
}) {
  const [message, setMessage] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [type, setType] = useState<FeedbackType>(initialType);
  const [email, setEmail] = useState("");
  const [attempted, setAttempted] = useState(false);
  const guard = useContactProtection(open);
  const { website, contactToken } = guard;
  const send = useServerFn(submitFeedback);
  const sendMissing = useServerFn(submitMissingSchool);
  const report = missing ? missingSchoolReportSchema.safeParse({ email, message, website, contactToken }) :
    feedbackSubmissionSchema.safeParse({ email, message, website, contactToken, schoolName, type });
  const valid = report.success;
  const validEmail = feedbackSubmissionSchema.shape.email.safeParse(email).success;
  const save = useMutation<{ ok: boolean; emailSent?: boolean }, Error, void>({
    mutationFn: () => {
      if (missing) {
        return sendMissing({ data: missingSchoolReportSchema.parse({ email, message, website, contactToken }) });
      }
      return send({ data: feedbackSubmissionSchema.parse({ email, message, schoolName, type, website, contactToken }) });
    },
    onSuccess: () => guard.sent(),
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="no-print max-h-[85vh] w-[calc(100%-32px)] max-w-md overflow-y-auto rounded-lg">
        <DialogTitle>{t(missing ? "Fehlende Schule melden" : type === "suggestion" ? "Anregungen" : "Fehler melden")}</DialogTitle>
        <DialogDescription>{t("Kontakt-E-Mail für Rückfragen erforderlich. Weitere persönliche Daten sind nicht nötig.")}</DialogDescription>
        <form className="grid gap-3" noValidate onSubmit={(event) => { event.preventDefault(); setAttempted(true); if (valid && !save.isPending && !save.isSuccess && guard.canSubmit()) save.mutate(); }}>
          <div><label htmlFor={missing ? "missing-email" : "fb-email"} className="field-label">{t("Kontakt-E-Mail-Adresse *")}</label>
            <input id={missing ? "missing-email" : "fb-email"} className="field" type="email" autoComplete="email" required maxLength={254} value={email} aria-invalid={attempted && !validEmail} aria-describedby={attempted && !validEmail ? "feedback-validation" : undefined} onBlur={() => setAttempted(true)} onChange={(e) => setEmail(e.target.value)} /></div>
          <ContactProtection guard={guard} t={t} />
          {!missing && <>
          <div><label htmlFor="fb-type" className="field-label">{t("Art der Nachricht")}</label>
            <select id="fb-type" className="field" value={type} onChange={(e) => setType(e.target.value === "suggestion" ? "suggestion" : "error")}>
              <option value="error">{t("Fehler melden")}</option><option value="suggestion">{t("Anregungen")}</option>
            </select></div>
          <div>
            <label htmlFor="fb-school" className="field-label">{t("Schule (optional)")}</label>
            <input id="fb-school" className="field" maxLength={200} placeholder={t("Schulname eintragen (optional)")} value={schoolName} onChange={(e) => setSchoolName(e.target.value)} />
          </div></>}
          <div><label htmlFor={missing ? "missing-note" : "fb-message"} className="field-label">{t("Deine Nachricht")}</label>
            <textarea id={missing ? "missing-note" : "fb-message"} className="field min-h-24" required maxLength={300} value={message} onChange={(e) => setMessage(e.target.value)} />
            <p className="mt-1 text-right text-xs text-muted-foreground" aria-live="polite">{message.length} / 300</p>
          </div>
          {attempted && !valid && <p id="feedback-validation" role="alert" className="warning-notice">{t(validEmail ? "Bitte eine Nachricht eingeben." : "Bitte eine gültige Kontakt-E-Mail-Adresse eingeben.")}</p>}
          {save.isError && <p role="alert" className="warning-notice">{t(save.error.message.includes("Bitte ") ? save.error.message : "Senden fehlgeschlagen. Bitte 30 Sekunden warten und erneut versuchen.")}</p>}
          {save.isSuccess ? <p role="status" className="text-sm font-semibold text-primary">{t("Danke! Deine Meldung ist angekommen.")}{"emailSent" in save.data && !save.data.emailSent && <span className="mt-1 block">{t("Gespeichert; E-Mail gerade nicht verfügbar.")}</span>}</p> :
            <Button type="submit" className="min-h-11" disabled={!valid || !guard.ready || save.isPending}><Send />{t(save.isPending ? "Wird gesendet …" : "Meldung senden")}</Button>}
        </form>
      </DialogContent>
    </Dialog>
  );
}
