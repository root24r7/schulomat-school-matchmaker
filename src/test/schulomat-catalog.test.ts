import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { csvToSchools, selectSchools } from "@/lib/schulomat/model";

const { order } = vi.hoisted(() => ({ order: vi.fn() }));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: (table: string) => {
      if (table !== "schools") throw new Error("Unexpected table");
      return { select: () => ({ in: () => ({ order: () => ({ range: order }) }) }) };
    },
  }),
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = {
      inputValidator: () => builder,
      handler: (handler: unknown) => handler,
    };
    return builder;
  },
}));

import { getSchools } from "@/lib/schulomat/functions";

describe("CSV-only school catalog", () => {
  afterEach(() => vi.unstubAllEnvs());

  beforeEach(() => {
    vi.stubEnv("SUPABASE_URL", "https://catalog.invalid");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "public-test-key");
    order.mockReset();
  });

  it("returns zero schools for an empty catalog, without a demo fallback", async () => {
    order.mockResolvedValue({ data: [], error: null });
    const schools = await getSchools();
    expect(schools).toEqual([]);
    expect(selectSchools(schools, schools, ["missing-import-1", "missing-import-2"]).all).toEqual([]);
  });

  it("returns only the school imported from CSV", async () => {
    const result = csvToSchools(
      "schul_id;name;state;city;type;source\nimport-1;Importierte Schule;Bremen;Bremen;Oberschule;CSV",
      [],
    );
    expect(result.errors).toEqual([]);
    expect(result.schools).toHaveLength(1);
    order.mockResolvedValue({
      data: result.schools.map(({ id, ...data }) => ({ id, data })),
      error: null,
    });
    const schools = await getSchools();
    expect(schools.map((school) => school.id)).toEqual(["import-1"]);
    expect(schools[0]?.name).toBe("Importierte Schule");
  });

  it("does not substitute test schools when catalog access fails", async () => {
    order.mockResolvedValue({ data: null, error: { message: "Unavailable" } });
    await expect(getSchools()).rejects.toThrow("Die Schuldaten konnten nicht geladen werden.");
  });
});