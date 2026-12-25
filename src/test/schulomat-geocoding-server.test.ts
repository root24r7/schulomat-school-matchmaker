import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { schoolSchema } from "@/lib/schulomat/model";

const { rpc, read } = vi.hoisted(() => ({ rpc: vi.fn(), read: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { rpc, from: () => ({ select: () => ({ eq: () => ({ maybeSingle: read }) }) }) },
}));
import { geocodeSchool, nominatimJson } from "@/lib/schulomat/geocoding.server";

const address = "Schulstraße 12, 28870 Ottersberg";
const data = schoolSchema.parse({ id: "csv-1", name: "Importierte Schule", state: "Niedersachsen", city: "Ottersberg", type: "Oberschule", upper: null, private: false, source: "CSV", adresse: address, lat: 53.1, lng: 9.15 });

describe("Server school geocoding", () => {
  beforeEach(() => {
    rpc.mockReset(); read.mockReset();
    read.mockResolvedValue({ data: { id: data.id, data }, error: null });
    rpc.mockImplementation(async (name: string) => ({ data: name === "claim_geocoding_request" ? "lease-token" : true, error: null }));
  });
  afterEach(() => vi.unstubAllGlobals());
  it("does not call Nominatim without a global request lease", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
    expect((await nominatimJson("search", new URLSearchParams())).busy).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("persists only server-validated street coordinates and releases with the requested pause", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify([{ lat: "53.101234", lon: "9.151234", address: { country_code: "de", road: "Schulstraße", house_number: "12", postcode: "28870" } }])));
    vi.stubGlobal("fetch", fetch);
    expect((await geocodeSchool("csv-1")).status).toBe("updated");
    expect(rpc).toHaveBeenCalledWith("save_school_geocoding", { school_id: "csv-1", school_address: address, latitude: 53.101234, longitude: 9.151234, matched: true });
    expect(rpc).toHaveBeenCalledWith("release_geocoding_request", { request_token: "lease-token", pause_ms: 1100 });
    const url = new URL(String(fetch.mock.calls[0]?.[0]));
    expect(url.searchParams.get("q")).toBe(address);
    expect(url.searchParams.get("limit")).toBe("1");
    expect(url.searchParams.get("format")).toBe("json");
  });
  it("never queries or mutates an out-of-radius school through the public fallback", async () => {
    const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
    expect((await geocodeSchool("csv-1", { home: { lat: 52.1, lng: 9.15 }, radiusKm: 3 })).status).toBe("skipped");
    expect(rpc).not.toHaveBeenCalled(); expect(fetch).not.toHaveBeenCalled();
  });
  it("does not store household coordinates in a background correction", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("[]")));
    await geocodeSchool("csv-1", { home: { lat: 53.1, lng: 9.15 }, radiusKm: 3 });
    expect(rpc).toHaveBeenCalledWith("release_geocoding_request", { request_token: "lease-token", pause_ms: 15000 });
    expect(rpc).toHaveBeenCalledWith("save_school_geocoding", { school_id: "csv-1", school_address: address, latitude: 0, longitude: 0, matched: false });
  });
  it("releases the request lease even when the provider fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Offline")));
    expect((await geocodeSchool("csv-1")).status).toBe("unavailable");
    expect(rpc).toHaveBeenCalledWith("release_geocoding_request", { request_token: "lease-token", pause_ms: 1100 });
    expect(rpc.mock.calls.some((call) => call[0] === "save_school_geocoding")).toBe(false);
  });
  it("uses cached exact results without an outbound request", async () => {
    read.mockResolvedValue({ data: { id: data.id, data: { ...data, geocode_status: "street", geocoded_address: address } }, error: null });
    const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
    expect((await geocodeSchool("csv-1")).status).toBe("cached");
    expect(fetch).not.toHaveBeenCalled(); expect(rpc).not.toHaveBeenCalled();
  });
  it("keeps old no-hit results cached on the public search path without another lookup", async () => {
    read.mockResolvedValue({ data: { id: data.id, data: { ...data, geocode_status: "not_found", geocoded_address: address, geocode_checked_at: "2020-01-01T00:00:00Z" } }, error: null });
    const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
    expect((await geocodeSchool(data.id, { home: { lat: 53.1, lng: 9.15 }, radiusKm: 3 })).status).toBe("cached");
    expect(fetch).not.toHaveBeenCalled(); expect(rpc).not.toHaveBeenCalled();
  });
});