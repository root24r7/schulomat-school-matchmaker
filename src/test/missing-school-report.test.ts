import { beforeEach, describe, expect, it, vi } from "vitest";
import { missingSchoolReportSchema, reportCooldownActive } from "@/lib/schulomat/feedback";
import { webcrypto } from "node:crypto";
import { issueContactToken } from "@/lib/schulomat/contact-guard";

const { db, query, send } = vi.hoisted(() => {
  const query = { select: vi.fn(), eq: vi.fn(), in: vi.fn(), gte: vi.fn(), insert: vi.fn(), single: vi.fn() };
  return { query, db: { from: vi.fn((_table: string) => query) }, send: vi.fn() };
});
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: db }));
vi.mock("@/lib/email-templates/send-email", () => ({ sendTemplateEmail: send }));
import { saveMissingSchoolReport } from "@/lib/schulomat/missing-school.server";
const valid = { email: "parent@example.com", message: "Schule im Ort fehlt", website: "", contactToken: "" };
beforeEach(async () => {
  vi.clearAllMocks();
  vi.stubGlobal("crypto", webcrypto);
  vi.stubEnv("LOVABLE_API_KEY", "test-contact-key");
  valid.contactToken = await issueContactToken("test-contact-key", Date.now() - 2000);
  query.select.mockReturnValue(query); query.eq.mockReturnValue(query); query.in.mockReturnValue(query); query.insert.mockReturnValue(query);
  query.gte.mockResolvedValue({ count: 0, error: null });
  query.single.mockResolvedValue({ data: { id: "test-report" }, error: null });
  send.mockResolvedValue({ sent: true });
});
describe("Missing-school report rules", () => {
  it("requires a valid sender email", () => expect(missingSchoolReportSchema.safeParse({ ...valid, email: "bad" }).success).toBe(false));
  it("requires a nonempty message", () => expect(missingSchoolReportSchema.safeParse({ ...valid, message: " " }).success).toBe(false));
  it("accepts 300 characters", () => expect(missingSchoolReportSchema.safeParse({ ...valid, message: "x".repeat(300) }).success).toBe(true));
  it("rejects 301 characters", () => expect(missingSchoolReportSchema.safeParse({ ...valid, message: "x".repeat(301) }).success).toBe(false));
  it("keeps a 30-second sending cooldown", () => {
    expect(reportCooldownActive(1000, 30999)).toBe(true);
    expect(reportCooldownActive(1000, 31000)).toBe(false);
  });
  it("silently rejects honeypot submissions without storing or sending", async () => {
    await saveMissingSchoolReport({ ...valid, website: "bot.example" });
    expect(db.from).not.toHaveBeenCalled(); expect(send).not.toHaveBeenCalled();
  });
  it("blocks repeat submissions on the server", async () => {
    query.gte.mockResolvedValue({ count: 1, error: null });
    await expect(saveMissingSchoolReport(valid)).rejects.toThrow("30 Sekunden");
    expect(query.insert).not.toHaveBeenCalled(); expect(send).not.toHaveBeenCalled();
  });
  it("saves only private feedback and sends the fixed template with sender as reply-to", async () => {
    expect(await saveMissingSchoolReport(valid)).toEqual({ ok: true, emailSent: true });
    expect(db.from.mock.calls.every(([name]) => ["feedback", "partner_requests"].includes(name))).toBe(true);
    expect(query.insert).toHaveBeenCalledWith({ message: valid.message, school_id: null, school_name: "Fehlende Schule · parent@example.com" });
    expect(send).toHaveBeenCalledWith("missing-school", "lastwagen23@gmail.com", { templateData: { senderEmail: valid.email, message: valid.message }, replyTo: valid.email, idempotencyKey: "missing-school-test-report" });
  });
  it("keeps saved reports successful if sending is temporarily unavailable", async () => {
    send.mockRejectedValue(new Error("unavailable"));
    expect(await saveMissingSchoolReport(valid)).toEqual({ ok: true, emailSent: false });
  });
});