import { beforeEach, describe, expect, it, vi } from "vitest";
const { db, feedback, partner } = vi.hoisted(() => {
  const make = () => ({ select: vi.fn(), in: vi.fn(), eq: vi.fn(), gte: vi.fn() });
  const feedback = make(), partner = make();
  return { feedback, partner, db: { from: vi.fn((table: string) => table === "feedback" ? feedback : partner) } };
});
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: db }));
import { assertContactCooldown } from "@/lib/schulomat/contact-guard.server";
beforeEach(() => {
  vi.clearAllMocks();
  for (const q of [feedback, partner]) { q.select.mockReturnValue(q); q.in.mockReturnValue(q); q.eq.mockReturnValue(q); q.gte.mockResolvedValue({ count: 0, error: null }); }
});
describe("Approved common contact cooldown", () => {
  it("checks all feedback kinds and partner requests for the same email", async () => {
    await expect(assertContactCooldown(" Parent@Example.com ")).resolves.toBeUndefined();
    expect(feedback.in).toHaveBeenCalledWith("school_name", ["Fehler melden · parent@example.com", "Anregung · parent@example.com", "Fehlende Schule · parent@example.com"]);
    expect(partner.eq).toHaveBeenCalledWith("email", "parent@example.com");
  });
  it("blocks a contact after any recent feedback report", async () => {
    feedback.gte.mockResolvedValue({ count: 1, error: null });
    await expect(assertContactCooldown("parent@example.com")).rejects.toThrow("30 Sekunden");
  });
  it("blocks a contact after a recent partner request", async () => {
    partner.gte.mockResolvedValue({ count: 1, error: null });
    await expect(assertContactCooldown("parent@example.com")).rejects.toThrow("30 Sekunden");
  });
  it("fails safely when the server cannot check prior submissions", async () => {
    partner.gte.mockResolvedValue({ count: 0, error: { message: "unavailable" } });
    await expect(assertContactCooldown("parent@example.com")).rejects.toThrow("nicht geprüft");
  });
});
