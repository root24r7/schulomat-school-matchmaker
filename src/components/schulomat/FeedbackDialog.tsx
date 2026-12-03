import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { submitFeedback } from "@/lib/schulomat/functions";
import type { School } from "@/lib/schulomat/model";

export const FEEDBACK_EMAIL = "lastwagen23@gmail.com";

export function FeedbackDialog({
  open,
  onOpenChange,
  schools,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schools: School[];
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
    const subject = `Schul-O-Mat: ${school ? school.name : "Meldung"}`;
    const body = `${message.trim()}${school ? `\n\nSchule: ${school.name}, ${school.city}` : ""}`;
    save.mutate(undefined, { onSettled: () => setMessage("") });
    window.location.href = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="no-print w-[calc(100%-32px)] max-w-md rounded-lg">
        <DialogTitle>Fehler / Termin melden</DialogTitle>
        <DialogDescription>
          Hinweis: Ich betreibe den Schul-O-Mat als Privatperson in meiner Freizeit und ohne
          Bezahlung. Bitte halte deine Nachricht knapp (max. 300 Zeichen) – danke für deine Hilfe!
        </DialogDescription>
        <label htmlFor="fb-school" className="field-label">
          Schule (optional)
        </label>
        <select
          id="fb-school"
          className="field"
          value={schoolId}
          onChange={(e) => setSchoolId(e.target.value)}
        >
          <option value="">Keine bestimmte Schule</option>
          {schools.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.city})
            </option>
          ))}
        </select>
        <label htmlFor="fb-message" className="field-label">
          Deine Nachricht
        </label>
        <textarea
          id="fb-message"
          className="field min-h-24"
          maxLength={300}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
        <p className="text-right text-xs text-muted-foreground">{message.length} / 300</p>
        {save.isSuccess && (
          <p className="text-xs text-primary">Danke! Deine Meldung ist angekommen.</p>
        )}
        <Button disabled={message.trim().length < 3} onClick={submit}>
          <Mail />
          Per E-Mail senden
        </Button>
      </DialogContent>
    </Dialog>
  );
}
