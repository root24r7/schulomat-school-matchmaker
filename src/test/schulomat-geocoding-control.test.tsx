import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { schoolSchema } from "@/lib/schulomat/model";
const { geocode } = vi.hoisted(() => ({ geocode: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => geocode }));
vi.mock("@/lib/schulomat/admin.functions", () => ({ adminGeocode: vi.fn() }));
import { GeocodeControl } from "@/components/schulomat/GeocodeControl";

describe("Cancellation of street coordinate updates", () => {
  it("keeps a completed in-flight update but never starts the next school after cancellation", async () => {
    const make = (id: string) => schoolSchema.parse({ id, name: id, state: "Niedersachsen", city: "Hannover", type: "Oberschule", upper: null, private: false, source: "CSV", adresse: "Ricklinger Straße 95, 30449 Hannover" });
    const first = make("first");
    let resolve: ((value: { status: string; school: typeof first }) => void) | undefined;
    geocode.mockImplementation(() => new Promise((done) => { resolve = done; }));
    const onSchool = vi.fn();
    render(<GeocodeControl pin="test-pin" schools={[first, make("second")]} onSchool={onSchool} onRunning={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Straßen-Koordinaten prüfen & aktualisieren" }));
    await waitFor(() => expect(geocode).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("button", { name: "Abbrechen" }));
    if (!resolve) throw new Error("No in-flight request");
    resolve({ status: "updated", school: first });
    await waitFor(() => expect(onSchool).toHaveBeenCalledWith(first));
    expect(geocode).toHaveBeenCalledTimes(1);
  });
});