import { feedbackSubmissionSchema } from "./feedback";
import { assertContactCooldown, validateContactSubmission } from "./contact-guard.server";

/** Contact details stay in protected feedback, never in the public school catalog. */
export async function saveFeedbackReport(input: unknown) {
  const data = feedbackSubmissionSchema.parse(input);
  if (!await validateContactSubmission(data)) return { ok: true };
  await assertContactCooldown(data.email);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const sender = `${data.type === "suggestion" ? "Anregung" : "Fehler melden"} · ${data.email}`;
  const message = data.schoolName ? `Schule: ${data.schoolName}\n${data.message}` : data.message;
  const { data: saved, error } = await supabaseAdmin.from("feedback").insert({ message, school_id: null, school_name: sender }).select("id").single();
  if (error || !saved) throw new Error("Die Meldung konnte nicht gespeichert werden.");
  try {
    const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
    const result = await sendTemplateEmail("feedback", "lastwagen23@gmail.com", { templateData: { senderEmail: data.email, message, type: data.type }, replyTo: data.email, idempotencyKey: `feedback-${saved.id}` });
    return { ok: true, emailSent: result.sent };
  } catch { return { ok: true, emailSent: false }; }
}