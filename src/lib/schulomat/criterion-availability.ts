import { criteriaFor, isPrimarySchool, type Level, type Priorities, type School } from "./model";

export type CriterionAvailability = { state: string; level: Level; criterion: string; entries: number };

/** Admin/import checks mirror the public state+level aggregate: only positive entries (1 or 2) count. */
export function criterionAvailabilityFromSchools(schools: School[]): CriterionAvailability[] {
  const counts = new Map<string, CriterionAvailability>();
  for (const school of schools) {
    const level = isPrimarySchool(school) ? "primary" : "secondary";
    for (const [criterion, value] of Object.entries(school.features)) {
      if (value !== 1 && value !== 2) continue;
      const key = JSON.stringify([school.state, level, criterion]);
      const row = counts.get(key) ?? { state: school.state, level, criterion, entries: 0 };
      row.entries += 1;
      counts.set(key, row);
    }
  }
  return [...counts.values()];
}

/** A criterion is offered when any included state has a positive entry for this level; an explicit zero alone never qualifies. */
export function availableCriterionIds(rows: CriterionAvailability[], includedStates: readonly string[], level: Level): Set<string> {
  const known = new Set(criteriaFor(level).map(({ id }) => id));
  return new Set(rows.filter(row => includedStates.includes(row.state) && row.level === level && row.entries > 0 && known.has(row.criterion)).map(row => row.criterion));
}

/** Preserve available preferences; remove unavailable preferences without restoring them after a return trip. */
export function pruneUnavailablePriorities(priorities: Priorities, available: ReadonlySet<string>): Priorities {
  let changed = false;
  const entries = Object.entries(priorities).map(([id, priority]) => {
    if (!available.has(id) && (priority.value !== 0 || priority.reviewed)) {
      changed = true;
      return [id, { value: 0, reviewed: false }] as const;
    }
    return [id, priority] as const;
  });
  return changed ? Object.fromEntries(entries) : priorities;
}