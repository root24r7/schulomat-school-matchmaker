import { z } from "zod";

export const REPORT_COOLDOWN_MS = 30_000;
export const missingSchoolReportSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  message: z.string().trim().min(1).max(300),
  website: z.string().max(200).default(""),
});
export function reportCooldownActive(lastSentAt: number, now: number) {
  return now - lastSentAt < REPORT_COOLDOWN_MS;
}

/** Missing-school reports enter feedback, never the public catalog. */
export const missingSchoolSchema = z.object({
  name: z.string().trim().min(1).max(140),
  city: z.string().trim().min(1).max(80),
  note: z.string().trim().max(300),
}).transform(({ name, city, note }) => ({
  schoolId: null,
  schoolName: name,
  message: `Fehlende Schule: ${name}\nOrt: ${city}${note ? `\n${note}` : ""}`,
})).refine((report) => report.message.length <= 300);
