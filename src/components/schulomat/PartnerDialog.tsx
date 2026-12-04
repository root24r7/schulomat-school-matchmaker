import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { submitPartnerRequest } from "@/lib/schulomat/functions";
import type { Translator } from "@/lib/schulomat/i18n";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX = 500;

export function PartnerDialog({ open, onOpenChange, t }: { open: boolean; onOpenChange: (o: boolean) => void; t: Translator }) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [touched, setTouched] = useState(false);
  const send = useServerFn(submitPartnerRequest);
  const save = useMutation({
    mutationFn: () => send({ data: { email: email.trim(), message: message.trim(), website } }),
    onSuccess: () => { setEmail(""); setMessage(""); setTouched(false); },
  });
  const emailOk = EMAIL_RE.test(email.trim());
  const valid = emailOk && message.trim().length >= 3;
  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) save.reset(); }}>
      <DialogContent className="no-print w-[calc(100%-32px)] max-w-md rounded-lg">
        <DialogTitle>{t("Werbeplatz anfragen")}</DialogTitle>
        <DialogDescription>{t("Erzählen Sie kurz von Ihrem Angebot. Wir melden uns per E-Mail.")}</DialogDescription>
        {save.isSuccess ? (
          <p className="text-sm text-primary">{t("Danke! Ihre Anfrage ist angekommen.")}</p>
        ) : (
          <form className="grid gap-2" noValidate onSubmit={(e) => { e.preventDefault(); setTouched(true); if (valid) save.mutate(); }}>
            <label htmlFor="partner-email" className="field-label">{t("Ihre E-Mail-Adresse")} *</label>
            <input id="partner-email" type="email" required autoComplete="email" maxLength={254} className="field" value={email} onChange={(e) => setEmail(e.target.value)} onBlur={() => setTouched(true)} aria-invalid={touched && !emailOk} />
            {touched && !emailOk && <p className="text-xs text-destructive">{t("Bitte eine gültige E-Mail-Adresse eingeben.")}</p>}
            <label htmlFor="partner-message" className="field-label">{t("Ihr Anliegen")} *</label>
            <textarea id="partner-message" required className="field min-h-28" maxLength={MAX} value={message} onChange={(e) => setMessage(e.target.value)} />
            <p className="text-right text-xs text-muted-foreground">{message.length} / {MAX}</p>
            <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
              <label>Website<input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
            </div>
            {save.isError && <p className="text-xs text-destructive">{t("Senden fehlgeschlagen. Bitte später erneut versuchen.")}</p>}
            <Button type="submit" disabled={!valid || save.isPending}><Send />{t("Anfrage senden")}</Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
