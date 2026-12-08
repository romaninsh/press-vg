// The navigation post's items as links (09-menus notes/header-contract.md "Rendering rules"),
// and the page-list fallback.
import type { NavItem } from "./blocks";
import { categoryLink, pageLink, postLink, tagLink, type LinkContext, type PostLite, type TermLite } from "./permalinks";

export interface NavLinkOut {
  key: string;
  label: string;
  href: string;
  external?: boolean;
  newTab?: boolean;
  rel?: string;
  title?: string;
  description?: string;
  children: NavLinkOut[];
  search?: { label: string; buttonText: string };
}

export interface PageNode { id: number; title: string; parent: number; menu_order: number }

/** Published pages by menu_order then title, children as submenus (wp:page-list). */
export function pageList(pages: PageNode[], ctx: LinkContext, parent = 0, depth = 0): NavLinkOut[] {
  if (depth > 10) return [];
  return pages
    .filter((p) => p.parent === parent)
    .sort((a, b) => a.menu_order - b.menu_order || a.title.localeCompare(b.title))
    .map((p) => ({ key: `page-${p.id}`, label: escapeText(p.title), href: pageLink(p.id, ctx), children: pageList(pages, ctx, p.id, depth + 1) }));
}

const escapeText = (t: string) => t; // titles are HTML already (sanitized when shown)

/** Absolute links to the site itself become paths on this origin. */
export function localUrl(url: string, siteUrls: string[]): { href: string; external: boolean } {
  for (const u of siteUrls.filter(Boolean)) {
    const base = u.replace(/\/+$/, "");
    if (url === base) return { href: "/", external: false };
    if (url.startsWith(base + "/") || url.startsWith(base + "?") || url.startsWith(base + "#")) {
      return { href: url.slice(base.length) || "/", external: false };
    }
  }
  if (url.startsWith("/") && !url.startsWith("//")) return { href: url, external: false };
  return { href: url, external: true };
}

export interface NavData {
  ctx: LinkContext;
  siteUrls: string[];
  pages: PageNode[];
  posts: Map<number, PostLite>;
  terms: TermLite[];
}

/** Every item of the navigation post; an empty result means the page list is shown instead. */
export function resolveNav(items: NavItem[], d: NavData, prefix = "n"): NavLinkOut[] {
  const out: NavLinkOut[] = [];
  items.forEach((it, i) => {
    const key = `${prefix}-${i}`;
    if (it.type === "page-list") { out.push(...pageList(d.pages, d.ctx)); return; }
    if (it.type === "home-link") { out.push({ key, label: it.label, href: "/", children: [] }); return; }
    if (it.type === "search") { out.push({ key, label: it.label, href: "", children: [], search: { label: it.label, buttonText: it.buttonText } }); return; }
    let href: string | null = null;
    let external = false;
    if (it.kind === "post-type" && it.id) {
      if (it.linkType === "page") {
        href = d.pages.some((p) => p.id === it.id) ? pageLink(it.id, d.ctx) : null;
      } else {
        const p = d.posts.get(it.id);
        href = p ? postLink(p, d.ctx) : null;
      }
    } else if (it.kind === "taxonomy" && it.id) {
      const t = d.terms.find((x) => x.id === it.id);
      href = !t ? null : t.taxonomy === "post_tag" || it.linkType === "tag" ? tagLink(t.slug, d.ctx) : categoryLink(t.id, d.ctx);
    } else if (it.url) {
      const l = localUrl(it.url, d.siteUrls);
      href = l.href;
      external = l.external;
    }
    const children = resolveNav(it.children, d, key);
    if (href === null) return;   // a target that isn't published (or is gone) is hidden
    out.push({ key, label: it.label, href, external, newTab: it.newTab, rel: it.rel, title: it.title, description: it.description, children });
  });
  return out;
}

/** The ids of posts (not pages) the items link to, to look them up. */
export function navPostIds(items: NavItem[]): number[] {
  const ids: number[] = [];
  for (const it of items) {
    if (it.type !== "link") continue;
    if (it.kind === "post-type" && it.id && it.linkType !== "page") ids.push(it.id);
    ids.push(...navPostIds(it.children));
  }
  return ids;
}
