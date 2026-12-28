import { createServerOnlyFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { localPlaces, LOCAL_MIN_SCHOOLS, type LocalPlace } from "./local-schools";
import { deadlineFor, schoolSchema } from "./model";
import { isPublicCatalogState } from "./public-catalog";

/** Public read-only catalog client, including for the sitemap; never elevated credentials. */
export const localCatalogClient = createServerOnlyFn(() => {
  const url = import.meta.env["VITE_SUPABASE_URL"] || process.env["SUPABASE_URL"],
  key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] || process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Die Schuldaten sind gerade nicht erreichbar.");
  return createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: {
    fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key); return fetch(input, { ...init, headers });
    },
  } });
});
const locationRow = z.object({ state: z.string().nullable(), city: z.string().nullable(), stadtteil: z.string().nullable(), schulstufe: z.string().nullable() });
export async function readLocalPlaces() {
  const client = localCatalogClient();
  const rows: { state: string; city: string; stadtteil: string; schulstufe: string }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await client.from("schools").select("state:data->>state,city:data->>city,stadtteil:data->>stadtteil,schulstufe:data->>schulstufe").order("id").range(from, from + 999);
    if (error) throw new Error("Die Ortsübersicht konnte nicht geladen werden.");
    const page = z.array(locationRow).parse(data ?? []);
    rows.push(...page.map((row) => ({ state: row.state ?? "", city: row.city ?? "", stadtteil: row.stadtteil ?? "", schulstufe: row.schulstufe ?? "" })));
    if (page.length < 1000) break;
  }
  return localPlaces(rows);
}
export async function readLocalPage(place: LocalPlace, places: LocalPlace[]) {
  if (!isPublicCatalogState(place.state)) return null;
  const client = localCatalogClient();
  const schools: z.infer<typeof schoolSchema>[] = [];
  for (let from = 0; ; from += 1000) {
    let query = client.from("schools").select("id,data").in("data->>state", place.stateValues ?? [place.state]).in("data->>city", place.cityValues ?? [place.city]);
    if (place.district) query = query.in("data->>stadtteil", place.districtValues ?? [place.district]);
    const { data, error } = await query.order("id").range(from, from + 999);
    if (error) throw new Error("Die Schulen für diesen Ort konnten nicht geladen werden.");
    for (const row of data ?? []) {
      schools.push(schoolSchema.parse({ ...(typeof row.data === "object" && row.data !== null && !Array.isArray(row.data) ? row.data : {}), id: row.id }));
    }
    if (!data || data.length < 1000) break;
  }
  if (schools.length < LOCAL_MIN_SCHOOLS) return null;
  const { data: deadlines, error } = await client.from("registration_deadlines").select("state,level,period,steps").eq("state", place.state).eq("level", "secondary");
  if (error) throw new Error("Die Anmeldefristen konnten nicht geladen werden.");
  const maintained = (deadlines ?? []).map((d) => ({ ...d, level: "secondary" as const }));
  return { place, schools: schools.sort((a, b) => a.name.localeCompare(b.name, "de")),
    districts: places.filter((p) => p.state === place.state && p.city === place.city && p.district),
    deadline: place.secondaryCount ? deadlineFor(maintained, place.state, "secondary") : null };
}
