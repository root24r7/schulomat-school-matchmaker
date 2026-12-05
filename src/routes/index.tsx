import { createFileRoute } from "@tanstack/react-router";
import { catalogStatesQuery } from "@/lib/schulomat/queries";
import { SchoolWizard } from "@/components/schulomat/SchoolWizard";

export const Route = createFileRoute("/")({
  // Significant homepage content update requested on this date, not a build timestamp.
  staticData: { sitemap: true, sitemapLastmod: "2026-12-05" },
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogStatesQuery),
  head: () => ({
    meta: [
      { title: "Schul-O-Mat – Findet die passende weiterführende Schule" },
      {
        name: "description",
        content:
          "Finde deine Schule: Vergleicht Grundschulen und weiterführende Schulen nach Luftlinie, Abschlüssen und euren Wünschen – kostenlos und ohne Anmeldung.",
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
