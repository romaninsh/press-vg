// URLs for every WordPress permalink structure (chunk 07 notes/routing.md).
// linkTo builds the link WordPress would print (get_permalink, get_page_link, get_term_link,
// get_author_posts_url, get_*_link, get_search_link, get_pagenum_link); resolve turns a
// location back into a route, in WordPress's rule order. Links are paths on the SPA's own
// origin: the stored `home` option is never used as a host.

export interface PermalinkSettings {
  permalink_structure: string;
  category_base: string;
  tag_base: string;
  show_on_front: string;
  page_on_front: number;
  page_for_posts: number;
  default_category?: number;
}

export interface TermLite { id: number; slug: string; parent: number; name?: string; taxonomy?: string; description?: string }
export interface PageLite { id: number; post_name: string; post_parent: number }
export interface PostLite {
  id: number;
  post_name: string;
  post_date: string; // `YYYY-MM-DD HH:MM:SS`, site time
  author_nicename?: string;
  categories?: TermLite[];
}

export interface LinkContext {
  settings: PermalinkSettings;
  /** categories (and tags) for parent paths; pages for page paths */
  terms?: TermLite[];
  pages?: PageLite[];
}

const TAGS = ["%year%", "%monthnum%", "%day%", "%hour%", "%minute%", "%second%", "%postname%", "%post_id%", "%category%", "%author%"];

export const isPlain = (s: PermalinkSettings) => !s.permalink_structure;

/** WP_Rewrite->front: the static text before the first tag. */
export function frontOf(structure: string): string {
  const i = structure.indexOf("%");
  return i < 0 ? "" : structure.slice(0, i);
}

const clean = (path: string) => ("/" + path).replace(/\/{2,}/g, "/");
const trailing = (s: PermalinkSettings) => s.permalink_structure.endsWith("/");

/** user_trailingslashit */
function slashit(path: string, s: PermalinkSettings): string {
  const p = path.replace(/\/+$/, "");
  if (p === "") return "/";
  return trailing(s) ? p + "/" : p;
}

/** WP_Rewrite->use_verbose_page_rules */
export const verbosePages = (structure: string) => /^[^%]*%(?:postname|category|tag|author)%/.test(structure);

/** get_date_permastruct without the leading front's duplicate slashes: front (+ date/) + y/m/d. */
export function dateFront(structure: string): string {
  let front = frontOf(structure);
  const tokens = structure.match(/%.+?%/g) ?? [];
  for (let i = 0; i < tokens.length && i < 3; i++) {
    if (tokens[i] === "%post_id%") { front += "date/"; break; }
  }
  return front;
}

function categoryBase(s: PermalinkSettings): string {
  const b = (s.category_base ?? "").replace(/^\/+|\/+$/g, "");
  return b ? clean(b + "/") : clean(frontOf(s.permalink_structure) + "category/");
}

function tagBase(s: PermalinkSettings): string {
  const b = (s.tag_base ?? "").replace(/^\/+|\/+$/g, "");
  return b ? clean(b + "/") : clean(frontOf(s.permalink_structure) + "tag/");
}

const authorBase = (s: PermalinkSettings) => clean(frontOf(s.permalink_structure) + "author/");

/** The slug path of a hierarchical term or page: `parent/child`. */
export function termPath(id: number, all: TermLite[] | undefined): string {
  const out: string[] = [];
  let cur = all?.find((t) => t.id === id);
  const seen = new Set<number>();
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    out.unshift(cur.slug);
    const parent = cur.parent;
    cur = parent ? all?.find((t) => t.id === parent && (t.taxonomy ?? "category") === (cur!.taxonomy ?? "category")) : undefined;
  }
  return out.join("/");
}

/** get_page_uri */
export function pagePath(id: number, pages: PageLite[] | undefined): string {
  const out: string[] = [];
  let cur = pages?.find((p) => p.id === id);
  const seen = new Set<number>();
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    out.unshift(cur.post_name);
    const parent = cur.post_parent;
    cur = parent ? pages?.find((p) => p.id === parent) : undefined;
  }
  return out.join("/");
}

/** The category a post's `%category%` uses: its lowest term_id, with its parents. */
function postCategory(post: PostLite, ctx: LinkContext): string {
  const cats = [...(post.categories ?? [])].sort((a, b) => a.id - b.id);
  const first = cats[0];
  if (first) {
    const all = ctx.terms?.length ? ctx.terms : cats;
    const p = termPath(first.id, all);
    return p || first.slug;
  }
  const d = ctx.settings.default_category;
  if (d) return termPath(d, ctx.terms) || "uncategorized";
  return "uncategorized";
}

export function postLink(post: PostLite, ctx: LinkContext): string {
  const s = ctx.settings;
  if (isPlain(s)) return `/?p=${post.id}`;
  const [date = "", time = ""] = (post.post_date ?? "").split(" ");
  const [y = "", m = "", d = ""] = date.split("-");
  const [hh = "", mm = "", ss = ""] = time.split(":");
  const st = s.permalink_structure;
  const values: Record<string, string> = {
    "%year%": y, "%monthnum%": m, "%day%": d, "%hour%": hh, "%minute%": mm, "%second%": ss,
    "%postname%": post.post_name, "%post_id%": String(post.id),
    "%category%": st.includes("%category%") ? postCategory(post, ctx) : "",
    "%author%": post.author_nicename ?? "",
  };
  let link = st;
  for (const t of TAGS) link = link.split(t).join(values[t] ?? "");
  return slashit(clean(link), s);
}

export function pageLink(id: number, ctx: LinkContext): string {
  const s = ctx.settings;
  if (s.show_on_front === "page" && s.page_on_front === id) return "/";
  if (isPlain(s)) return `/?page_id=${id}`;
  const path = pagePath(id, ctx.pages);
  if (!path) return `/?page_id=${id}`;
  return slashit(clean(path), s);
}

export function categoryLink(id: number, ctx: LinkContext): string {
  const s = ctx.settings;
  if (isPlain(s)) return `/?cat=${id}`;
  return slashit(categoryBase(s) + termPath(id, ctx.terms), s);
}

export function tagLink(slug: string, ctx: LinkContext): string {
  const s = ctx.settings;
  if (isPlain(s)) return `/?tag=${encodeURIComponent(slug)}`;
  return slashit(tagBase(s) + slug, s);
}

export function authorLink(id: number, nicename: string, ctx: LinkContext): string {
  const s = ctx.settings;
  if (isPlain(s)) return `/?author=${id}`;
  return slashit(authorBase(s) + nicename, s);
}

export function dateLink(ctx: LinkContext, year: string, month?: string, day?: string): string {
  const s = ctx.settings;
  if (isPlain(s)) return `/?m=${year}${month ?? ""}${month && day ? day : ""}`;
  let p = clean(dateFront(s.permalink_structure) + year);
  if (month) p += "/" + month.padStart(2, "0");
  if (month && day) p += "/" + day.padStart(2, "0");
  return slashit(p, s);
}

export function searchLink(term: string, ctx: LinkContext): string {
  const enc = encodeURIComponent(term).replace(/%20/g, "+");
  if (isPlain(ctx.settings)) return `/?s=${enc}`;
  return slashit(`/search/${enc.replace(/%2F/gi, "/")}`, ctx.settings);
}

/** get_pagenum_link: page N of a list whose page-1 URL is `base`. */
export function pagedLink(base: string, n: number, ctx: LinkContext): string {
  if (n <= 1) return base;
  if (isPlain(ctx.settings) || base.includes("?")) {
    const [path, q = ""] = base.split("?");
    const params = new URLSearchParams(q);
    params.set("paged", String(n));
    return `${path}?${params.toString()}`;
  }
  return slashit(base.replace(/\/+$/, "") + `/page/${n}`, ctx.settings);
}

/** _wp_link_page: inner page N of a post split with <!--nextpage-->. */
export function innerPageLink(base: string, n: number, ctx: LinkContext): string {
  if (n <= 1) return base;
  if (isPlain(ctx.settings) || base.includes("?")) return `${base}${base.includes("?") ? "&" : "?"}page=${n}`;
  return slashit(base.replace(/\/+$/, "") + `/${n}`, ctx.settings);
}

export type LinkKind =
  | { kind: "home" }
  | { kind: "post"; post: PostLite }
  | { kind: "page"; id: number }
  | { kind: "postsPage" }
  | { kind: "category"; id: number }
  | { kind: "tag"; slug: string }
  | { kind: "author"; id: number; nicename: string }
  | { kind: "year"; year: string }
  | { kind: "month"; year: string; month: string }
  | { kind: "day"; year: string; month: string; day: string }
  | { kind: "search"; term: string };

/** One entry point for every link the site shows. */
export function linkTo(k: LinkKind, ctx: LinkContext): string {
  switch (k.kind) {
    case "home": return "/";
    case "post": return postLink(k.post, ctx);
    case "page": return pageLink(k.id, ctx);
    case "postsPage": return ctx.settings.show_on_front === "page" && ctx.settings.page_for_posts ? pageLink(ctx.settings.page_for_posts, ctx) : "/";
    case "category": return categoryLink(k.id, ctx);
    case "tag": return tagLink(k.slug, ctx);
    case "author": return authorLink(k.id, k.nicename, ctx);
    case "year": return dateLink(ctx, k.year);
    case "month": return dateLink(ctx, k.year, k.month);
    case "day": return dateLink(ctx, k.year, k.month, k.day);
    case "search": return searchLink(k.term, ctx);
  }
}

// ---------------------------------------------------------------- resolving a location

export type Route =
  | { kind: "home"; paged: number }
  | { kind: "single"; id?: number; name?: string; year?: string; monthnum?: string; day?: string; page: number }
  | { kind: "page"; id?: number; path?: string; page: number; paged: number }
  | { kind: "category"; id?: number; path?: string; paged: number }
  | { kind: "tag"; slug: string; paged: number }
  | { kind: "author"; id?: number; nicename?: string; paged: number }
  | { kind: "date"; year: string; month?: string; day?: string; paged: number }
  | { kind: "search"; term: string; paged: number }
  | { kind: "attachment"; id: number }
  | { kind: "notfound" };

export interface Resolved { route: Route; fromQuery: boolean }

const int = (v: string | null | undefined) => {
  if (v == null || !/^\d+$/.test(v)) return undefined;
  return Number(v);
};
const pos = (v: string | null | undefined) => Math.max(1, int(v) ?? 1);
const reEscape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function fromQuery(q: URLSearchParams): Route | null {
  const paged = pos(q.get("paged"));
  if (q.has("s")) return { kind: "search", term: q.get("s") ?? "", paged };
  if (q.has("p")) { const id = int(q.get("p")); return id ? { kind: "single", id, page: pos(q.get("page")) } : { kind: "notfound" }; }
  if (q.has("name")) return { kind: "single", name: q.get("name") ?? "", page: pos(q.get("page")) };
  if (q.has("page_id")) { const id = int(q.get("page_id")); return id ? { kind: "page", id, page: pos(q.get("page")), paged } : { kind: "notfound" }; }
  if (q.has("pagename")) return { kind: "page", path: (q.get("pagename") ?? "").replace(/^\/+|\/+$/g, ""), page: pos(q.get("page")), paged };
  if (q.has("attachment_id")) { const id = int(q.get("attachment_id")); return id ? { kind: "attachment", id } : { kind: "notfound" }; }
  if (q.has("cat")) { const id = int((q.get("cat") ?? "").split(",")[0]); return id ? { kind: "category", id, paged } : { kind: "notfound" }; }
  if (q.has("category_name")) return { kind: "category", path: q.get("category_name") ?? "", paged };
  if (q.has("tag")) return { kind: "tag", slug: q.get("tag") ?? "", paged };
  if (q.has("author")) { const id = int(q.get("author")); return id ? { kind: "author", id, paged } : { kind: "notfound" }; }
  if (q.has("author_name")) return { kind: "author", nicename: q.get("author_name") ?? "", paged };
  const m = q.get("m");
  if (m != null) {
    if (!/^\d{4}(\d{2}(\d{2})?)?$/.test(m)) return { kind: "notfound" };
    return { kind: "date", year: m.slice(0, 4), month: m.slice(4, 6) || undefined, day: m.slice(6, 8) || undefined, paged };
  }
  if (q.has("year")) {
    const year = q.get("year") ?? "";
    const mon = q.get("monthnum") ?? undefined;
    const day = q.get("day") ?? undefined;
    return { kind: "date", year, month: mon ? mon.padStart(2, "0") : undefined, day: mon && day ? day.padStart(2, "0") : undefined, paged };
  }
  if (q.has("paged")) return { kind: "home", paged };
  return null;
}

/** The post structure as a pattern, with the names of its groups in order. */
function postPattern(structure: string): { re: RegExp; names: string[] } {
  const names: string[] = [];
  const body = structure.replace(/^\/+|\/+$/g, "");
  let src = "";
  let rest = body;
  while (rest) {
    const i = rest.indexOf("%");
    const j = i < 0 ? -1 : rest.indexOf("%", i + 1);
    if (i < 0 || j < 0) { src += reEscape(rest); break; }
    src += reEscape(rest.slice(0, i));
    const tag = rest.slice(i, j + 1);
    names.push(tag);
    src += tag === "%year%" ? "(\\d{4})"
      : tag === "%monthnum%" || tag === "%day%" || tag === "%hour%" || tag === "%minute%" || tag === "%second%" ? "(\\d{1,2})"
      : tag === "%post_id%" ? "(\\d+)"
      : tag === "%category%" ? "(.+?)"
      : "([^/]+)";
    rest = rest.slice(j + 1);
  }
  return { re: new RegExp(`^${src}(?:/(\\d+))?$`), names };
}

/**
 * A location (path and query string) as a route. `pages` decides page paths (the page list is
 * loaded whole); posts, terms and authors named by slug are looked up by the screen.
 */
export function resolve(pathname: string, search: string, settings: PermalinkSettings, pages: PageLite[]): Resolved {
  const q = new URLSearchParams(search);
  const fq = fromQuery(q);
  let path = "";
  try { path = decodeURIComponent(pathname); } catch { path = pathname; }
  path = path.replace(/^\/+|\/+$/g, "");
  if (fq && (path === "" || isPlain(settings))) return { route: fq, fromQuery: true };
  if (path === "" || path === "index.php") return { route: { kind: "home", paged: 1 }, fromQuery: false };
  if (isPlain(settings)) return { route: { kind: "notfound" }, fromQuery: false };

  const st = settings.permalink_structure;
  let paged = 1;
  const pm = path.match(/^(?:(.*)\/)?page\/(\d+)$/);
  if (pm) { paged = Math.max(1, Number(pm[2])); path = pm[1] ?? ""; }
  path = path.replace(/(?:^|\/)comment-page-\d+$/, "");
  if (path === "") return { route: { kind: "home", paged }, fromQuery: false };

  const strip = (b: string) => b.replace(/^\/+/, "");
  // category, tag (extra permastructs come first), then search, author, date
  const cb = strip(categoryBase(settings));
  if (path.startsWith(cb) && path.length > cb.length) {
    return { route: { kind: "category", path: path.slice(cb.length).replace(/\/+$/, ""), paged }, fromQuery: false };
  }
  const tb = strip(tagBase(settings));
  if (path.startsWith(tb) && path.length > tb.length && !path.slice(tb.length).includes("/")) {
    return { route: { kind: "tag", slug: path.slice(tb.length), paged }, fromQuery: false };
  }
  const sm = path.match(/^search\/(.+)$/);
  if (sm) return { route: { kind: "search", term: (sm[1] ?? "").replace(/\+/g, " "), paged }, fromQuery: false };
  const ab = strip(authorBase(settings));
  if (path.startsWith(ab) && path.length > ab.length && !path.slice(ab.length).includes("/")) {
    return { route: { kind: "author", nicename: path.slice(ab.length), paged }, fromQuery: false };
  }
  const df = reEscape(strip(clean(dateFront(st))));
  const dm = path.match(new RegExp(`^${df}(\\d{4})(?:/(\\d{1,2}))?(?:/(\\d{1,2}))?$`));
  if (dm) {
    return { route: { kind: "date", year: dm[1]!, month: dm[2]?.padStart(2, "0"), day: dm[2] && dm[3] ? dm[3].padStart(2, "0") : undefined, paged }, fromQuery: false };
  }

  const pageMatch = (): Route | null => {
    const m = path.match(/^(.+?)(?:\/(\d+))?$/);
    if (!m) return null;
    const p = m[1] ?? "";
    const hit = pages.find((pg) => pagePath(pg.id, pages) === p);
    if (hit) return { kind: "page", id: hit.id, path: p, page: m[2] ? Number(m[2]) : 1, paged };
    // a page path whose last part is a number is a page, not an inner page
    const whole = pages.find((pg) => pagePath(pg.id, pages) === path);
    return whole ? { kind: "page", id: whole.id, path, page: 1, paged } : null;
  };
  const postMatch = (): Route | null => {
    const { re, names } = postPattern(st);
    const m = path.match(re);
    if (!m) return null;
    const r: Extract<Route, { kind: "single" }> = { kind: "single", page: m[names.length + 1] ? Number(m[names.length + 1]) : 1 };
    names.forEach((n, i) => {
      const v = m[i + 1] ?? "";
      if (n === "%post_id%") r.id = Number(v);
      else if (n === "%postname%") r.name = v;
      else if (n === "%year%") r.year = v;
      else if (n === "%monthnum%") r.monthnum = v.padStart(2, "0");
      else if (n === "%day%") r.day = v.padStart(2, "0");
    });
    return r;
  };
  const route = verbosePages(st) ? (pageMatch() ?? postMatch()) : (postMatch() ?? pageMatch());
  return { route: route ?? { kind: "notfound" }, fromQuery: false };
}
