// What every screen needs: the settings, the page list, the terms, the link context.
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { observer, useCollection } from "@vantage-ui/client/react";
import { useDb } from "./db";
import type { LinkContext, PageLite, TermLite } from "./lib/permalinks";
import { DEFAULT_SETTINGS, toPage, toSettings, type PostView, type SiteSettings } from "./lib/view";

export interface Site {
  settings: SiteSettings;
  pages: PostView[];
  pageLites: PageLite[];
  terms: TermLite[];
  ctx: LinkContext;
  siteUrls: string[];
  navigationMarkup: string | null;
}

export function makeSite(settings: SiteSettings, pages: PostView[], terms: TermLite[], navigationMarkup: string | null): Site {
  const pageLites = pages.map((p) => ({ id: p.id, post_name: p.name, post_parent: p.parent }));
  return {
    settings, pages, pageLites, terms, navigationMarkup,
    ctx: { settings, terms, pages: pageLites },
    siteUrls: [settings.home, settings.siteurl].filter(Boolean),
  };
}

const SiteContext = createContext<Site>(makeSite(DEFAULT_SETTINGS, [], [], null));

export const useSite = () => useContext(SiteContext);

export function SiteProvider({ site, children }: { site: Site; children: ReactNode }) {
  return <SiteContext.Provider value={site}>{children}</SiteContext.Provider>;
}

/** Reads the four small entities (loaded whole at connect) and provides them. */
export const LiveSiteProvider = observer(({ children }: { children: ReactNode }) => {
  const db = useDb();
  const settingsRows = useCollection(db.settings.where({}));
  // instant entities: the whole set is here; the page tree and the menus order it themselves
  const pageRows = useCollection(db.pages.where({}));
  const termRows = useCollection(db.terms.where({}));
  const navRows = useCollection(db.navigation.where({}));
  const settings = toSettings(settingsRows.items[0]);
  const pages = pageRows.items.map(toPage);
  const terms: TermLite[] = termRows.items.map((t) => ({
    id: Number(t.term_id ?? t.id), slug: t.slug ?? "", parent: t.parent ?? 0, name: t.name ?? "", taxonomy: t.taxonomy ?? "",
    description: t.description ?? "",
  }));
  const nav = navRows.items[0]?.post_content ?? null;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const site = useMemo(() => makeSite(settings, pages, terms, nav), [JSON.stringify(settings), pageRows.items, termRows.items, nav]);
  if (settingsRows.loadState === "loading" && !settingsRows.items.length) return <p className="site-loading">Loading…</p>;
  return <SiteProvider site={site}>{children}</SiteProvider>;
});

/** Term helpers over the loaded list. */
export const termById = (site: Site, id: number, taxonomy?: string) =>
  site.terms.find((t) => t.id === id && (!taxonomy || t.taxonomy === taxonomy));
export const termBySlug = (site: Site, slug: string, taxonomy: string) =>
  site.terms.find((t) => t.slug === slug && t.taxonomy === taxonomy);
