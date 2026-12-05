import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { deadlinesQuery } from "@/lib/schulomat/queries";
import {
  deadlineFor,
  deadlineSteps,
  stateFromAddress,
  type AddressSearchResult,
  type Level,
} from "@/lib/schulomat/model";
import type { Translator } from "@/lib/schulomat/i18n";

/** Deadline hint for the state of the confirmed address; renders nothing without a maintained entry. */
export function DeadlineStar({
  address,
  level,
  t,
  linkOnly = false,
}: {
  address: AddressSearchResult;
  level: Level;
  t: Translator;
  linkOnly?: boolean;
}) {
  const { data: list = [] } = useQuery(deadlinesQuery);
  const [guide, setGuide] = useState(false);
  const state = stateFromAddress(address);
  const deadline = deadlineFor(list, state, level);
  if (!deadline || !state) return null;
  const steps = deadlineSteps(deadline);
  const guideLink = steps.length > 0 && (
    <Button variant="link" className="h-auto whitespace-normal px-0 text-start text-sm" onClick={() => setGuide(true)}>
      {t("Nicht sicher, wie die Anmeldung abläuft? Hier klicken")}
    </Button>
  );
  const dialog = (
    <Dialog open={guide} onOpenChange={setGuide}>
      <DialogContent className="max-w-md">
        <DialogTitle>{t("Wie läuft die Anmeldung in {state} ab?", { state })}</DialogTitle>
        <DialogDescription className="sr-only">{t("Anmeldung in Schritten")}</DialogDescription>
        <ol className="list-decimal space-y-2 ps-5 text-sm">
          {steps.map((s) => (
            <li key={s}>{t(s)}</li>
          ))}
        </ol>
      </DialogContent>
    </Dialog>
  );
  if (linkOnly)
    return (
      <div className="no-print mb-4">
        {guideLink}
        {dialog}
      </div>
    );
  return (
    <section aria-label={t("Anmeldung in {state}", { state })} className="no-print mb-5 border-s-4 border-warning bg-warning-soft p-4 text-sm">
        <h2 className="flex items-center gap-2 font-semibold text-warning">
          <Star size={18} className="shrink-0 fill-current" />
          {t("Anmeldung in {state}", { state })}
        </h2>
        <p className="mt-2 whitespace-pre-line leading-relaxed">{t(deadline.period)}</p>
        {guideLink && <div className="mt-2">{guideLink}</div>}
      {dialog}
    </section>
  );
}
