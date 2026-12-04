import React from "react";
import { Body, Container, Head, Heading, Html, Preview, Text } from "@react-email/components";
import type { TemplateEntry } from "./registry";

function MissingSchoolEmail({ senderEmail, message }: { senderEmail?: string; message?: string }) {
  return <Html lang="de"><Head /><Preview>Fehlende Schule – Schul-O-Mat</Preview>
    <Body style={{ backgroundColor: "#ffffff", fontFamily: "Arial, sans-serif", padding: "24px" }}>
      <Container style={{ maxWidth: "600px" }}>
        <Heading style={{ color: "#4A7C59", fontSize: "24px" }}>Fehlende Schule – Schul-O-Mat</Heading>
        <Text>Antwort an: {senderEmail}</Text>
        <Text style={{ whiteSpace: "pre-wrap", lineHeight: "24px" }}>{message}</Text>
      </Container>
    </Body>
  </Html>;
}
export const template = {
  component: MissingSchoolEmail,
  subject: "Fehlende Schule – Schul-O-Mat",
  displayName: "Fehlende Schule",
  to: "lastwagen23@gmail.com",
  previewData: { senderEmail: "familie@example.com", message: "Name und Ort der fehlenden Schule" },
} satisfies TemplateEntry;