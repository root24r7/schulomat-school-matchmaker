import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { submitFeedback } from "@/lib/schulomat/functions";
import type { School } from "@/lib/schulomat/model";
import type { Translator } from "@/lib/schulomat/i18n";

export const FEEDBACK_EMAIL = "lastwagen23@gmail.com";

export function FeedbackDialog({
  open,
  onOpenChange,
  schools,
  t,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schools: School[];
  t: Translator;
}) {
  const [message, setMessage] = useState("");
  const [schoolId, setSchoolId] = useState("");
  const send = useServerFn(submitFeedback);
  const school = schools.find((s) => s.id === schoolId);
  const save = useMutation({
    mutationFn: () =>
      send({
        data: { message, schoolId: school?.id ?? null, schoolName: school?.name ?? null },
      }),
  });
  function submit() {
    const subject = `Schul-O-Mat: ${school ? school.name : t("Meldung")}`;
    const body = `${message.trim()}${school ? `\n\n${t("Schule:")} ${school.name}, ${school.city}` : ""}`;
    save.mutate(undefined, { onSettled: () => setMessage("") });
    window.location.href = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="no-print w-[calc(100%-32px)] max-w-md rounded-lg">
        <DialogTitle>{t("Fehler / Termin melden")}</DialogTitle>
        <DialogDescription>
          {t("Hinweis: Ich betreibe den Schul-O-Mat als Privatperson in meiner Freizeit und ohne Bezahlung. Bitte halte deine Nachricht knapp (max. 300 Zeichen) – danke für deine Hilfe!")}
        </DialogDescription>
        <label htmlFor="fb-school" className="field-label">
          {t("Schule (optional)")}
        </label>
        <select
          id="fb-school"
          className="field"
          value={schoolId}
          onChange={(e) => setSchoolId(e.target.value)}
        >
          <option value="">{t("Keine bestimmte Schule")}</option>
          {schools.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.city})
            </option>
          ))}
        </select>
        <label htmlFor="fb-message" className="field-label">
          {t("Deine Nachricht")}
        </label>
        <textarea
          id="fb-message"
          className="field min-h-24"
          maxLength={300}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
        <p className="text-right text-xs text-muted-foreground">{message.length} / 300</p>
        {save.isSuccess && <p className="text-xs text-primary">{t("Danke! Deine Meldung ist angekommen.")}</p>}
        <Button disabled={message.trim().length < 3} onClick={submit}>
          <Mail />
          {t("Per E-Mail senden")}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
