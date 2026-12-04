import React from "react";
import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import type { TemplateEntry } from "./registry";

interface PartnerRequestEmailProps {
  senderEmail?: string;
  message?: string;
}

function PartnerRequestEmail({ senderEmail, message }: PartnerRequestEmailProps) {
  return (
    <Html lang="de" dir="ltr">
      <Head />
      <Preview>Neue Werbeplatz-Anfrage über Schul-O-Mat</Preview>
      <Body style={main}>
        <Container style={container}>
          <Section style={header}>
            <Heading style={heading}>Neue Werbeplatz-Anfrage</Heading>
            <Text style={intro}>
              Über das Partnerformular auf Schul-O-Mat ist eine neue Nachricht eingegangen.
            </Text>
          </Section>
          <Text style={label}>Antwort an</Text>
          <Text style={value}>{senderEmail || "Keine Absenderadresse angegeben"}</Text>
          <Text style={label}>Anliegen</Text>
          <Section style={messageBox}>
            <Text style={messageText}>{message || "Kein Nachrichtentext angegeben"}</Text>
          </Section>
          <Text style={footer}>Du kannst direkt auf diese E-Mail antworten.</Text>
        </Container>
      </Body>
    </Html>
  );
}

export const template = {
  component: PartnerRequestEmail,
  subject: "Neue Werbeplatz-Anfrage über Schul-O-Mat",
  displayName: "Werbeplatz-Anfrage",
  previewData: {
    senderEmail: "partner@example.com",
    message:
      "Wir bieten kreative Ferienangebote für Familien und interessieren uns für einen regionalen Werbeplatz.",
  },
} satisfies TemplateEntry;

const main = {
  backgroundColor: "#ffffff",
  fontFamily: "Arial, sans-serif",
  margin: "0",
  padding: "24px 0",
};
const container = { maxWidth: "600px", margin: "0 auto", padding: "0 24px" };
const header = { borderTop: "4px solid #397d5b", paddingTop: "20px" };
const heading = { color: "#263b32", fontSize: "24px", lineHeight: "32px", margin: "0 0 12px" };
const intro = { color: "#53645b", fontSize: "15px", lineHeight: "24px", margin: "0 0 24px" };
const label = {
  color: "#53645b",
  fontSize: "12px",
  fontWeight: "700",
  letterSpacing: "0.06em",
  margin: "20px 0 6px",
  textTransform: "uppercase" as const,
};
const value = { color: "#263b32", fontSize: "16px", lineHeight: "24px", margin: "0" };
const messageBox = { backgroundColor: "#f3f6f1", borderRadius: "8px", padding: "16px" };
const messageText = {
  color: "#263b32",
  fontSize: "16px",
  lineHeight: "25px",
  margin: "0",
  whiteSpace: "pre-wrap" as const,
};
const footer = { color: "#53645b", fontSize: "13px", lineHeight: "20px", margin: "24px 0 0" };
