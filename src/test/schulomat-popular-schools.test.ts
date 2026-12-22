import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { read, filters, ids } = vi.hoisted(() => ({ read: vi.fn(), filters: vi.fn(), ids: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => {
    const query = {
      select: () => query,
      in: (field: string, values: string[]) => { ids(field, values); return query; },
      eq: (field: string, value: string | boolean): unknown => {
        filters(field, value);
        return field === "status" ? read() : query;
      },
    };
    return { from: () => query };
  },
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = { inputValidator: () => builder, handler: (handler: unknown) => handler };
    return builder;
  },
}));
import { getConfirmedPopularSchoolIds } from "@/lib/schulomat/functions";

describe("Confirmed popularity hint", () => {
  beforeEach(() => {
    vi.stubEnv("SUPABASE_URL", "https://catalog.invalid");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "public-test-key");
    read.mockReset(); filters.mockClear(); ids.mockClear();
  });
  afterEach(() => vi.unstubAllEnvs());

  it("reads only true, confirmed popularity entries for the visible schools", async () => {
    read.mockResolvedValue({ data: [{ school_id: "hb-gym-hermann-boese" }], error: null });
    expect(await getConfirmedPopularSchoolIds({ data: ["hb-gym-hermann-boese"] })).toEqual(["hb-gym-hermann-boese"]);
    expect(ids).toHaveBeenCalledWith("school_id", ["hb-gym-hermann-boese"]);
    expect(filters.mock.calls).toEqual([["criteria.key", "besonders_beliebt"], ["value", true], ["status", "bestaetigt"]]);
  });
  it("does not invent a popularity hint when no entries match", async () => {
    read.mockResolvedValue({ data: [], error: null });
    expect(await getConfirmedPopularSchoolIds({ data: ["other-school"] })).toEqual([]);
  });
  it("does not load school hints without visible cards", async () => {
    expect(await getConfirmedPopularSchoolIds({ data: [] })).toEqual([]);
    expect(read).not.toHaveBeenCalled();
  });
});