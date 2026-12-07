import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { areaAround, isVerifiedGermanLocation, locationQuerySchema, locationSearchParams, schoolSchema, states } from "./model";
import type { Database } from "@/integrations/supabase/types";
import { feedbackSubmissionSchema, missingSchoolReportSchema, partnerRequestSchema } from "./feedback";
import type { CriterionAvailability } from "./criterion-availability";
import { isPublicCatalogState, publicCatalogRows, PUBLIC_CATALOG_STATES } from "./public-catalog";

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
      .in("data->>state", PUBLIC_CATALOG_STATES)
      .order("id")
      .range(from, from + 999);
    if (error) throw new Error("Die Schuldaten konnten nicht geladen werden.");
    data.push(...(page ?? []));
    if (!page || page.length < 1000) break;
  }
  return toSchools(data);
});

function toSchools(rows: { id: string; data: unknown }[] | null) {
  return publicCatalogRows((rows ?? []).map((row) =>
    schoolSchema.parse({
      ...(typeof row.data === "object" && row.data !== null && !Array.isArray(row.data)
        ? row.data
        : {}),
      id: row.id,
    }),
  ));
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
  return publicCatalogRows((data ?? []).map((r) => ({ state: r.state ?? "", schools: Number(r.schools) })));
});

export const getCriterionAvailability = createServerFn({ method: "GET" }).handler(async (): Promise<CriterionAvailability[]> => {
  const { data, error } = await publicClient().rpc("catalog_criterion_availability");
  if (error) throw new Error("Die verfügbaren Kriterien konnten nicht geladen werden.");
  return publicCatalogRows((data ?? []).map(row => ({ state: row.state, level: row.level === "primary" ? "primary" as const : "secondary" as const, criterion: row.criterion, entries: Number(row.entries) })));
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
    if (!isPublicCatalogState(data.state)) return [];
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
  return publicCatalogRows((data ?? []).map((d) => ({
    ...d,
    level: d.level === "primary" ? ("primary" as const) : ("secondary" as const),
  })));
});

const nominatimResultSchema = z.object({
  place_id: z.number(),
  display_name: z.string(),
  addresstype: z.string().optional(),
  lat: z.string().refine((value) => Number.isFinite(Number(value)) && Number(value) >= 47 && Number(value) <= 56),
  lon: z.string().refine((value) => Number.isFinite(Number(value)) && Number(value) >= 5 && Number(value) <= 16),
  address: z.object({
    country_code: z.string().optional(),
    road: z.string().optional(),
    house_number: z.string().optional(),
    postcode: z.string().optional(),
    city: z.string().optional(),
    suburb: z.string().trim().max(200).optional(),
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
    locationQuerySchema.parse(input),
  )
  .handler(async ({ data }) => {
    const params = locationSearchParams(data.query);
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
      .filter(isVerifiedGermanLocation);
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
    return isVerifiedGermanLocation(mapped) ? mapped : null;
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

export const submitMissingSchool = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => missingSchoolReportSchema.parse(input))
  .handler(async ({ data }) => {
    const { saveMissingSchoolReport } = await import("./missing-school.server");
    return saveMissingSchoolReport(data);
  });

export const submitFeedback = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => feedbackSubmissionSchema.parse(input))
  .handler(async ({ data }) => {
    const { saveFeedbackReport } = await import("./feedback.server");
    return saveFeedbackReport(data);
  });

export const submitPartnerRequest = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => partnerRequestSchema.parse(input))
  .handler(async ({ data }) => {
    const { assertContactCooldown, validateContactSubmission } = await import("./contact-guard.server");
    if (!await validateContactSubmission(data)) return { ok: true };
    await assertContactCooldown(data.email);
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
    } catch {
      // The stored request remains available in the admin if email delivery is temporarily unavailable.
      console.error("Partner request email could not be sent.");
      return { ok: true, emailSent: false };
    }
  });
