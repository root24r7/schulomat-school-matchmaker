import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { defaultFilters, schoolSchema } from "@/lib/schulomat/model";
const { serverCalls } = vi.hoisted(() => ({ serverCalls: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: serverCalls }));
import { useRadiusSearch } from "@/hooks/use-radius-search";
const home = { lat: 53, lng: 9 };
const mk = (id: string, km: number) => schoolSchema.parse({ id, name: id, state: "Niedersachsen", city: "Ort", type: "Oberschule", upper: true, private: false, source: "Test only", lat: 53 + km / 111.195, lng: 9 });
beforeEach(() => serverCalls.mockReset());
describe("Lokale Luftlinien-Suche", () => {
  it("returns matches without invoking a route server function", () => {
    const rows = [mk("inside", 10), mk("outer", 25)];
    const { result } = renderHook(() => useRadiusSearch(rows, home, defaultFilters, false));
    expect(result.current.pending).toBe(false);
    expect(result.current.radius).toBe(20);
    expect(result.current.matches.map((school) => school.id)).toEqual(["inside"]);
    expect(serverCalls).not.toHaveBeenCalled();
  });
  it("shows pending only while the regional catalog loads", () => {
    const rows = [mk("inside", 10)];
    const { result, rerender } = renderHook(({ loading }) => useRadiusSearch(rows, home, defaultFilters, loading), { initialProps: { loading: true } });
    expect(result.current.pending).toBe(true);
    expect(result.current.matches).toEqual([]);
    rerender({ loading: false });
    expect(result.current.pending).toBe(false);
    expect(result.current.matches.map((school) => school.id)).toEqual(["inside"]);
  });
  it("rechecks documented filters and expands only as needed", () => {
    const rows = [{ ...mk("inside", 10), features: { music: 2 } }, { ...mk("outer", 25), features: { theater: 1 } }];
    const { result, rerender } = renderHook(({ filters }) => useRadiusSearch(rows, home, filters, false), { initialProps: { filters: defaultFilters } });
    expect(result.current.radius).toBe(20);
    rerender({ filters: { ...defaultFilters, requiredProfiles: ["theater"] } });
    expect(result.current.radius).toBe(30);
    expect(result.current.matches.map((school) => school.id)).toEqual(["outer"]);
  });
  it("has no matches or pending work without an address", () => {
    const { result } = renderHook(() => useRadiusSearch([mk("inside", 10)], null, defaultFilters, false));
    expect(result.current.matches).toEqual([]);
    expect(result.current.pending).toBe(false);
  });
});
