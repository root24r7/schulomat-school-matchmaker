import { useEffect, useId, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { LoaderCircle } from "lucide-react";
import { getContactChallenge } from "@/lib/schulomat/contact-guard.functions";
import { CONTACT_MIN_MS, CONTACT_COOLDOWN_MS } from "@/lib/schulomat/contact-guard";
import type { Translator } from "@/lib/schulomat/i18n";

let lastContactSentAt = 0; // Session-only, shared by contact forms; never persisted.
export function useContactProtection(open: boolean) {
  const prepare = useServerFn(getContactChallenge);
  const [contactToken, setToken] = useState("");
  const [website, setWebsite] = useState("");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!open) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setToken(""); setWebsite(""); setReady(false); setError("");
    void prepare().then(({ token }) => {
      if (!active) return;
      setToken(token);
      timer = setTimeout(() => { if (active) setReady(true); }, CONTACT_MIN_MS);
    }).catch(() => { if (active) setError("Das Kontaktformular ist gerade nicht verfügbar. Bitte später erneut versuchen."); });
    return () => { active = false; if (timer) clearTimeout(timer); };
  }, [open, prepare]);
  return { contactToken, website, setWebsite, ready, error, canSubmit() {
    if (Date.now() - lastContactSentAt < CONTACT_COOLDOWN_MS) { setError("Bitte 30 Sekunden bis zur nächsten Nachricht warten."); return false; }
    if (!ready) { setError("Bitte einen Moment warten und dann erneut senden."); return false; }
    setError(""); return true;
  }, sent() { lastContactSentAt = Date.now(); } };
}
export function ContactProtection({ guard, t }: { guard: ReturnType<typeof useContactProtection>; t: Translator }) {
  const id = useId();
  return <><div className="bot-field" aria-hidden="true"><label htmlFor={id}>Website</label><input id={id} tabIndex={-1} autoComplete="off" maxLength={200} value={guard.website} onChange={(e) => guard.setWebsite(e.target.value)} /></div>
    {guard.error ? <p role="alert" className="warning-notice">{t(guard.error)}</p> : !guard.ready && <p role="status" className="flex items-center gap-2 text-xs text-muted-foreground"><LoaderCircle className="search-spinner size-4" />{t("Kontaktformular wird vorbereitet …")}</p>}
  </>;
}
