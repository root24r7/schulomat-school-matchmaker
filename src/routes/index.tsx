import { createFileRoute } from "@tanstack/react-router";
import { catalogStatesQuery, criterionAvailabilityQuery } from "@/lib/schulomat/queries";
import { SchoolWizard } from "@/components/schulomat/SchoolWizard";
import { z } from "zod";

export const Route = createFileRoute("/")({
  // Significant homepage content update requested on this date, not a build timestamp.
  staticData: { sitemap: true, sitemapLastmod: "2026-12-05" },
  validateSearch: (search) => z.object({ ort: z.string().trim().min(2).max(250).optional().catch(undefined) }).parse(search),
  loader: ({ context }) => Promise.all([
    context.queryClient.ensureQueryData(catalogStatesQuery),
    context.queryClient.ensureQueryData(criterionAvailabilityQuery),
  ]),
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
      { property: "og:url", content: "https://schulomat.ruthluebke.de/" },
    ],
    links: [{ rel: "canonical", href: "https://schulomat.ruthluebke.de/" }],
    scripts: [{ type: "application/ld+json", children: JSON.stringify({ "@context": "https://schema.org", "@type": "WebApplication", name: "Schul-O-Mat", url: "https://schulomat.ruthluebke.de/", applicationCategory: "EducationalApplication", operatingSystem: "Web browser", offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" } }) }],
  }),
  component: SchoolWizard,
});
