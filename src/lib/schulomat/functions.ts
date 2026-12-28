import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { areaAround, isVerifiedGermanLocation, locationQuerySchema, locationSearchParams, schoolSchema, states } from "./model";
import type { Database } from "@/integrations/supabase/types";
import { feedbackSubmissionSchema, missingSchoolReportSchema, partnerRequestSchema } from "./feedback";
import type { CriterionAvailability } from "./criterion-availability";
import { isPublicCatalogState, publicCatalogRows, PUBLIC_CATALOG_STATES } from "./public-catalog";

function publicClient() {
  const url = import.meta.env["VITE_SUPABASE_URL"] || process.env["SUPABASE_URL"];
  const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] || process.env["SUPABASE_PUBLISHABLE_KEY"];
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
    if (error) {
      console.error("SUPABASE FEHLER:", error);
      throw new Error("DB-Fehler: " + error.message);
    }
    try {
      return toSchools(rows);
    } catch (e) {
      console.error("SCHEMA FEHLER:", e);
      throw e;
    }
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

export const getConfirmedPopularSchoolIds = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.array(z.string().min(1).max(100)).max(8).parse(input))
  .handler(async ({ data: schoolIds }) => {
    if (schoolIds.length === 0) return [];
    const { data, error } = await publicClient()
      .from("school_criteria")
      .select("school_id,criteria!inner(key)")
      .in("school_id", schoolIds)
      .eq("criteria.key", "besonders_beliebt")
      .eq("value", true)
      .eq("status", "bestaetigt");
    if (error) throw new Error("Die Schulhinweise konnten nicht geladen werden.");
    return (data ?? []).map((row) => row.school_id);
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
