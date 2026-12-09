import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { IMPORT_CHUNK_SIZE, knownCriterionIds, schoolSchema, states } from "./model";
import {
  checkPin,
  clearSchools,
  deleteSchool,
  insertSchools,
  listAllSchools,
  listFeedback,
  listPartnerRequests,
  saveDeadline,
  saveSchoolLocation,
  saveSchoolCoordinates,
  saveSchoolWebsite,
} from "./admin.server";
import { coordinateEditSchema, manualCoordinateSchema } from "./coordinate-edit";
import { schoolWebsiteEditSchema } from "./school-website";

const pin = z.string().trim().max(20);
const importSchoolSchema = schoolSchema.superRefine((school, context) => {
  for (const field of ["id", "name", "state", "city", "type", "source"] as const) {
    if (!school[field].trim()) context.addIssue({ code: "custom", path: [field], message: "Pflichtangabe fehlt." });
  }
  if (!states.includes(school.state)) context.addIssue({ code: "custom", path: ["state"], message: "Unbekanntes Bundesland." });
  if (!["grundschule", "weiterfuehrend"].includes(school.schulstufe)) context.addIssue({ code: "custom", path: ["schulstufe"], message: "Unbekannte Schulstufe." });
  for (const [id, value] of Object.entries(school.features)) {
    if (!knownCriterionIds.has(id) || ![0, 1, 2].includes(value)) context.addIssue({ code: "custom", path: ["features", id], message: "Nur bekannte Kriterien mit 0, 1 oder 2." });
  }
});

export const adminListSchools = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ pin }).parse(d))
  .handler(async ({ data }) => {
    checkPin(data.pin);
    return listAllSchools();
  });

export const adminSaveSchoolWebsite = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const { pin: suppliedPin, ...edit } = z.object({ pin }).passthrough().parse(d);
    return { pin: suppliedPin, ...schoolWebsiteEditSchema.parse(edit) };
  })
  .handler(async ({ data: { pin: suppliedPin, ...edit } }) => {
    checkPin(suppliedPin);
    return saveSchoolWebsite(edit);
  });

export const adminImportSchools = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ pin, schools: z.array(importSchoolSchema).max(IMPORT_CHUNK_SIZE), overwrite: z.boolean().default(false) }).parse(d),
  )
  .handler(async ({ data }) => {
    checkPin(data.pin);
    return insertSchools(data.schools, data.overwrite);
  });

const pinOnly = (d: unknown) => z.object({ pin }).parse(d);
export const adminClearSchools = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ pin, state: z.enum(states as [string, ...string[]]).optional() }).parse(d),
  )
  .handler(async ({ data }) => {
    checkPin(data.pin);
    return { removed: await clearSchools(data.state) };
  });
export const adminDeleteSchool = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ pin, id: z.string().min(1).max(100) }).parse(d))
  .handler(async ({ data }) => {
    checkPin(data.pin);
    return deleteSchool(data.id);
  });
export const adminGeocode = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ pin, id: z.string().min(1).max(100) }).parse(d))
  .handler(async ({ data }) => {
    checkPin(data.pin);
    const { geocodeSchool } = await import("./geocoding.server");
    return geocodeSchool(data.id);
  });
export const adminSaveSchoolLocation = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => coordinateEditSchema.extend({ pin }).parse(d))
  .handler(async ({ data: { pin: p, ...edit } }) => {
    checkPin(p);
    return saveSchoolLocation(edit);
  });
export const adminSaveSchoolCoordinates = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => manualCoordinateSchema.extend({ pin }).parse(d))
  .handler(async ({ data }) => {
    checkPin(data.pin);
    return saveSchoolCoordinates(data.id, data.coordinates);
  });

export const adminRetrySchoolGeocode = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => coordinateEditSchema.omit({ coordinates: true }).extend({ pin }).parse(d))
  .handler(async ({ data: { pin: p, ...edit } }) => {
    checkPin(p);
    await saveSchoolLocation(edit);
    const { geocodeSchool } = await import("./geocoding.server");
    return geocodeSchool(edit.id);
  });
export const adminListFeedback = createServerFn({ method: "POST" })
  .inputValidator(pinOnly)
  .handler(async ({ data }) => {
    checkPin(data.pin);
    return listFeedback();
  });
export const adminSaveDeadline = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        pin,
        state: z.enum(states as [string, ...string[]]),
        level: z.enum(["primary", "secondary"]),
        period: z.string().trim().max(600),
        steps: z.string().trim().max(1500),
      })
      .parse(d),
  )
  .handler(async ({ data: { pin: p, ...d } }) => {
    checkPin(p);
    return saveDeadline(d);
  });
export const adminListPartnerRequests = createServerFn({ method: "POST" })
  .inputValidator(pinOnly)
  .handler(async ({ data }) => {
    checkPin(data.pin);
    return listPartnerRequests();
  });
