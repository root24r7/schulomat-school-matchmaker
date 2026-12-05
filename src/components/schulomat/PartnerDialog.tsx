import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { submitPartnerRequest } from "@/lib/schulomat/functions";
import type { Translator } from "@/lib/schulomat/i18n";
import { partnerRequestSchema } from "@/lib/schulomat/feedback";
import { ContactProtection, useContactProtection } from "./ContactProtection";

const MAX = 500;

export function PartnerDialog({ open, onOpenChange, t }: { open: boolean; onOpenChange: (o: boolean) => void; t: Translator }) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const guard = useContactProtection(open);
  const { website, contactToken } = guard;
  const [touched, setTouched] = useState(false);
  const send = useServerFn(submitPartnerRequest);
  const save = useMutation({
    mutationFn: () => send({ data: partnerRequestSchema.parse({ email, message, website, contactToken }) }),
    onSuccess: () => { guard.sent(); setEmail(""); setMessage(""); setTouched(false); },
  });
  const emailOk = partnerRequestSchema.shape.email.safeParse(email).success;
  const valid = partnerRequestSchema.safeParse({ email, message, website, contactToken }).success;
  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) save.reset(); }}>
      <DialogContent className="no-print w-[calc(100%-32px)] max-w-md rounded-lg">
        <DialogTitle>{t("Werbeplatz anfragen")}</DialogTitle>
        <DialogDescription>{t("Kontaktdaten werden zur Beantwortung Ihrer Anfrage gespeichert.")}</DialogDescription>
        {save.isSuccess ? (
          <p role="status" className="text-sm text-primary">{t("Danke! Ihre Anfrage ist angekommen.")}{"emailSent" in save.data && !save.data.emailSent && <span className="mt-2 block">{t("Anfrage gespeichert; E-Mail-Versand gerade nicht verfügbar.")}</span>}</p>
        ) : (
          <form className="grid gap-2" noValidate onSubmit={(e) => { e.preventDefault(); setTouched(true); if (valid && !save.isPending && guard.canSubmit()) save.mutate(); }}>
            <label htmlFor="partner-email" className="field-label">{t("Ihre E-Mail-Adresse")} *</label>
            <input id="partner-email" type="email" required autoComplete="email" maxLength={254} className="field" value={email} onChange={(e) => setEmail(e.target.value)} onBlur={() => setTouched(true)} aria-invalid={touched && !emailOk} />
            {touched && !emailOk && <p className="text-xs text-destructive">{t("Bitte eine gültige E-Mail-Adresse eingeben.")}</p>}
            <label htmlFor="partner-message" className="field-label">{t("Ihr Anliegen")} *</label>
            <textarea id="partner-message" required className="field min-h-28" maxLength={MAX} value={message} onChange={(e) => setMessage(e.target.value)} />
            <p className="text-right text-xs text-muted-foreground">{message.length} / {MAX}</p>
            <ContactProtection guard={guard} t={t} />
            {save.isError && <p role="alert" className="text-xs text-destructive">{t(save.error.message.includes("Bitte ") ? save.error.message : "Senden fehlgeschlagen. Bitte später erneut versuchen.")}</p>}
            <Button type="submit" disabled={!valid || !guard.ready || save.isPending}><Send />{t("Anfrage senden")}</Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
