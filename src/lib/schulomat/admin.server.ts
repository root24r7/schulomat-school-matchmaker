import { schoolSchema, type School } from "./model";
import { importConflicts, mergeImportedSchool } from "./geocoding";
import { applyCoordinateEdit, applyManualCoordinates, type CoordinateEdit } from "./coordinate-edit";
import { applySchoolWebsiteEdit, type SchoolWebsiteEdit } from "./school-website";

// The PIN is checked only on the server; it never reaches the browser bundle.
// Stored as the ADMIN_PIN secret, never in source.
export function checkPin(pin: string) {
  const expected = process.env["ADMIN_PIN"];
  if (!expected || pin !== expected) throw new Error("Falsche PIN.");
}

export async function listAllSchools(): Promise<School[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // The Data API caps each response at 1000 rows, so page through large catalogs.
  const rows: { id: string; data: unknown }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabaseAdmin.from("schools").select("id,data").order("id").range(from, from + 999);
    if (error) throw new Error("Schuldaten konnten nicht geladen werden.");
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return rows.map((row) => schoolSchema.parse({ ...(row.data as Record<string, unknown>), id: row.id }));
}

/** Saves one chunk by schul_id: new ids are created and empty fields filled; a row that would change a stored value is skipped and reported unless `overwrite` approves it. */
export async function insertSchools(schools: School[], overwrite = false) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const unique = [...new Map(schools.map((s) => [s.id, s])).values()];
  const { data: found, error: readError } = await supabaseAdmin
    .from("schools")
    .select("id,data")
    .in("id", unique.map((s) => s.id));
  if (readError) throw new Error("Schuldaten konnten nicht geladen werden.");
  const existing = new Map(
    (found ?? []).map((row) => [row.id, schoolSchema.parse({ ...(row.data as Record<string, unknown>), id: row.id })]),
  );
  const blocked: { name: string; conflicts: string[] }[] = [];
  const rows = unique.flatMap((s) => {
    const stored = existing.get(s.id);
    const conflicts = stored && !overwrite ? importConflicts(stored, s) : [];
    if (conflicts.length) {
      blocked.push({ name: s.name, conflicts });
      return [];
    }
    const { id, csv_fields: _csvFields, ...data } = stored ? mergeImportedSchool(stored, s) : s;
    return [{ id, data }];
  });
  if (rows.length) {
    const { error } = await supabaseAdmin.from("schools").upsert(rows, { onConflict: "id" });
    if (error) throw new Error("Speichern fehlgeschlagen.");
  }
  return { added: unique.length - existing.size, updated: existing.size - blocked.length, blocked };
}

export async function clearSchools(state?: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const query = supabaseAdmin.from("schools").delete({ count: "exact" });
  const { error, count } = await (state ? query.eq("data->>state", state) : query.neq("id", ""));
  if (error) throw new Error("Löschen fehlgeschlagen.");
  return count ?? 0;
}

export async function deleteSchool(id: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error, count } = await supabaseAdmin.from("schools").delete({ count: "exact" }).eq("id", id);
  if (error) throw new Error("Löschen fehlgeschlagen.");
  if (count !== 1) throw new Error("Die Schule wurde nicht gefunden.");
  return { removed: 1 };
}

export async function listFeedback() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("feedback")
    .select("id,created_at,message,school_name")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error("Meldungen konnten nicht geladen werden.");
  return data ?? [];
}

export async function listPartnerRequests() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("partner_requests")
    .select("id,created_at,email,message")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error("Anfragen konnten nicht geladen werden.");
  return data ?? [];
}

export async function saveSchoolLocation(edit: CoordinateEdit) {
  return updateSchoolLocation(edit.id, (school) => applyCoordinateEdit(school, edit));
}

export async function saveSchoolWebsite(edit: SchoolWebsiteEdit) {
  return updateSchoolLocation(edit.id, (school) => applySchoolWebsiteEdit(school, edit));
}

export async function saveSchoolCoordinates(id: string, coordinates: { lat: number; lng: number }) {
  return updateSchoolLocation(id, (school) => applyManualCoordinates(school, coordinates));
}

async function updateSchoolLocation(schoolId: string, transform: (school: School) => School) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: row, error } = await supabaseAdmin.from("schools").select("id,data").eq("id", schoolId).single();
  if (error || !row) throw new Error("Die Schule konnte nicht geladen werden.");
  const school = schoolSchema.parse({ ...(row.data as Record<string, unknown>), id: row.id });
  const updated = transform(school);
  const { id, ...data } = updated;
  // Compare-and-swap: a concurrent geocoding/import must never be overwritten.
  const saved = await supabaseAdmin.from("schools").update({ data }).eq("id", id).eq("data", JSON.stringify(row.data)).select("id");
  if (saved.error || saved.data?.length !== 1) throw new Error("Die Schuldaten wurden inzwischen geändert. Bitte die Liste aktualisieren.");
  return updated;
}

export async function saveDeadline(d: { state: string; level: string; period: string; steps: string }) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin
    .from("registration_deadlines")
    .upsert({ ...d, updated_at: new Date().toISOString() });
  if (error) throw new Error("Frist konnte nicht gespeichert werden.");
  return { ok: true };
}
