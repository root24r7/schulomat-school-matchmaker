import { REPORT_COOLDOWN_MS, missingSchoolReportSchema } from "./feedback";

/** Reports stay private; no catalog rows are created. */
export async function saveMissingSchoolReport(input: unknown) {
  const data = missingSchoolReportSchema.parse(input);
  if (data.website) return { ok: true, emailSent: false };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // Reuse protected feedback metadata for the sender; do not persist it in the public catalog.
  const sender = `Fehlende Schule · ${data.email}`;
  const { count, error: lookupError } = await supabaseAdmin.from("feedback")
    .select("id", { count: "exact", head: true }).eq("school_name", sender)
    .gte("created_at", new Date(Date.now() - REPORT_COOLDOWN_MS).toISOString());
  if (lookupError) throw new Error("Die Meldung konnte nicht geprüft werden.");
  if ((count ?? 0) > 0) throw new Error("Bitte warte 30 Sekunden bis zur nächsten Meldung.");
  const { data: saved, error } = await supabaseAdmin.from("feedback")
    .insert({ message: data.message, school_id: null, school_name: sender }).select("id").single();
  if (error || !saved) throw new Error("Die Meldung konnte nicht gespeichert werden.");
  try {
    const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
    const result = await sendTemplateEmail("missing-school", "lastwagen23@gmail.com", {
      templateData: { senderEmail: data.email, message: data.message },
      replyTo: data.email,
      idempotencyKey: `missing-school-${saved.id}`,
    });
    return { ok: true, emailSent: result.sent };
  } catch {
    // The private admin report remains accessible when sending is unavailable.
    return { ok: true, emailSent: false };
  }
}