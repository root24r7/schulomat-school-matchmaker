import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { isPrimarySchool } from "@/lib/schulomat/model";
import { isPrivateSchool } from "@/lib/schulomat/private-schools";
import { verifiedSchoolWebsite } from "@/lib/schulomat/school-website";
import { localPageTitle, localPlaceName, placeSlug, PUBLIC_SITE, type LocalPlace } from "@/lib/schulomat/local-schools";
import type { getLocalSchoolPage } from "@/lib/schulomat/local-schools.functions";
import { ExternalLink } from "lucide-react";

export type LocalPageData = NonNullable<Awaited<ReturnType<typeof getLocalSchoolPage>>>;
const json = (value: unknown) => JSON.stringify(value).replaceAll("<", "\\u003c");
export function LocalPlaceLink({ place }: { place: LocalPlace }) {
  return place.district ? <Link to="/schulen/$region/$ort/$bezirk" params={{ region: place.region, ort: place.ort, bezirk: placeSlug(place.district) }} className="text-primary underline underline-offset-4">{place.district}</Link> :
    <Link to="/schulen/$region/$ort" params={{ region: place.region, ort: place.ort }} className="text-primary underline underline-offset-4">{place.city}</Link>;
}
export function localSchoolHead(data: LocalPageData | undefined | null) {
  if (!data) return { meta: [{ title: "Ortsübersicht nicht verfügbar · Schul-O-Mat" }, { name: "description", content: "Für diesen Ort ist keine öffentliche Schulübersicht verfügbar." }, { name: "robots", content: "noindex" }, { property: "og:title", content: "Ortsübersicht nicht verfügbar · Schul-O-Mat" }, { property: "og:description", content: "Für diesen Ort ist keine öffentliche Schulübersicht verfügbar." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] };
  const title = `${localPageTitle(data.place)} · Schul-O-Mat`;
  const description = `${data.schools.length} erfasste Schulen in ${localPlaceName(data.place)}: Schulformen, öffentliche Adressen und gepflegte Anmeldefristen. Direkt zum kostenlosen Schulvergleich.`;
  const url = PUBLIC_SITE + data.place.path;
  const crumbs = [{ "@type": "ListItem", position: 1, name: "Schul-O-Mat", item: PUBLIC_SITE }, { "@type": "ListItem", position: 2, name: "Schulen nach Ort", item: `${PUBLIC_SITE}/schulen` }];
  if (data.place.district) crumbs.push({ "@type": "ListItem", position: 3, name: data.place.city, item: `${PUBLIC_SITE}/schulen/${data.place.region}/${data.place.ort}` });
  crumbs.push({ "@type": "ListItem", position: crumbs.length + 1, name: localPlaceName(data.place), item: url });
  return { meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { property: "og:url", content: url }, { name: "twitter:card", content: "summary" }], links: [{ rel: "canonical", href: url }], scripts: [{ type: "application/ld+json", children: json({ "@context": "https://schema.org", "@graph": [{ "@type": "BreadcrumbList", itemListElement: crumbs }, { "@type": "ItemList", name: localPageTitle(data.place), numberOfItems: data.schools.length, itemListElement: data.schools.map((school, index) => ({ "@type": "ListItem", position: index + 1, item: { "@type": "School", name: school.name, address: school.adresse || school.city } })) }] }) }] };
}
export function LocalSchoolPage({ data }: { data: LocalPageData }) {
  const { place, schools, deadline, districts } = data;
  return <main className="page-width py-8">
    <nav aria-label="Brotkrumen" className="mb-5 flex flex-wrap gap-2 text-sm text-muted-foreground"><Link to="/schulen">Schulen nach Ort</Link><span aria-hidden>›</span>{place.district ? <><Link to="/schulen/$region/$ort" params={{ region: place.region, ort: place.ort }}>{place.city}</Link><span aria-hidden>›</span><span>{place.district}</span></> : <span>{place.city}</span>}</nav>
    <h1 className="text-3xl font-bold leading-tight">{localPageTitle(place)}</h1>
    <p className="mt-3 text-sm text-muted-foreground">{schools.length} erfasste Schulen · {place.state}</p>
    <Button asChild className="mt-5 min-h-12"><Link to="/" search={{ ort: place.district ? `${place.city} ${place.district}` : place.city }}>Schulen vergleichen</Link></Button>
    {deadline && <section className="mt-7 border-y border-border py-5" aria-labelledby="local-deadline"><h2 id="local-deadline" className="text-lg font-bold">Anmeldung für weiterführende Schulen · {place.state}</h2><p className="mt-2 whitespace-pre-line text-sm">{deadline.period}</p></section>}
    {districts.length > 0 && !place.district && <section className="mt-7"><h2 className="text-lg font-bold">Stadtteile</h2><ul className="mt-3 flex flex-wrap gap-x-6 gap-y-3">{districts.map((p) => <li key={p.path}><LocalPlaceLink place={p} /> <span className="text-xs text-muted-foreground">({p.count})</span></li>)}</ul></section>}
    {[false, true].map((primary) => {
      const rows = schools.filter((school) => isPrimarySchool(school) === primary);
      if (!rows.length) return null;
      return <section key={String(primary)} className="mt-8"><h2 className="text-xl font-bold">{primary ? "Grundschulen" : "Weiterführende Schulen"} in {localPlaceName(place)}</h2>{primary && <p className="mt-2 text-sm text-muted-foreground">Prüft beim Schulamt, welche Grundschule zuständig ist.</p>}
        <ul className="mt-4 divide-y divide-border border-y border-border">{rows.map((school) => {
          const website = verifiedSchoolWebsite(school);
          return <li key={school.id} className="flex flex-wrap items-start justify-between gap-4 py-5"><div className="min-w-0 flex-1"><h3 className="text-base font-semibold">{school.name}</h3><p className="mt-1 text-sm text-muted-foreground">{school.type}{isPrivateSchool(school) ? " · Privatschule / freie Schule" : ""}</p>{school.adresse && <p className="mt-2 text-sm">{school.adresse}</p>}</div>{website && <Button asChild variant="outline" className="min-h-11"><a href={website} target="_blank" rel="noopener noreferrer">Schul-Website<ExternalLink /></a></Button>}</li>;
        })}</ul>
      </section>;
    })}
  </main>;
}
export function LocalSchoolNotFound() { return <main className="page-width py-12"><h1 className="text-2xl font-bold">Keine Ortsübersicht vorhanden</h1><p className="mt-3">Für diesen Ort sind noch nicht genügend Schulen erfasst.</p><Button asChild variant="outline" className="mt-5"><Link to="/schulen">Schulen nach Ort</Link></Button></main>; }
