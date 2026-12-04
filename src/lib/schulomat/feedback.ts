import { z } from "zod";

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
