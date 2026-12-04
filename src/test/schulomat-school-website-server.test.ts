import { beforeEach, describe, expect, it, vi } from "vitest";
import { schoolSchema } from "@/lib/schulomat/model";
const { read, update, eq, selected } = vi.hoisted(() => ({ read: vi.fn(), update: vi.fn(), eq: vi.fn(), selected: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: () => ({ select: () => ({ eq: () => ({ single: read }) }), update }) } }));
import { saveSchoolWebsite } from "@/lib/schulomat/admin.server";
const url = "https://johannis.kshb.de/";
const school = schoolSchema.parse({ id: "test", name: "St.-Johannis-Schule", state: "Bremen", city: "Bremen", type: "Gymnasium", source: "CSV", upper: true, private: true, website_url: url });
const edit = { id: school.id, expectedUrl: url, url, confirmed: true };
describe("School website writes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    read.mockResolvedValue({ data: { id: school.id, data: school }, error: null });
    selected.mockResolvedValue({ data: [{ id: school.id }], error: null });
    const chain = { eq, select: selected }; eq.mockReturnValue(chain); update.mockReturnValue(chain);
  });
  it("targets only the requested school and compares its original data", async () => {
    const saved = await saveSchoolWebsite(edit);
    expect(saved.website_verified_url).toBe(url);
    expect(eq).toHaveBeenCalledWith("id", "test");
    expect(eq).toHaveBeenCalledWith("data", JSON.stringify(school));
    expect(update).toHaveBeenCalledTimes(1);
  });
  it("rejects concurrent writes", async () => {
    selected.mockResolvedValue({ data: [], error: null });
    await expect(saveSchoolWebsite(edit)).rejects.toThrow("inzwischen geändert");
  });
  it("does not write when the current URL differs from the reviewed URL", async () => {
    await expect(saveSchoolWebsite({ ...edit, expectedUrl: "https://old-school.de/" })).rejects.toThrow("inzwischen geändert");
    expect(update).not.toHaveBeenCalled();
  });
});