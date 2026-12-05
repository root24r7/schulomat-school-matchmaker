import { criteriaFor, type Level, type Priorities } from "./model";

export type CriterionAvailability = { state: string; level: Level; criterion: string; entries: number };

/** State-wide evidence, not just schools inside the current distance radius. Explicit zero counts as data. */
export function availableCriterionIds(rows: CriterionAvailability[], state: string | null, level: Level): Set<string> {
  const known = new Set(criteriaFor(level).map(({ id }) => id));
  return new Set(rows.filter(row => row.state === state && row.level === level && row.entries > 0 && known.has(row.criterion)).map(row => row.criterion));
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