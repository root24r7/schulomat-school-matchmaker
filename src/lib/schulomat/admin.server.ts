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

/** Inserts new schools; for existing ids, only filled-in values overwrite stored ones. */
export async function insertSchools(schools: School[]) {
  const existing = new Map((await listAllSchools()).map((s) => [s.id, s]));
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const fresh = schools.filter((s) => !existing.has(s.id));
  let updated = 0;
  for (const s of schools.filter((x) => existing.has(x.id))) {
    const filled = Object.fromEntries(
      Object.entries(s).filter(
        ([, v]) =>
          v !== null &&
          v !== "" &&
          !(typeof v === "object" && !Array.isArray(v) && !Object.keys(v).length),
      ),
    );
    const { id, ...data } = { ...existing.get(s.id)!, ...filled };
    const { error } = await supabaseAdmin.from("schools").update({ data }).eq("id", id);
    if (!error) updated++;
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

/** Fills missing coordinates via Nominatim, max. 1 request per second (service policy). */
export async function geocodeMissing(limit = 15) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const missing = (await listAllSchools()).filter((s) => s.lat === null || s.lng === null);
  let done = 0;
  for (const s of missing.slice(0, limit)) {
    const params = new URLSearchParams({
      q: `${s.name}, ${s.city}`,
      format: "jsonv2",
      countrycodes: "de",
      limit: "1",
    });
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
      headers: { "User-Agent": "Schul-O-Mat/1.0 (Schulvergleich)", "Accept-Language": "de" },
      signal: AbortSignal.timeout(10000),
    }).catch(() => null);
    const hit = res?.ok ? ((await res.json()) as { lat: string; lon: string }[])[0] : undefined;
    if (hit) {
      const { id, ...data } = { ...s, lat: Number(hit.lat), lng: Number(hit.lon) };
      await supabaseAdmin.from("schools").update({ data }).eq("id", id);
      done++;
    }
    await new Promise((r) => setTimeout(r, 1100));
  }
  return { done, remaining: missing.length - done };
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
