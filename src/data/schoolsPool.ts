// Central school pool structure: every school is sorted into one of the 16 states.
// The rows themselves live in Lovable Cloud and arrive via CSV import (column "state"),
// so new official school lists are filed automatically without touching app code.
import { states, type School } from "@/lib/schulomat/model";

export type Bundesland = (typeof states)[number];
export const bundeslaender = states as readonly string[];

export function groupByBundesland(schools: School[]) {
  const pool = Object.fromEntries(bundeslaender.map((s) => [s, [] as School[]]));
  for (const school of schools) pool[school.state]?.push(school);
  return pool as Record<string, School[]>;
}
