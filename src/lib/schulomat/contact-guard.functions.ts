import { createServerFn } from "@tanstack/react-start";
import { issueContactToken } from "./contact-guard";
export const getContactChallenge = createServerFn({ method: "POST" }).handler(async () => {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) throw new Error("Das Kontaktformular ist gerade nicht verfügbar.");
  return { token: await issueContactToken(key, Date.now()) };
});
