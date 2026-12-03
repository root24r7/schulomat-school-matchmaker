import { createFileRoute } from "@tanstack/react-router";
import { catalogStatesQuery } from "@/lib/schulomat/queries";
import { SchoolWizard } from "@/components/schulomat/SchoolWizard";

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogStatesQuery),
  head: () => ({
    meta: [
      { title: "Schul-O-Mat – Findet die passende weiterführende Schule" },
      {
        name: "description",
        content:
          "Vergleicht weiterführende Schulen nach Schulweg, Abschlüssen und euren persönlichen Prioritäten. Gemeinsam entscheiden – ohne Anmeldung.",
      },
      { property: "og:title", content: "Schul-O-Mat – Eure Wünsche. Euer Schulvergleich." },
      {
        property: "og:description",
        content:
          "Ein übersichtlicher Schulvergleich für Familien: Ausgangslage wählen, Prioritäten festlegen und Schulen vergleichen.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SchoolWizard,
});
