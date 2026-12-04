import { createFileRoute } from "@tanstack/react-router";
import { AdminPanel } from "@/components/schulomat/AdminPanel";

export const Route = createFileRoute("/schuldaten")({
  staticData: { sitemap: "exclude-subtree" },
  head: () => ({
    meta: [
      { title: "Schuldaten verwalten – Schul-O-Mat" },
      { name: "description", content: "PIN-geschützte Verwaltung des Schul-O-Mat-Schulkatalogs: Schuldaten per CSV importieren und aktualisieren." },
      { property: "og:title", content: "Schuldaten verwalten – Schul-O-Mat" },
      { property: "og:description", content: "Schuldaten und Anmeldefristen im Schul-O-Mat verwalten." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPanel,
});
