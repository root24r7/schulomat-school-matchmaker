import { z } from "zod";
import { contactFields, CONTACT_COOLDOWN_MS } from "./contact-guard";

export const REPORT_COOLDOWN_MS = CONTACT_COOLDOWN_MS;
export const feedbackSubmissionSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  message: z.string().trim().min(3).max(300),
  schoolName: z.string().trim().max(200).default(""),
  type: z.enum(["error", "suggestion"]).default("error"),
  ...contactFields,
});
export type FeedbackType = "error" | "suggestion";
export const partnerRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  message: z.string().trim().min(3).max(500),
  ...contactFields,
});
export const missingSchoolReportSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  message: z.string().trim().min(1).max(300),
  ...contactFields,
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
