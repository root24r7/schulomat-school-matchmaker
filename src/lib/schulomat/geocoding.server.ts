import { schoolSchema, withinRadius } from "./model";
import {
  BACKGROUND_PAUSE_MS, NOMINATIM_PAUSE_MS, shouldGeocode, streetHit, type GeocodeResult,
} from "./geocoding";

/** All Nominatim calls share a database lease, including requests from different browsers/workers. */
export async function nominatimJson(path: "search" | "reverse", params: URLSearchParams, options: { wait?: boolean; pauseMs?: number } = {}) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const deadline = Date.now() + (options.wait ? 20000 : 0);
  let token: string | null = null;
  do {
    const { data, error } = await supabaseAdmin.rpc("claim_geocoding_request");
    if (error) throw new Error("Die Standortprüfung ist gerade nicht verfügbar.");
    token = data;
    if (token || Date.now() >= deadline) break;
    await new Promise((resolve) => setTimeout(resolve, NOMINATIM_PAUSE_MS));
  } while (!token);
  if (!token) return { busy: true as const, body: null, status: 429 };
  try {
    // The endpoint is configurable without a software update, as required by Nominatim's policy.
    const base = process.env["NOMINATIM_BASE_URL"] || "https://nominatim.openstreetmap.org";
    const response = await fetch(`${base.replace(/\/$/, "")}/${path}?${params}`, {
      headers: { "User-Agent": "Schul-O-Mat/1.0 (https://schulomat-school-matchmaker.lovable.app; school comparison)", "Accept-Language": "de" },
      signal: AbortSignal.timeout(12000),
    });
    return { busy: false as const, body: response.ok ? await response.json() as unknown : null, status: response.status };
  } finally {
    await supabaseAdmin.rpc("release_geocoding_request", {
      request_token: token, pause_ms: options.pauseMs ?? NOMINATIM_PAUSE_MS,
    });
  }
}

/** Public callers supply only an existing school ID and transient search coordinates, never an address or replacement values. */
export async function geocodeSchool(id: string, search?: { home: { lat: number; lng: number }; radiusKm: number }): Promise<GeocodeResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const read = async () => {
    const { data, error } = await supabaseAdmin.from("schools").select("id,data").eq("id", id).maybeSingle();
    if (error) throw new Error("Schuldaten konnten nicht geladen werden.");
    return data ? schoolSchema.parse({ ...(data.data as Record<string, unknown>), id: data.id }) : null;
  };
  const school = await read();
  if (!school || (search && !withinRadius(school, search.home, search.radiusKm))) return { status: "skipped", school: null };
  if (!shouldGeocode(school)) return { status: "cached", school };
  const address = school.adresse.trim();
  const params = new URLSearchParams({ format: "json", limit: "1", q: address, countrycodes: "de", addressdetails: "1" });
  try {
    const response = await nominatimJson("search", params, { pauseMs: search ? BACKGROUND_PAUSE_MS : NOMINATIM_PAUSE_MS });
    if (response.busy) return { status: "busy", school: null };
    if (response.status !== 200 || !Array.isArray(response.body)) return { status: "unavailable", school: null };
    const hit = streetHit(response.body, address);
    const { data: saved, error } = await supabaseAdmin.rpc("save_school_geocoding", {
      school_id: id, school_address: address, latitude: hit?.lat ?? 0, longitude: hit?.lng ?? 0, matched: Boolean(hit),
    });
    if (error) throw new Error("Die Schulkoordinaten konnten nicht gespeichert werden.");
    if (!saved) return { status: "skipped", school: null };
    return { status: hit ? "updated" : "not_found", school: await read() };
  } catch {
    return { status: "unavailable", school: null };
  }
}