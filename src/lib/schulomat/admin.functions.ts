import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { schoolSchema } from "./model";
import {
  checkPin,
  clearSchools,
  geocodeMissing,
  insertSchools,
  listAllSchools,
  listFeedback,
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
    z.object({ pin, schools: z.array(schoolSchema).max(2000) }).parse(d),
  )
  .handler(async ({ data }) => {
    checkPin(data.pin);
    return insertSchools(data.schools);
  });

const pinOnly = (d: unknown) => z.object({ pin }).parse(d);
export const adminClearSchools = createServerFn({ method: "POST" })
  .inputValidator(pinOnly)
  .handler(async ({ data }) => {
    checkPin(data.pin);
    return { removed: await clearSchools() };
  });
export const adminGeocode = createServerFn({ method: "POST" })
  .inputValidator(pinOnly)
  .handler(async ({ data }) => {
    checkPin(data.pin);
    return geocodeMissing();
  });
export const adminListFeedback = createServerFn({ method: "POST" })
  .inputValidator(pinOnly)
  .handler(async ({ data }) => {
    checkPin(data.pin);
    return listFeedback();
  });
