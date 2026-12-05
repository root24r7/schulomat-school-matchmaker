import { beforeEach, describe, expect, it, vi } from "vitest";
import { feedbackSubmissionSchema } from "@/lib/schulomat/feedback";
import { webcrypto } from "node:crypto";
import { issueContactToken } from "@/lib/schulomat/contact-guard";

const { db, query, send } = vi.hoisted(() => {
  const query = { select: vi.fn(), eq: vi.fn(), in: vi.fn(), gte: vi.fn(), insert: vi.fn(), single: vi.fn() };
  return { query, db: { from: vi.fn((_table: string) => query) }, send: vi.fn() };
});
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: db }));
vi.mock("@/lib/email-templates/send-email", () => ({ sendTemplateEmail: send }));
import { saveFeedbackReport } from "@/lib/schulomat/feedback.server";

const input = { email: "parent@example.com", message: "Bitte eine Angabe prüfen.", contactToken: "" };
beforeEach(async () => {
  vi.clearAllMocks();
  vi.stubGlobal("crypto", webcrypto);
  vi.stubEnv("LOVABLE_API_KEY", "test-contact-key");
  input.contactToken = await issueContactToken("test-contact-key", Date.now() - 2000);
  query.select.mockReturnValue(query); query.eq.mockReturnValue(query); query.in.mockReturnValue(query);
  query.gte.mockResolvedValue({ count: 0, error: null });
  query.insert.mockReturnValue(query);
  query.single.mockResolvedValue({ data: { id: "test-feedback" }, error: null });
  send.mockResolvedValue({ sent: true });
});
describe("Feedback validation and protected storage", () => {
  for (const type of ["error", "suggestion"] as const) {
    it(`${type} rejects empty or invalid contact emails before storage`, async () => {
      for (const email of ["", " ", "invalid"]) {
        expect(feedbackSubmissionSchema.safeParse({ ...input, type, email }).success).toBe(false);
        await expect(saveFeedbackReport({ ...input, type, email })).rejects.toThrow();
      }
      expect(db.from).not.toHaveBeenCalled();
    });
    it(`${type} accepts an absent school name and saves contact and type`, async () => {
      expect(await saveFeedbackReport({ ...input, type })).toEqual({ ok: true, emailSent: true });
      expect(query.insert).toHaveBeenCalledWith({ message: input.message, school_id: null, school_name: `${type === "suggestion" ? "Anregung" : "Fehler melden"} · parent@example.com` });
    });
  }
  it("stores a free-text school name without creating a catalog school", async () => {
    await saveFeedbackReport({ ...input, schoolName: " Neue Schule " });
    expect(query.insert).toHaveBeenCalledWith({ message: `Schule: Neue Schule\n${input.message}`, school_id: null, school_name: "Fehler melden · parent@example.com" });
    expect(db.from.mock.calls.every(([name]) => ["feedback", "partner_requests"].includes(name))).toBe(true);
  });
  it("normalizes email and treats a whitespace school name as empty", () => {
    expect(feedbackSubmissionSchema.parse({ ...input, email: " Parent@Example.com ", schoolName: " " })).toMatchObject({ email: "parent@example.com", schoolName: "" });
  });
  it("requires a message from 3 through 300 characters", () => {
    expect(feedbackSubmissionSchema.safeParse({ ...input, message: "ab" }).success).toBe(false);
    expect(feedbackSubmissionSchema.safeParse({ ...input, message: "x".repeat(300) }).success).toBe(true);
    expect(feedbackSubmissionSchema.safeParse({ ...input, message: "x".repeat(301) }).success).toBe(false);
  });
  it("limits optional school text to 200 characters", () => {
    expect(feedbackSubmissionSchema.safeParse({ ...input, schoolName: "x".repeat(200) }).success).toBe(true);
    expect(feedbackSubmissionSchema.safeParse({ ...input, schoolName: "x".repeat(201) }).success).toBe(false);
  });
  it("ignores honeypot submissions without storing them", async () => {
    expect(await saveFeedbackReport({ ...input, website: "bot" })).toEqual({ ok: true });
    expect(db.from).not.toHaveBeenCalled();
  });
  it("blocks repeat reports within the server cooldown", async () => {
    query.gte.mockResolvedValue({ count: 1, error: null });
    await expect(saveFeedbackReport(input)).rejects.toThrow("30 Sekunden");
    expect(query.insert).not.toHaveBeenCalled();
  });
  it("sends only the fixed owner template with the contact email as reply-to", async () => {
    await saveFeedbackReport({ ...input, type: "suggestion" });
    expect(send).toHaveBeenCalledWith("feedback", "lastwagen23@gmail.com", { templateData: { senderEmail: input.email, message: input.message, type: "suggestion" }, replyTo: input.email, idempotencyKey: "feedback-test-feedback" });
  });
  it("keeps a stored report successful when notification email fails", async () => {
    send.mockRejectedValue(new Error("unavailable"));
    expect(await saveFeedbackReport(input)).toEqual({ ok: true, emailSent: false });
  });
});