import { criterionDots, type CriterionState } from "@/lib/schulomat/model";

/** Decorative dots complement the adjacent translated status label. */
export function CriterionDots({ state }: { state: CriterionState }) {
  if (state === "unknown") return null;
  return <span className="criterion-dots" aria-hidden="true">
    {Array.from({ length: Math.max(1, criterionDots[state]) }, (_, index) =>
      <span key={index} className={state === "unmet" ? "criterion-dot" : "criterion-dot filled"} />,
    )}
  </span>;
}