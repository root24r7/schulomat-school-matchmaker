import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { FeedbackType } from "@/lib/schulomat/feedback";
import type { Translator } from "@/lib/schulomat/i18n";
import { FeedbackDialog } from "./FeedbackDialog";

export function FeedbackActions({ t }: { t: Translator }) {
  const [type, setType] = useState<FeedbackType | null>(null);
  return <>
    <Button variant="link" className="h-auto p-0 text-xs text-muted-foreground" onClick={() => setType("error")}>{t("Fehler melden")}</Button>
    <Button variant="link" className="h-auto p-0 text-xs text-muted-foreground" onClick={() => setType("suggestion")}>{t("Anregungen")}</Button>
    <FeedbackDialog key={type ?? "closed"} open={type !== null} onOpenChange={(open) => { if (!open) setType(null); }} initialType={type ?? "error"} t={t} />
  </>;
}