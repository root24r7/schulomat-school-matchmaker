import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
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
  const [open, setOpen] = useState(false);
  const [guide, setGuide] = useState(false);
  const state = stateFromAddress(address);
  const deadline = deadlineFor(list, state, level);
  if (!deadline || !state) return null;
  const steps = deadlineSteps(deadline);
  const guideLink = steps.length > 0 && (
    <button type="button" className="text-sm text-primary underline" onClick={() => setGuide(true)}>
      {t("Nicht sicher, wie die Anmeldung abläuft? Hier klicken")}
    </button>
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
    <div className="no-print mb-5 flex justify-end">
      <div className="max-w-md rounded-lg border border-warning/40 bg-warning-soft p-3 text-sm">
        <button
          type="button"
          aria-expanded={open}
          className="flex items-center gap-2 text-start font-semibold text-warning"
          onClick={() => setOpen((o) => !o)}
        >
          <Star size={18} className="shrink-0 fill-current" />
          {t("Frist-Check für {state}: Denk an den Anmeldeschluss!", { state })}
        </button>
        {open && (
          <div className="mt-2 grid gap-2">
            <p>{t(deadline.period)}</p>
            {guideLink}
          </div>
        )}
      </div>
      {dialog}
    </div>
  );
}
