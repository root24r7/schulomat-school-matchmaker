import { describe, expect, it } from "vitest";
import { partnerRequestSchema } from "@/lib/schulomat/feedback";
describe("Partner request validation", () => {
  const valid = { email: "partner@example.com", message: "Werbeplatz anfragen" };
  it("requires valid contact email", () => {
    expect(partnerRequestSchema.safeParse({ ...valid, email: "" }).success).toBe(false);
    expect(partnerRequestSchema.safeParse({ ...valid, email: "invalid" }).success).toBe(false);
    expect(partnerRequestSchema.parse({ ...valid, email: " PARTNER@Example.com " }).email).toBe("partner@example.com");
  });
  it("requires a message from 3 through 500 characters", () => {
    expect(partnerRequestSchema.safeParse({ ...valid, message: "ab" }).success).toBe(false);
    expect(partnerRequestSchema.safeParse({ ...valid, message: "x".repeat(500) }).success).toBe(true);
    expect(partnerRequestSchema.safeParse({ ...valid, message: "x".repeat(501) }).success).toBe(false);
  });
});