import type { ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { criterionInfo, fullDayCriterionId, groupsFor, mealCriteria, type Level, type Priorities } from "@/lib/schulomat/model";
import type { Translator } from "@/lib/schulomat/i18n";

const isMealOption = (id: string) => mealCriteria.some(([mealId]) => mealId === id);

/** The one clickable field for every yes/no choice: colour change and tick when chosen. */
export function CriterionTile({ selected, onToggle, children, small = false }: { selected: boolean; onToggle: () => void; children: ReactNode; small?: boolean }) {
  return (
    <Button variant="choice" className={small ? "criterion-choice criterion-choice--small" : "criterion-choice"} data-selected={selected} aria-pressed={selected} onClick={onToggle}>
      <span className="min-w-0">{children}</span>
      {selected && <CheckCircle2 className="selection-check" aria-hidden />}
    </Button>
  );
}

/** Hard wish with two clear answers; it states no care hours because the catalog holds none. */
function FullDayChoice({ important, onChange, t }: { important: boolean; onChange: (important: boolean) => void; t: Translator }) {
  return (
    <div role="group" aria-label={t("Ganztagsschule")} className="mb-4">
      <p className="mb-2 text-sm font-bold">{t("Ganztagsschule")}</p>
      <div className="flex flex-wrap gap-2">
        <CriterionTile small selected={important} onToggle={() => onChange(true)}><strong>{t("Wichtig: nur Ganztagsschulen")}</strong></CriterionTile>
        <CriterionTile small selected={!important} onToggle={() => onChange(false)}><strong>{t("Egal: alle anzeigen")}</strong></CriterionTile>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{t("Bei „wichtig“ seht ihr nur Schulen mit belegtem Ganztag. Schulen mit „Nein“ oder ohne Angabe werden dann nicht angezeigt. Bis wann die Betreuung läuft, sagt diese Auswahl nicht.")}</p>
    </div>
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
  const fullDayId = fullDayCriterionId(level);
  return groupsFor(level)
    .map((group) => ({
      title: group.title,
      fullDay: available.has(fullDayId) && group.items.some(([id]) => id === fullDayId),
      items: group.items.filter(([id]) => available.has(id) && !isMealOption(id) && id !== fullDayId),
    }))
    .filter((group) => group.items.length > 0 || group.fullDay)
    .map((group, index) => renderGroup(group.title, index, (
      <>
      {group.fullDay && <FullDayChoice important={on(fullDayId)} onChange={(important) => onToggle(fullDayId, important)} t={t} />}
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
      </>
    )));
}
