import { z } from "zod";
export const CONTACT_MIN_MS = 1500;
export const CONTACT_TOKEN_TTL_MS = 60 * 60 * 1000;
export const CONTACT_COOLDOWN_MS = 30_000;
export const contactFields = {
  website: z.string().max(200).default(""),
  contactToken: z.string().max(256).default(""),
};
const encoder = new TextEncoder();
async function keyFor(secret: string) {
  return crypto.subtle.importKey("raw", encoder.encode(`schulomat-contact-v1:${secret}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
/** Signed server start time prevents a browser from inventing an earlier fill time. */
export async function issueContactToken(secret: string, now: number) {
  const payload = `${now}.${crypto.randomUUID()}`;
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", await keyFor(secret), encoder.encode(payload)));
  return `${payload}.${Array.from(signature, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}
export async function verifyContactToken(token: string, secret: string, now: number) {
  const match = /^(\d{10,16})\.([a-zA-Z0-9-]{16,64})\.([a-f0-9]{64})$/.exec(token);
  if (!match?.[1] || !match[2] || !match[3]) return "invalid" as const;
  const issuedAt = Number(match[1]);
  const bytes = Uint8Array.from(match[3].match(/.{2}/g) ?? [], (byte) => parseInt(byte, 16));
  const valid = await crypto.subtle.verify("HMAC", await keyFor(secret), bytes, encoder.encode(`${match[1]}.${match[2]}`));
  if (!valid || issuedAt > now || now - issuedAt > CONTACT_TOKEN_TTL_MS) return "invalid" as const;
  return now - issuedAt < CONTACT_MIN_MS ? "too-fast" as const : "valid" as const;
}
