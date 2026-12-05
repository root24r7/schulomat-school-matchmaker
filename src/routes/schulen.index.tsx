import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { localPlacesQuery } from "@/lib/schulomat/local-schools.queries";
import { PUBLIC_SITE } from "@/lib/schulomat/local-schools";
import { LocalPlaceLink } from "@/components/schulomat/LocalSchoolPage";
export const Route = createFileRoute("/schulen/")({
  staticData: { sitemap: true, sitemapLastmod: "2026-12-05" },
  loader: ({ context }) => context.queryClient.ensureQueryData(localPlacesQuery),
  head: () => ({ meta: [{ title: "Schulen nach Ort: Bremen und weitere Regionen · Schul-O-Mat" }, { name: "description", content: "Grundschulen und weiterführende Schulen in erfassten Städten und Stadtteilen. Schulformen, Anmeldefristen und Einstieg in den kostenlosen Schulvergleich." }, { property: "og:title", content: "Schulen nach Ort · Schul-O-Mat" }, { property: "og:description", content: "Öffentliche Schulübersichten aus vorhandenen Daten: Städte und Stadtteile, Schulformen und Anmeldefristen." }, { property: "og:type", content: "website" }, { property: "og:url", content: `${PUBLIC_SITE}/schulen` }, { name: "twitter:card", content: "summary" }], links: [{ rel: "canonical", href: `${PUBLIC_SITE}/schulen` }] }),
  component: SchoolDirectory,
});
function SchoolDirectory() {
  const { data: places } = useSuspenseQuery(localPlacesQuery);
  const cities = places.filter((p) => !p.district);
  const states = [...new Set(cities.map((p) => p.state))];
  return <main className="page-width py-8"><h1 className="text-3xl font-bold">Schulen nach Ort</h1>{!cities.length && <p className="mt-5">Noch keine Ortsübersichten vorhanden.</p>}{states.map((state) => <section key={state} className="mt-8"><h2 className="border-b border-border pb-3 text-xl font-bold">{state}</h2><ul className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">{cities.filter((p) => p.state === state).map((place) => <li key={place.path} className="flex items-start justify-between gap-3 border-b border-border py-4 text-sm"><LocalPlaceLink place={place} /><span className="shrink-0 text-muted-foreground">{place.count} Schulen</span></li>)}</ul></section>)}</main>;
}
