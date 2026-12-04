import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { areaAround, isVerifiedGermanAddress, schoolSchema, states } from "./model";
import type { Database } from "@/integrations/supabase/types";

function publicClient() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key)
    throw new Error(
      "Die Schuldaten sind gerade nicht erreichbar. Bitte versuche es später erneut.",
    );
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`)
          headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

export const getSchools = createServerFn({ method: "GET" }).handler(async () => {
  const client = publicClient();
  // The Data API returns at most 1000 rows per request, so read the catalog page by page.
  const data: { id: string; data: unknown }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data: page, error } = await client
      .from("schools")
      .select("id,data")
      .order("id")
      .range(from, from + 999);
    if (error) throw new Error("Die Schuldaten konnten nicht geladen werden.");
    data.push(...(page ?? []));
    if (!page || page.length < 1000) break;
  }
  return (data ?? []).map((row) =>
    schoolSchema.parse({
      ...(typeof row.data === "object" && row.data !== null && !Array.isArray(row.data)
        ? row.data
        : {}),
      id: row.id,
    }),
  );
});

function toSchools(rows: { id: string; data: unknown }[] | null) {
  return (rows ?? []).map((row) =>
    schoolSchema.parse({
      ...(typeof row.data === "object" && row.data !== null && !Array.isArray(row.data)
        ? row.data
        : {}),
      id: row.id,
    }),
  );
}

/** Only the region around the confirmed home address is loaded, never the whole catalog. */
export const getSchoolsInArea = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) =>
    z.object({ lat: z.number().min(47).max(56), lng: z.number().min(5).max(16) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { data: rows, error } = await publicClient().rpc("schools_in_area", areaAround(data));
    if (error) throw new Error("Die Schuldaten konnten nicht geladen werden.");
    return toSchools(rows);
  });

export const getCatalogStates = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await publicClient().rpc("catalog_state_counts");
  if (error) return [];
  return (data ?? []).map((r) => ({ state: r.state ?? "", schools: Number(r.schools) }));
});

export const searchSchoolsByName = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) =>
    z
      .object({
        state: z.enum(states as [string, ...string[]]),
        query: z.string().trim().min(2).max(80),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { data: rows, error } = await publicClient().rpc("search_schools_by_name", {
      _state: data.state,
      _query: data.query,
    });
    if (error) return [];
    return toSchools(rows);
  });

export const getDeadlines = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await publicClient()
    .from("registration_deadlines")
    .select("state,level,period,steps")
    .order("state");
  if (error) return [];
  return (data ?? []).map((d) => ({
    ...d,
    level: d.level === "primary" ? ("primary" as const) : ("secondary" as const),
  }));
});

const nominatimResultSchema = z.object({
  place_id: z.number(),
  display_name: z.string(),
  lat: z.string(),
  lon: z.string(),
  address: z.object({
    country_code: z.string().optional(),
    road: z.string().optional(),
    house_number: z.string().optional(),
    postcode: z.string().optional(),
    city: z.string().optional(),
    town: z.string().optional(),
    village: z.string().optional(),
    municipality: z.string().optional(),
    state: z.string().optional(),
    "ISO3166-2-lvl4": z.string().optional(),
  }),
});

// Nominatim's public service does not allow autocomplete: search only on explicit submission.
export const searchAddress = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ query: z.string().trim().min(5).max(250) }).parse(input),
  )
  .handler(async ({ data }) => {
    const params = new URLSearchParams({
      q: data.query,
      format: "jsonv2",
      countrycodes: "de",
      addressdetails: "1",
      limit: "5",
    });
    const { nominatimJson } = await import("./geocoding.server");
    const response = await nominatimJson("search", params, { wait: true });
    if (response.status !== 200)
      throw new Error(
        `Adresssuche gerade nicht verfügbar (${response.status}). Bitte später erneut versuchen.`,
      );
    return z
      .array(nominatimResultSchema)
      .parse(response.body)
      .map(({ address, ...result }) => ({ ...result, addressdetails: address }))
      .filter(isVerifiedGermanAddress);
  });
export type AddressResult = Awaited<ReturnType<typeof searchAddress>>[number];

// Reverse geocoding happens only after an explicit click on “Use my location”.
export const reverseAddress = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ lat: z.number().min(47).max(56), lon: z.number().min(5).max(16) }).parse(input),
  )
  .handler(async ({ data }) => {
    const params = new URLSearchParams({
      lat: String(data.lat),
      lon: String(data.lon),
      format: "jsonv2",
      addressdetails: "1",
      zoom: "18",
    });
    const { nominatimJson } = await import("./geocoding.server");
    const response = await nominatimJson("reverse", params, { wait: true });
    if (response.status !== 200)
      throw new Error("Der Standort konnte gerade nicht geprüft werden.");
    const parsed = nominatimResultSchema.safeParse(response.body);
    if (!parsed.success) return null;
    const { address, ...result } = parsed.data;
    const mapped = { ...result, addressdetails: address };
    return isVerifiedGermanAddress(mapped) ? mapped : null;
  });
export const nearestStop = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({ lat: z.coerce.number().min(47).max(56), lon: z.coerce.number().min(5).max(16) })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const query = `[out:json][timeout:15];(nwr["highway"="bus_stop"](around:500,${data.lat},${data.lon});nwr["railway"="station"](around:500,${data.lat},${data.lon});nwr["railway"="tram_stop"](around:500,${data.lat},${data.lon}););out center;`;
    const response = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: {
        "User-Agent": "Schulomat/1.0 (school comparison)",
        Accept: "application/json",
      },
      body: new URLSearchParams({ data: query }),
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error("Die Haltestellensuche ist gerade nicht verfügbar.");
    const body = z
      .object({
        elements: z.array(
          z.object({
            lat: z.number().optional(),
            lon: z.number().optional(),
            center: z.object({ lat: z.number(), lon: z.number() }).optional(),
            tags: z.record(z.string(), z.string()).optional(),
          }),
        ),
      })
      .parse(await response.json());
    const stops = body.elements
      .flatMap((e) => {
        const lat = e.lat ?? e.center?.lat;
        const lon = e.lon ?? e.center?.lon;
        const name = e.tags?.["name"];
        if (lat === undefined || lon === undefined || !name) return [];
        const radians = Math.PI / 180;
        const a =
          Math.sin(((lat - data.lat) * radians) / 2) ** 2 +
          Math.cos(data.lat * radians) *
            Math.cos(lat * radians) *
            Math.sin(((lon - data.lon) * radians) / 2) ** 2;
        return [
          { name, distance: Math.round(6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))) },
        ];
      })
      .sort((a, b) => a.distance - b.distance);
    return stops[0] ?? null;
  });

export const calculateRoutes = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        lat: z.number().min(47).max(56),
        lng: z.number().min(5).max(16),
        schools: z
          .array(z.object({ id: z.string().max(100), lat: z.number(), lng: z.number() }))
          .max(100),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { computeRoutes } = await import("./routes.server");
    return computeRoutes({ lat: data.lat, lng: data.lng }, data.schools);
  });

export const refineSchoolCoordinates = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().min(1).max(100),
        home: z.object({ lat: z.number().min(47).max(56), lng: z.number().min(5).max(16) }),
        radiusKm: z.number().min(1).max(30),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { geocodeSchool } = await import("./geocoding.server");
    return geocodeSchool(data.id, { home: data.home, radiusKm: data.radiusKm });
  });

export const submitFeedback = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        message: z.string().trim().min(3).max(300),
        schoolId: z.string().max(100).nullable(),
        schoolName: z.string().max(200).nullable(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("feedback")
      .insert({ message: data.message, school_id: data.schoolId, school_name: data.schoolName });
    if (error) throw new Error("Die Meldung konnte nicht gespeichert werden.");
    return { ok: true };
  });

export const submitPartnerRequest = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        email: z.string().trim().email().max(254),
        message: z.string().trim().min(3).max(500),
        website: z.string().max(200).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    // Honeypot: bots fill the hidden field; pretend success and store nothing.
    if (data.website) return { ok: true };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: saved, error } = await supabaseAdmin
      .from("partner_requests")
      .insert({ email: data.email, message: data.message })
      .select("id")
      .single();
    if (error) throw new Error("Die Anfrage konnte nicht gespeichert werden.");
    const recipient = process.env["PARTNER_CONTACT_EMAIL"];
    if (!recipient) return { ok: true, emailSent: false };
    try {
      const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
      const result = await sendTemplateEmail("partner-request", recipient, {
        templateData: { senderEmail: data.email, message: data.message },
        idempotencyKey: `partner-request-${saved.id}`,
        replyTo: data.email,
      });
      return { ok: true, emailSent: result.sent };
    } catch (error) {
      // The stored request remains available in the admin if email delivery is temporarily unavailable.
      console.error("Partner request email could not be sent", error);
      return { ok: true, emailSent: false };
    }
  });
