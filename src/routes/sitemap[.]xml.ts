import { createFileRoute } from "@tanstack/react-router";
import { getRouterInstance } from "@tanstack/react-start";
import { sitemapPathForLocation, sitemapStaticEntries, sitemapXML } from "@/lib/sitemap";

const BASE_URL = "https://schulomat.ruthluebke.de";

export const Route = createFileRoute("/sitemap.xml")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async () => {
        const router = await getRouterInstance();
        const { readLocalPlaces } = await import("@/lib/schulomat/local-schools.server");
        let places;
        try { places = await readLocalPlaces(); } catch {
          return new Response("School locations could not be loaded. Please try again later.", { status: 503, headers: { "Cache-Control": "no-store" } });
        }
        const dynamicEntries = places.flatMap((place) => {
          const routeId = place.district ? "/schulen/$region/$ort_/$bezirk" : "/schulen/$region/$ort";
          const path = sitemapPathForLocation(router, router.buildLocation({ to: place.path }), routeId);
          return path ? [{ path }] : [];
        });
        const entries = [...sitemapStaticEntries(router), ...dynamicEntries];
        if (entries.length === 0) {
          return new Response("No pages are included in this sitemap. Check route decisions and ancestor exclusions.", {
            status: 404,
            headers: { "Cache-Control": "no-store" },
          });
        }
        return new Response(sitemapXML(BASE_URL, entries), {
          headers: { "Content-Type": "application/xml", "Cache-Control": "public, max-age=3600" },
        });
      },
    },
  },
});