import React from "react";
import { Body, Container, Head, Heading, Html, Preview, Text } from "@react-email/components";
import type { TemplateEntry } from "./registry";

function FeedbackEmail({ senderEmail, message, type }: { senderEmail?: string; message?: string; type?: string }) {
  const title = type === "suggestion" ? "Neue Anregung" : "Neue Fehlermeldung";
  return <Html lang="de"><Head /><Preview>{title} – Schul-O-Mat</Preview><Body style={{ backgroundColor: "#ffffff", fontFamily: "Arial, sans-serif", padding: "24px" }}><Container style={{ maxWidth: "600px" }}><Heading style={{ color: "#4A7C59", fontSize: "24px" }}>{title} – Schul-O-Mat</Heading><Text>Antwort an: {senderEmail}</Text><Text style={{ whiteSpace: "pre-wrap", lineHeight: "24px" }}>{message}</Text></Container></Body></Html>;
}
export const template = { component: FeedbackEmail, subject: "Neue Rückmeldung – Schul-O-Mat", displayName: "Fehler und Anregungen", to: "lastwagen23@gmail.com", previewData: { senderEmail: "familie@example.com", message: "Eine Anregung zum Schulvergleich", type: "suggestion" } } satisfies TemplateEntry;