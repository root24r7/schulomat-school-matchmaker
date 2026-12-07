import { useMemo } from "react";
import { criterionAvailabilityFromSchools } from "@/lib/schulomat/criterion-availability";
import { states, type School } from "@/lib/schulomat/model";
import type { Translator } from "@/lib/schulomat/i18n";

export function CriterionCoverage({ schools, t }: { schools: School[]; t: Translator }) {
  const coverage = useMemo(() => criterionAvailabilityFromSchools(schools), [schools]);
  const populated = new Set(schools.map((school) => school.state));
  return <section className="mb-6" aria-label={t("Inklusion und Barrierefreiheit")}>
    <h2 className="mb-2 text-base font-semibold">{t("Inklusion und Barrierefreiheit")}</h2>
    <div className="overflow-x-auto"><table className="w-full text-left text-xs">
      <thead><tr>{["Bundesland", "Inklusion", "Barrierefreiheit"].map((label) => <th key={label} className="border-b border-border px-2 py-2">{t(label)}</th>)}</tr></thead>
      <tbody>{states.filter((state) => populated.has(state)).map((state) => <tr key={state}>
        <th className="border-b border-border px-2 py-2 font-medium">{state}</th>
        {["inclusion", "accessibility"].map((criterion) => {
          const count = coverage.filter((row) => row.state === state && row.criterion === criterion).reduce((total, row) => total + row.entries, 0);
          return <td key={criterion} className="border-b border-border px-2 py-2">{count ? t("{count} Schulen mit positivem Eintrag", { count }) : t("Keine Angabe")}</td>;
        })}
      </tr>)}</tbody>
    </table></div>
  </section>;
}