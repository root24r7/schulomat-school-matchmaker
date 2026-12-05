import { criterionStateLabels, type CriterionState } from "@/lib/schulomat/model";
import type { Translator } from "@/lib/schulomat/i18n";
import { CriterionDots } from "./CriterionDots";

/** One status presentation for results, comparisons and the paper worksheet. */
export function CriterionRating({ state, t, compact = false, worksheet = false }: {
  state: CriterionState;
  t: Translator;
  compact?: boolean;
  worksheet?: boolean;
}) {
  if (state === "unknown") {
    return <span className={compact ? "criterion-missing-label" : "criterion-missing"}>
      {compact ? t(criterionStateLabels[state]) :
        <span className="criterion-missing-label">{t(criterionStateLabels[state])}</span>}
    </span>;
  }
  if (worksheet) {
    return <span className="criterion-rating">
      <span className="criterion-symbol" aria-hidden="true">{state === "unmet" ? "○" : "●"}</span>
      {t(state === "unmet" ? "Nicht erfüllt" : "Erfüllt")}
    </span>;
  }
  return <span className="criterion-rating">
    <CriterionDots state={state} />{t(criterionStateLabels[state])}
  </span>;
}