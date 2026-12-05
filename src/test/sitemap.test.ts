import { QueryClient } from "@tanstack/react-query";
import { createRootRoute, createRoute, createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { isSitemapRouteIncluded, sitemapStaticEntries, sitemapStaticPaths, sitemapXML } from "@/lib/sitemap";

describe("Public sitemap", () => {
  it("uses the maintained homepage content-change date, not generation time", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(sitemapStaticEntries(router)).toEqual([{ path: "/", lastmod: "2026-12-05" }, { path: "/schulen", lastmod: "2026-12-05" }]);
  });
  it("lists public static pages, excluding administration and platform endpoints", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(sitemapStaticPaths(router)).toEqual(["/", "/schulen"]);
    expect(isSitemapRouteIncluded(router.routesById["/schuldaten"])).toBe(false);
    expect(isSitemapRouteIncluded(router.routesById["/lovable/email/transactional/preview"])).toBe(false);
    expect(isSitemapRouteIncluded(router.routesById["/sitemap.xml"])).toBe(false);
  });
  it("excludes descendants of private sections even with an inclusion decision", () => {
    const root = createRootRoute({ staticData: { sitemap: false } });
    const privateRoute = createRoute({ getParentRoute: () => root, path: "private", staticData: { sitemap: "exclude-subtree" } });
    const child = createRoute({ getParentRoute: () => privateRoute, path: "child", staticData: { sitemap: true } });
    const router = createRouter({ routeTree: root.addChildren([privateRoute.addChildren([child])]) });
    expect(sitemapStaticPaths(router)).toEqual([]);
    expect(isSitemapRouteIncluded(child)).toBe(false);
  });
  it("uses the public custom domain without inventing a lastmod timestamp", () => {
    const xml = sitemapXML("https://schulomat.ruthluebke.de", [{ path: "/" }]);
    expect(xml).toContain("<loc>https://schulomat.ruthluebke.de/</loc>");
    expect(xml).not.toContain("lastmod");
  });
  it("rejects external paths instead of leaking links from another origin", () => {
    expect(() => sitemapXML("https://schulomat.ruthluebke.de", [{ path: "//external.example/" }])).toThrow("Invalid sitemap path");
  });
});