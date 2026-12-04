import { beforeEach, describe, expect, it, vi } from "vitest";
import { schoolSchema } from "@/lib/schulomat/model";
const { read, update, eq, selected } = vi.hoisted(() => ({ read: vi.fn(), update: vi.fn(), eq: vi.fn(), selected: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: () => ({ select: () => ({ eq: () => ({ single: read }) }), update }) } }));
import { checkPin, saveSchoolLocation } from "@/lib/schulomat/admin.server";
const school = schoolSchema.parse({ id: "csv-school", name: "Schule", state: "Bremen", city: "Bremen", type: "Oberschule", upper: null, private: false, source: "CSV", adresse: "Schulstraße 1, 28195 Bremen", lat: 53.1, lng: 8.8 });
const edit = { id: school.id, street: "Schulstraße", houseNumber: "2", postcode: "28195", city: "Bremen", state: "Bremen" };
describe("Protected location writes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    read.mockResolvedValue({ data: { id: school.id, data: school }, error: null });
    selected.mockResolvedValue({ data: [{ id: school.id }], error: null });
    const chain = { eq, select: selected }; eq.mockReturnValue(chain); update.mockReturnValue(chain);
  });
  it("checks the server secret instead of accepting an arbitrary PIN", () => {
    vi.stubEnv("ADMIN_PIN", "test-only-secret");
    expect(() => checkPin("incorrect")).toThrow("Falsche PIN");
    expect(() => checkPin("test-only-secret")).not.toThrow();
    vi.unstubAllEnvs();
  });
  it("targets only the requested ID and compares original data to prevent concurrent overwrite", async () => {
    expect((await saveSchoolLocation(edit)).adresse).toBe("Schulstraße 2, 28195 Bremen");
    expect(eq).toHaveBeenCalledWith("id", "csv-school");
    expect(eq).toHaveBeenCalledWith("data", JSON.stringify(school));
    expect(update).toHaveBeenCalledTimes(1);
  });
  it("refuses a stale write when the school was changed by another request", async () => {
    selected.mockResolvedValue({ data: [], error: null });
    await expect(saveSchoolLocation(edit)).rejects.toThrow("inzwischen geändert");
  });
  it("never writes confirmed street coordinates", async () => {
    read.mockResolvedValue({ data: { id: school.id, data: { ...school, geocode_status: "street", geocoded_address: school.adresse } }, error: null });
    await expect(saveSchoolLocation(edit)).rejects.toThrow("geschützt");
    expect(update).not.toHaveBeenCalled();
  });
});