// Every page: skip link, header (title + navigation), main, footer.
import { useEffect, useMemo, type ReactNode } from "react";
import { applyLook, lookVars } from "../lib/look";
import { attachmentSrc, parseSizes, toAttachment, uploadUrl } from "../lib/media";
import { useLocation } from "react-router";
import { observer, useCollection } from "@vantage-ui/client/react";
import { useDb } from "../db";
import { parseNavigation } from "../lib/blocks";
import { navPostIds, pageList, resolveNav, type PageNode } from "../lib/nav";
import type { PostLite } from "../lib/permalinks";
import { toPost } from "../lib/view";
import { SiteFooter, SiteHeader, type NavLink } from "../components/chrome";
import { useSite } from "../site";
import { lite } from "./Lists";

/** The navigation post's links (or the page list) for the header and the footer. */
function useNavLinks(): NavLink[] {
  const db = useDb();
  const site = useSite();
  const items = useMemo(() => parseNavigation(site.navigationMarkup), [site.navigationMarkup]);
  const ids = navPostIds(items);
  const postRows = useCollection(db.posts.where({ ID: ids.length ? ids : [0] }));
  const posts = new Map<number, PostLite>();
  for (const r of postRows.items) { const p = toPost(r); posts.set(p.id, lite(p)); }
  const pages: PageNode[] = site.pages.map((p) => ({ id: p.id, title: p.title, parent: p.parent, menu_order: p.menuOrder ?? 0 }));
  if (!items.length) return pageList(pages, site.ctx);
  return resolveNav(items, { ctx: site.ctx, siteUrls: site.siteUrls, pages, posts, terms: site.terms });
}

/** The active style variation's colours and fonts (chunk 11 contract). */
function useLook() {
  const db = useDb();
  const content = (useCollection(db.global_styles.where({})).items[0] as unknown as { post_content?: string | null } | undefined)?.post_content;
  useEffect(() => applyLook(lookVars(content)), [content]);
}

/** wp_site_icon: <link rel="icon"> (32, 192) and apple-touch-icon (180), the full image when a size is missing. */
function useSiteIcon(iconId: number) {
  const db = useDb();
  const row = useCollection(db.attachments.where({ ID: iconId > 0 ? [iconId] : [0] })).items[0];
  const a = row && iconId > 0 ? toAttachment(row) : null;
  useEffect(() => {
    document.querySelectorAll("link[data-site-icon]").forEach((l) => l.remove());
    if (!a?.file) return;
    const pick = (size: number) => {
      const s = parseSizes(a.sizes).find((x) => x.width === size && x.height === size);
      return s ? attachmentSrc(a, s.name).url : uploadUrl(a.file);
    };
    for (const [rel, size] of [["icon", 32], ["icon", 192], ["apple-touch-icon", 180]] as const) {
      const l = document.createElement("link");
      l.rel = rel;
      l.href = pick(size);
      if (rel === "icon") l.setAttribute("sizes", `${size}x${size}`);
      l.setAttribute("data-site-icon", "");
      document.head.appendChild(l);
    }
  }, [a?.file, a?.sizes]);
}

export const Layout = observer(({ children }: { children: ReactNode }) => {
  const site = useSite();
  const loc = useLocation();
  const nav = useNavLinks();
  useLook();
  useSiteIcon(Number((site.settings as unknown as { site_icon?: number | string | null }).site_icon ?? 0) || 0);
  const isHome = loc.pathname === "/" && !loc.search;
  return (
    <div className="site">
      <a className="skip-link screen-reader-text" href="#main">Skip to content</a>
      <SiteHeader title={site.settings.blogname} isHome={isHome} nav={nav} />
      <main id="main" className="site-main">{children}</main>
      <SiteFooter title={site.settings.blogname} tagline={site.settings.blogdescription} nav={nav} year={new Date().getFullYear()} />
    </div>
  );
});
