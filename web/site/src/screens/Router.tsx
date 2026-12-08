// Every location to a screen (routing.md): resolve(), canonical replaceState, the static front
// page and the posts page, archives, search, ?attachment_id=, 404.
import { useEffect, useMemo } from "react";
import { useLocation, useNavigate } from "react-router";
import { observer, useCollection, useRecord } from "@vantage-ui/client/react";
import { useDb } from "../db";
import { formatDate } from "../lib/date";
import { uploadUrl } from "../lib/media";
import { linkTo, pagedLink, pageLink, pagePath, resolve, type Route } from "../lib/permalinks";
import { useSite, termById, termBySlug } from "../site";
import { ArchiveList, HomeList, SearchScreen } from "./Lists";
import { NotFoundScreen } from "./NotFound";
import { PageScreen, SingleById, SingleByName } from "./Single";

function useReplace(target: string | null, when = true) {
  const loc = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (!when || !target) return;
    if (loc.pathname + loc.search !== target) navigate(target + loc.hash, { replace: true });
  }, [target, when, loc.pathname, loc.search, loc.hash, navigate]);
}

const AttachmentRedirect = observer(({ id }: { id: number }) => {
  const db = useDb();
  const ref = useMemo(() => db.attachments.ref(String(id)), [db, id]);
  const { value, status } = useRecord(ref);
  useEffect(() => { if (value?.file) window.location.replace(uploadUrl(value.file)); }, [value?.file]);
  if (status === "missing" || status === "error") return <NotFoundScreen />;
  return <p className="site-loading">Loading…</p>;
});

type AuthorRow = { id: string; display_name: string | null; user_nicename: string | null; description: string | null };

const AuthorById = observer(({ id, paged, canonical }: { id: number; paged: number; canonical: boolean }) => {
  const db = useDb();
  const ref = useMemo(() => db.authors.ref(String(id)), [db, id]);
  const { value, status } = useRecord(ref);
  return <AuthorArchive a={value} loaded={status === "missing" || status === "error" || !!value} paged={paged} canonical={canonical} />;
});

const AuthorByName = observer(({ nicename, paged }: { nicename: string; paged: number }) => {
  const db = useDb();
  const { items, loadState } = useCollection(db.authors.where({ user_nicename: nicename }));
  return <AuthorArchive a={items[0]} loaded={loadState !== "idle" && loadState !== "loading"} paged={paged} canonical={false} />;
});

const AuthorArchive = observer(({ a, loaded, paged, canonical }: { a: AuthorRow | undefined; loaded: boolean; paged: number; canonical: boolean }) => {
  const site = useSite();
  const base = a ? linkTo({ kind: "author", id: Number(a.id), nicename: a.user_nicename ?? "" }, site.ctx) : null;
  useReplace(base ? pagedLink(base, paged, site.ctx) : null, canonical);
  if (!a) return loaded ? <NotFoundScreen /> : <p className="site-loading">Loading…</p>;
  return <ArchiveList heading={`Author: ${a.display_name ?? ""}`} description={a.description ?? undefined}
    where={{ post_author: Number(a.id) }} paged={paged} base={base!} />;
});

export const SiteRoutes = observer(() => {
  const loc = useLocation();
  const site = useSite();
  const s = site.settings;
  const { route, fromQuery } = resolve(loc.pathname, loc.search, s, site.pageLites);
  const pretty = s.permalink_structure !== "";
  const canonical = fromQuery && pretty;
  const target = canonicalOf(route, site);
  useReplace(target, canonical || route.kind === "category" || route.kind === "page");
  return <Screen key={loc.pathname + loc.search} route={route} canonical={canonical} />;
});

/** The canonical address of list and page routes (single posts canonicalise themselves). */
function canonicalOf(r: Route, site: ReturnType<typeof useSite>): string | null {
  const ctx = site.ctx;
  const paged = "paged" in r ? r.paged : 1;
  switch (r.kind) {
    case "home": return pagedLink("/", r.paged, ctx);
    case "page": {
      const id = r.id;
      if (!id || !site.pages.some((p) => p.id === id)) return null;
      const base = pageLink(id, ctx);
      if (r.page > 1) return null;
      return site.settings.show_on_front === "page" && site.settings.page_for_posts === id ? pagedLink(base, paged, ctx) : base;
    }
    case "category": {
      const t = r.id ? termById(site, r.id, "category") : termBySlug(site, (r.path ?? "").split("/").pop() ?? "", "category");
      return t ? pagedLink(linkTo({ kind: "category", id: t.id }, ctx), paged, ctx) : null;
    }
    case "tag": return pagedLink(linkTo({ kind: "tag", slug: r.slug }, ctx), paged, ctx);
    case "date": return pagedLink(r.day ? linkTo({ kind: "day", year: r.year, month: r.month!, day: r.day }, ctx)
      : r.month ? linkTo({ kind: "month", year: r.year, month: r.month }, ctx) : linkTo({ kind: "year", year: r.year }, ctx), paged, ctx);
    case "search": return pagedLink(linkTo({ kind: "search", term: r.term }, ctx), paged, ctx);
    default: return null;
  }
}

function Screen({ route: r, canonical }: { route: Route; canonical: boolean }) {
  const site = useSite();
  const s = site.settings;
  switch (r.kind) {
    case "home":
      if (s.show_on_front === "page" && s.page_on_front && site.pages.some((p) => p.id === s.page_on_front)) {
        return <PageScreen id={s.page_on_front} page={1} isFront />;
      }
      return <HomeList paged={r.paged} base="/" />;
    case "single":
      if (r.id) return <SingleById id={r.id} page={r.page} canonical={canonical} />;
      if (r.name) return <SingleByName name={r.name} year={r.year} monthnum={r.monthnum} day={r.day} page={r.page} />;
      return <NotFoundScreen />;
    case "page": {
      const id = r.id ?? site.pageLites.find((p) => r.path && pagePath(p.id, site.pageLites) === r.path)?.id;
      if (!id) return <NotFoundScreen />;
      if (s.show_on_front === "page" && s.page_for_posts === id) {
        const pg = site.pages.find((p) => p.id === id);
        return <HomeList paged={r.paged} base={pageLink(id, site.ctx)} heading={pg?.title ?? "Blog"} />;
      }
      return <PageScreen id={id} page={r.page} isFront={s.show_on_front === "page" && s.page_on_front === id} />;
    }
    case "category": {
      const t = r.id ? termById(site, r.id, "category") : termBySlug(site, (r.path ?? "").split("/").pop() ?? "", "category");
      if (!t) return <NotFoundScreen />;
      return <ArchiveList heading={`Category: ${t.name ?? t.slug}`} description={t.description || undefined}
        where={{ category_tree_ids: { like: `,${t.id},` } }} paged={r.paged} base={linkTo({ kind: "category", id: t.id }, site.ctx)} />;
    }
    case "tag": {
      const t = termBySlug(site, r.slug, "post_tag");
      if (!t) return <NotFoundScreen />;
      return <ArchiveList heading={`Tag: ${t.name ?? t.slug}`} description={t.description || undefined} where={{ tag_ids: { like: `,${t.id},` } }} paged={r.paged}
        base={linkTo({ kind: "tag", slug: t.slug }, site.ctx)} />;
    }
    case "author":
      return r.id ? <AuthorById id={r.id} paged={r.paged} canonical={canonical} />
        : <AuthorByName nicename={r.nicename ?? ""} paged={r.paged} />;
    case "date": {
      const y = r.year, m = r.month, d = r.day;
      if (m && (Number(m) < 1 || Number(m) > 12)) return <NotFoundScreen />;
      const text = `${y}-${m ?? "01"}-${d ?? "01"} 00:00:00`;
      const heading = d ? `Day: ${formatDate(s.date_format, text)}` : m ? `Month: ${formatDate("F Y", text)}` : `Year: ${y}`;
      const where = d ? { day: `${y}${m}${d}` } : m ? { month: `${y}${m}` } : { year: y };
      const base = d ? linkTo({ kind: "day", year: y, month: m!, day: d }, site.ctx) : m ? linkTo({ kind: "month", year: y, month: m }, site.ctx) : linkTo({ kind: "year", year: y }, site.ctx);
      return <ArchiveList heading={heading} where={where} paged={r.paged} base={base} />;
    }
    case "search":
      return <SearchScreen term={r.term} paged={r.paged} />;
    case "attachment":
      return <AttachmentRedirect id={r.id} />;
    default:
      return <NotFoundScreen />;
  }
}
