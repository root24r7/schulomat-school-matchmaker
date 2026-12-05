import { beforeEach, describe, expect, it, vi } from "vitest";
import { webcrypto } from "node:crypto";
import { issueContactToken, verifyContactToken, CONTACT_MIN_MS, CONTACT_TOKEN_TTL_MS } from "@/lib/schulomat/contact-guard";
import { validateContactSubmission } from "@/lib/schulomat/contact-guard.server";
const secret = "test-contact-key";
beforeEach(() => { vi.stubGlobal("crypto", webcrypto); vi.stubEnv("LOVABLE_API_KEY", secret); });
describe("Common contact spam protection", () => {
  it("blocks signed submissions under 1.5 seconds", async () => {
    const now = Date.now(), token = await issueContactToken(secret, now);
    expect(CONTACT_MIN_MS).toBe(1500);
    expect(await verifyContactToken(token, secret, now + 1499)).toBe("too-fast");
    expect(await verifyContactToken(token, secret, now + 1500)).toBe("valid");
  });
  it("rejects forged, altered, future and expired start times", async () => {
    const now = Date.now(), token = await issueContactToken(secret, now);
    expect(await verifyContactToken("forged", secret, now + 2000)).toBe("invalid");
    expect(await verifyContactToken(token.replace(String(now), String(now - 10000)), secret, now + 2000)).toBe("invalid");
    expect(await verifyContactToken(token, "different-key", now + 2000)).toBe("invalid");
    expect(await verifyContactToken(token, secret, now - 1)).toBe("invalid");
    expect(await verifyContactToken(token, secret, now + CONTACT_TOKEN_TTL_MS + 1)).toBe("invalid");
  });
  it("silently rejects the honeypot before token verification", async () => {
    expect(await validateContactSubmission({ website: "bot", contactToken: "" })).toBe(false);
  });
  it("enforces the minimum time in the server boundary", async () => {
    const token = await issueContactToken(secret, Date.now());
    await expect(validateContactSubmission({ website: "", contactToken: token })).rejects.toThrow("Moment warten");
  });
  it("rejects direct submissions that bypass the preparation step", async () => {
    await expect(validateContactSubmission({ website: "", contactToken: "" })).rejects.toThrow("Formular neu öffnen");
  });
  it("accepts a signed human submission without extra services", async () => {
    const token = await issueContactToken(secret, Date.now() - 2000);
    expect(await validateContactSubmission({ website: "", contactToken: token })).toBe(true);
  });
});