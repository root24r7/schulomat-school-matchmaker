import { z } from "zod";

export function publicWebsiteUrl(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password ||
      !url.hostname.includes(".") || url.hostname.endsWith(".localhost") ||
      url.hostname.endsWith(".local") || /^[\d.]+$/.test(url.hostname) || url.hostname.includes(":")) return null;
    return url.href;
  } catch { return null; }
}

export function verifiedSchoolWebsite(school: { website_url?: string | null | undefined; website_verified_url?: string | null | undefined }): string | null {
  const url = publicWebsiteUrl(school.website_url);
  return url && url === publicWebsiteUrl(school.website_verified_url) ? url : null;
}

export const schoolWebsiteEditSchema = z.object({
  id: z.string().min(1).max(100),
  expectedUrl: z.string().nullable(),
  url: z.string().trim().max(2000).refine((value) => value === "" || publicWebsiteUrl(value) !== null, "Bitte eine gültige öffentliche http-/https-Adresse eingeben."),
  confirmed: z.boolean(),
}).refine((edit) => !edit.confirmed || Boolean(edit.url), "Bitte zuerst eine Schulwebsite eingeben.");

export type SchoolWebsiteEdit = z.infer<typeof schoolWebsiteEditSchema>;

export function applySchoolWebsiteEdit<T extends { website_url: string | null }>(school: T, edit: SchoolWebsiteEdit) {
  const validated = schoolWebsiteEditSchema.parse(edit);
  if (school.website_url !== validated.expectedUrl) throw new Error("Die Website wurde inzwischen geändert. Bitte die Liste aktualisieren.");
  const url = publicWebsiteUrl(validated.url);
  return { ...school, website_url: url, website_verified_url: validated.confirmed ? url : null };
}