import type { ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { criterionInfo, groupsFor, mealCriteria, type Level, type Priorities } from "@/lib/schulomat/model";
import type { Translator } from "@/lib/schulomat/i18n";

const isMealOption = (id: string) => mealCriteria.some(([mealId]) => mealId === id);

function CriterionTile({ selected, onToggle, children, small = false }: { selected: boolean; onToggle: () => void; children: ReactNode; small?: boolean }) {
  return (
    <Button variant="choice" className={small ? "criterion-choice criterion-choice--small" : "criterion-choice"} data-selected={selected} aria-pressed={selected} onClick={onToggle}>
      <span className="min-w-0">{children}</span>
      {selected && <CheckCircle2 className="selection-check" aria-hidden />}
    </Button>
  );
}

/** Tap a field to mark it important; only criteria with data for the confirmed state are offered. */
export function CriteriaPicker({ level, available, priorities, onToggle, renderGroup, t }: {
  level: Level;
  available: ReadonlySet<string>;
  priorities: Priorities;
  onToggle: (id: string, enabled: boolean) => void;
  renderGroup: (title: string, index: number, children: ReactNode) => ReactNode;
  t: Translator;
}) {
  const on = (id: string) => (priorities[id]?.value ?? 0) > 0;
  const mealOptions = mealCriteria.filter(([id]) => available.has(id));
  return groupsFor(level)
    .map((group) => ({ title: group.title, items: group.items.filter(([id]) => available.has(id) && !isMealOption(id)) }))
    .filter((group) => group.items.length > 0)
    .map((group, index) => renderGroup(group.title, index, (
      <div className="grid gap-3 sm:grid-cols-2">
        {group.items.map(([id, label]) => {
          const isMeal = id === "canteen" || id === "healthyFood";
          return (
            <div key={id} className={isMeal && on(id) && mealOptions.length > 0 ? "sm:col-span-2" : undefined}>
              <CriterionTile selected={on(id)} onToggle={() => onToggle(id, !on(id))}>
                <strong>{t(label)}</strong>
                {criterionInfo[id] && <small>{t(criterionInfo[id])}</small>}
              </CriterionTile>
              {isMeal && on(id) && mealOptions.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {mealOptions.map(([mealId, mealLabel]) => (
                    <CriterionTile key={mealId} small selected={on(mealId)} onToggle={() => onToggle(mealId, !on(mealId))}>
                      <strong>{t(mealLabel)}</strong>
                    </CriterionTile>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    )));
}
