import { criterionStateLabels, type CriterionState } from "@/lib/schulomat/model";
import type { Translator } from "@/lib/schulomat/i18n";

/** One status presentation for results, comparisons and the paper worksheet. */
export function CriterionRating({ state, t, compact = false }: {
  state: CriterionState;
  t: Translator;
  compact?: boolean;
}) {
  if (state === "unknown") {
    return <span className={compact ? "criterion-missing-label" : "criterion-missing"}>
      {compact ? t(criterionStateLabels[state]) :
        <span className="criterion-missing-label">{t(criterionStateLabels[state])}</span>}
    </span>;
  }
  return <span className="criterion-rating">
    <span className="criterion-symbol" aria-hidden="true">{state === "unmet" ? "○" : "●"}</span>
    {t(criterionStateLabels[state])}
  </span>;
}