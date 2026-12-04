import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { defaultFilters, schoolSchema } from "@/lib/schulomat/model";
const { routes } = vi.hoisted(() => ({ routes: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => routes }));
vi.mock("@/lib/schulomat/functions", () => ({ calculateRoutes: vi.fn() }));
import { useRadiusSearch } from "@/hooks/use-radius-search";
const home = { lat: 53, lng: 9 };
const filters = { ...defaultFilters, modes: ["transit" as const] };
const mk = (id: string, km: number) => schoolSchema.parse({ id, name: id, state: "Niedersachsen", city: "Ort", type: "Oberschule", upper: true, private: false, source: "Test only", lat: 53 + km / 111.195, lng: 9 });
beforeEach(() => { routes.mockReset(); });
describe("Bedarfsgerechte Routen und Erweiterung", () => {
  it("routes the selected radius first and never requests outer schools when an inner school matches", async () => {
    routes.mockImplementation(async ({ data }: { data: { schools: { id: string }[] } }) => ({ times: Object.fromEntries(data.schools.map((s) => [s.id, { transit: 20 }])), failed: false }));
    const rows = [mk("inside", 10), mk("outer", 25)];
    const { result } = renderHook(() => useRadiusSearch(rows, home, filters, false));
    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(result.current.radius).toBe(20);
    expect(routes).toHaveBeenCalledTimes(1);
    expect(routes.mock.calls[0]?.[0].data.schools.map((s: { id: string }) => s.id)).toEqual(["inside"]);
  });
  it("expands only after inner route results fail eligibility; stays pending until the outer request finishes", async () => {
    let finish: ((value: { times: Record<string, Record<string, number>>; failed: boolean }) => void) | undefined;
    routes.mockResolvedValueOnce({ times: { inside: { transit: 35 } }, failed: false });
    routes.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    const rows = [mk("inside", 10), mk("outer", 25)];
    const { result } = renderHook(() => useRadiusSearch(rows, home, filters, false));
    await waitFor(() => expect(routes).toHaveBeenCalledTimes(2));
    expect(result.current.pending).toBe(true);
    if (!finish) throw new Error("Missing outer request");
    await act(async () => finish?.({ times: { outer: { transit: 20 } }, failed: false }));
    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(result.current.radius).toBe(30);
    expect(result.current.times["inside"]).toEqual({ transit: 35 });
    expect(result.current.times["outer"]).toEqual({ transit: 20 });
  });
  it("waits for the regional catalog before starting any route requests", () => {
    const rows = [mk("inside", 10)];
    const { result } = renderHook(() => useRadiusSearch(rows, home, filters, true));
    expect(result.current.pending).toBe(true);
    expect(routes).not.toHaveBeenCalled();
  });
  it("keeps route requests at most ten schools each", async () => {
    routes.mockResolvedValue({ times: {}, failed: false });
    const rows = Array.from({ length: 23 }, (_, i) => mk(String(i), 10));
    const { result } = renderHook(() => useRadiusSearch(rows, home, filters, false));
    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(routes.mock.calls.map((call) => call[0].data.schools.length)).toEqual([10, 10, 3]);
    expect(result.current.radius).toBe(45);
  });
  it("publishes checked schools after each completed batch while the next batch is pending", async () => {
    let finish: ((value: { times: Record<string, Record<string, number>>; failed: boolean }) => void) | undefined;
    routes.mockImplementationOnce(async ({ data }: { data: { schools: { id: string }[] } }) => ({
      times: Object.fromEntries(data.schools.map((school) => [school.id, { transit: 20 }])), failed: false,
    }));
    routes.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    const rows = Array.from({ length: 11 }, (_, i) => mk(String(i), 10));
    const { result } = renderHook(() => useRadiusSearch(rows, home, filters, false));
    await waitFor(() => expect(routes).toHaveBeenCalledTimes(2));
    expect(result.current.pending).toBe(true);
    expect(Object.keys(result.current.times)).toHaveLength(10);
    if (!finish) throw new Error("Missing final batch");
    const last = routes.mock.calls[1]?.[0].data.schools[0]?.id as string | undefined;
    if (last === undefined) throw new Error("Missing final school");
    await act(async () => finish?.({ times: { [last]: { transit: 20 } }, failed: false }));
    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(Object.keys(result.current.times)).toHaveLength(11);
  });
  it("reruns on a profile change and expands only for documented candidates", async () => {
    routes.mockImplementation(async ({ data }: { data: { schools: { id: string }[] } }) => ({ times: Object.fromEntries(data.schools.map((s) => [s.id, { transit: 20 }])), failed: false }));
    const rows = [{ ...mk("inside", 10), features: { music: 2 } }, { ...mk("outer", 25), features: { theater: 1 } }];
    const { result, rerender } = renderHook(({ current }) => useRadiusSearch(rows, home, current, false), { initialProps: { current: filters } });
    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(result.current.radius).toBe(20);
    rerender({ current: { ...filters, requiredProfiles: ["theater"] } });
    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(result.current.radius).toBe(30);
    expect(result.current.times).toEqual({ outer: { transit: 20 } });
    expect(routes.mock.calls[1]?.[0].data.schools.map((s: { id: string }) => s.id)).toEqual(["outer"]);
  });
});