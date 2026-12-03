import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { IMPORT_CHUNK_SIZE, schoolSchema, states } from "./model";
import {
  checkPin,
  clearSchools,
  insertSchools,
  listAllSchools,
  listFeedback,
  saveDeadline,
} from "./admin.server";

const pin = z.string().trim().max(20);

export const adminListSchools = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ pin }).parse(d))
  .handler(async ({ data }) => {
    checkPin(data.pin);
    return listAllSchools();
  });

export const adminImportSchools = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ pin, schools: z.array(schoolSchema).max(IMPORT_CHUNK_SIZE) }).parse(d),
  )
  .handler(async ({ data }) => {
    checkPin(data.pin);
    return insertSchools(data.schools);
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
export const adminGeocode = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ pin, id: z.string().min(1).max(100) }).parse(d))
  .handler(async ({ data }) => {
    checkPin(data.pin);
    const { geocodeSchool } = await import("./geocoding.server");
    return geocodeSchool(data.id);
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
