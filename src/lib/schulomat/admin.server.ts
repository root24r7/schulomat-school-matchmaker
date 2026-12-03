import { schoolSchema, type School } from "./model";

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

export async function insertSchools(schools: School[]) {
  const existing = await listAllSchools();
  const ids = new Set(existing.map((s) => s.id));
  const fresh = schools.filter((s) => !ids.has(s.id));
  if (!fresh.length) return 0;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin
    .from("schools")
    .insert(fresh.map(({ id, ...data }) => ({ id, data })));
  if (error) throw new Error("Speichern fehlgeschlagen.");
  return fresh.length;
}
