import { createServerOnlyFn } from "@tanstack/react-start";
import { verifyContactToken, CONTACT_COOLDOWN_MS } from "./contact-guard";
import { z } from "zod";
export const validateContactSubmission = createServerOnlyFn(async (input: { website: string; contactToken: string }) => {
  if (input.website) return false;
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) throw new Error("Das Kontaktformular ist gerade nicht verfügbar. Bitte später erneut versuchen.");
  const status = await verifyContactToken(input.contactToken, key, Date.now());
  if (status === "too-fast") throw new Error("Bitte einen Moment warten und dann erneut senden.");
  if (status !== "valid") throw new Error("Bitte das Formular neu öffnen. Deine Angaben kannst du vorher kopieren.");
  return true;
});

/** User-approved ad-hoc cooldown; concurrent first submissions are not an atomic quota. */
export const assertContactCooldown = createServerOnlyFn(async (input: string) => {
  const email = z.string().trim().toLowerCase().email().max(254).parse(input);
  const since = new Date(Date.now() - CONTACT_COOLDOWN_MS).toISOString();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [feedback, partners] = await Promise.all([
    supabaseAdmin.from("feedback").select("id", { count: "exact", head: true })
      .in("school_name", [`Fehler melden · ${email}`, `Anregung · ${email}`, `Fehlende Schule · ${email}`]).gte("created_at", since),
    supabaseAdmin.from("partner_requests").select("id", { count: "exact", head: true }).eq("email", email).gte("created_at", since),
  ]);
  if (feedback.error || partners.error) throw new Error("Die Anfrage konnte nicht geprüft werden. Bitte später erneut versuchen.");
  if ((feedback.count ?? 0) + (partners.count ?? 0) > 0) throw new Error("Bitte 30 Sekunden bis zur nächsten Nachricht warten.");
});
