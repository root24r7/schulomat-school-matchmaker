import { schoolSchema, type School } from "./model";
import { mergeImportedSchool } from "./geocoding";

// The PIN is checked only on the server; it never reaches the browser bundle.
const ADMIN_PIN = "28197";

export function checkPin(pin: string) {
  if (pin !== ADMIN_PIN) throw new Error("Falsche PIN.");
}

export async function listAllSchools(): Promise<School[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("schools").select("id,data").order("id");
  if (error) throw new Error("Schuldaten konnten nicht geladen werden.");
  return (data ?? []).map((row) =>
    schoolSchema.parse({ ...(row.data as Record<string, unknown>), id: row.id }),
  );
}

/** Inserts new schools; for existing ids, only filled-in values overwrite stored ones. */
export async function insertSchools(schools: School[]) {
  const existing = new Map((await listAllSchools()).map((s) => [s.id, s]));
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const fresh = schools.filter((s) => !existing.has(s.id));
  let updated = 0;
  for (const s of schools.filter((x) => existing.has(x.id))) {
    const stored = existing.get(s.id);
    if (!stored) continue;
    const { id, ...data } = mergeImportedSchool(stored, s);
    const { error } = await supabaseAdmin.from("schools").update({ data }).eq("id", id);
    if (error) throw new Error("Aktualisieren fehlgeschlagen.");
    updated++;
  }
  if (fresh.length) {
    const { error } = await supabaseAdmin
      .from("schools")
      .insert(fresh.map(({ id, ...data }) => ({ id, data })));
    if (error) throw new Error("Speichern fehlgeschlagen.");
  }
  return { added: fresh.length, updated };
}

export async function clearSchools() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error, count } = await supabaseAdmin
    .from("schools")
    .delete({ count: "exact" })
    .neq("id", "");
  if (error) throw new Error("Löschen fehlgeschlagen.");
  return count ?? 0;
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

export async function saveDeadline(d: { state: string; level: string; period: string; steps: string }) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin
    .from("registration_deadlines")
    .upsert({ ...d, updated_at: new Date().toISOString() });
  if (error) throw new Error("Frist konnte nicht gespeichert werden.");
  return { ok: true };
}
