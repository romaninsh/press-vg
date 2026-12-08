// Home, the posts page, every archive and search (chunk 07 notes/lists.md). The server
// filters, sorts and pages; sticky posts come first on home page 1 only (questions A5).
import type { ReactNode } from "react";
import { useNavigate } from "react-router";
import { observer, useCollection, useWindow } from "@vantage-ui/client/react";
import { useDb } from "../db";
import { linkTo, pagedLink, pageLink, postLink, type PostLite } from "../lib/permalinks";
import { displayTitle, toPost, toResult, type PostView } from "../lib/view";
import { Html, Pagination, SearchForm } from "../components/basics";
import { FeaturedImage, MorePosts, PostSummary, titleHtml } from "../components/post";
import { useSite } from "../site";
import { PostBody, ProtectedGate } from "./Body";
import { useAttachments, useDocTitle } from "./hooks";
import { NotFoundScreen } from "./NotFound";

export const lite = (p: PostView): PostLite => ({ id: p.id, post_name: p.name, post_date: p.date, author_nicename: p.authorNicename, categories: p.categories });

export function useLinkOf() {
  const site = useSite();
  return (p: PostView) => (p.type === "page" ? pageLink(p.id, site.ctx) : postLink(lite(p), site.ctx));
}

/** The list itself: summaries, then pagination. */
export function PostList({ posts, current, total, base, empty }: { posts: PostView[]; current: number; total: number; base: string; empty?: ReactNode }) {
  const site = useSite();
  const linkOf = useLinkOf();
  const att = useAttachments(posts);
  if (!posts.length) return <>{empty}</>;
  return (
    <>
      <div className="post-list">
        {posts.map((p) => {
          const href = linkOf(p);
          return (
            <PostSummary key={`${p.type}-${p.id}`} post={p} href={href} dateFormat={site.settings.date_format}
              image={<FeaturedImage attachment={p.thumbnailId ? att.byId.get(p.thumbnailId) : null} href={href} title={p.title} />}
              body={<ProtectedGate post={p}>{(u) => (
                <PostBody post={p} link={href} teaser attachments={att.byId} children={att.children.get(p.id)} content={u?.content} />
              )}</ProtectedGate>} />
          );
        })}
      </div>
      <Pagination current={current} total={total} link={(n) => pagedLink(base, n, site.ctx)} />
    </>
  );
}

const NOTHING = "Sorry, but nothing was found. Please try a search with different keywords.";

function ListHeading({ heading, description, hidden }: { heading: string; description?: string; hidden?: boolean }) {
  return (
    <header className={`list-header${hidden ? " screen-reader-text" : ""}`}>
      <h1 className="list-title"><Html as="span" html={titleHtml(heading)} /></h1>
      {description && <Html className="list-description" html={titleHtml(description)} />}
    </header>
  );
}

/** Home (latest posts) or the posts page: sticky posts first on page 1. */
export const HomeList = observer(({ paged, base, heading = "Blog" }: { paged: number; base: string; heading?: string }) => {
  const db = useDb();
  const site = useSite();
  const ppp = site.settings.posts_per_page;
  useDocTitle(base === "/" ? null : heading, base === "/");
  const stickies = useCollection(db.posts.where({ sticky: 1 }).sort("post_date", "desc"));
  const page = useWindow(db.posts.where({ sticky: 0 }).sort("post_date", "desc"), (paged - 1) * ppp, ppp);
  const rest = page.items.filter((x): x is NonNullable<typeof x> => !!x).map(toPost);
  const total = Math.max(1, Math.ceil(page.length / ppp));
  if (page.settled && paged > 1 && rest.length === 0) return <NotFoundScreen />;
  const posts = paged === 1 ? [...stickies.items.map(toPost), ...rest] : rest;
  return (
    <div className="list-screen">
      <ListHeading heading={heading} />
      {!page.settled && !posts.length ? <p className="site-loading">Loading…</p>
        : <PostList posts={posts} current={paged} total={total} base={base} empty={<p>{NOTHING}</p>} />}
    </div>
  );
});

/** Category, tag, author and date archives: one filtered list, no sticky reordering. */
export const ArchiveList = observer(({ heading, description, where, paged, base }: {
  heading: string; description?: string; where: Record<string, unknown>; paged: number; base: string;
}) => {
  const db = useDb();
  const site = useSite();
  const ppp = site.settings.posts_per_page;
  useDocTitle(heading.replace(/^[^:]+: /, ""));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const page = useWindow(db.posts.where(where as any).sort("post_date", "desc"), (paged - 1) * ppp, ppp);
  const posts = page.items.filter((x): x is NonNullable<typeof x> => !!x).map(toPost);
  const total = Math.max(1, Math.ceil(page.length / ppp));
  if (page.settled && paged > 1 && posts.length === 0) return <NotFoundScreen />;
  return (
    <div className="list-screen">
      <ListHeading heading={heading} description={description} />
      {!page.settled && !posts.length ? <p className="site-loading">Loading…</p>
        : <PostList posts={posts} current={paged} total={total} base={base} empty={<p className="nothing-found">{NOTHING}</p>} />}
    </div>
  );
});

/** parse_search_terms: quoted phrases kept, words split on spaces; `-word` excludes. */
export function searchTerms(s: string): { include: string[]; exclude: string[] } {
  const include: string[] = [];
  const exclude: string[] = [];
  for (const m of s.matchAll(/"[^"]+"|[^\s"]+/g)) {
    let t = m[0].replace(/^"|"$/g, "").trim();
    if (!t) continue;
    const neg = t.startsWith("-") && t.length > 1;
    if (neg) t = t.slice(1);
    (neg ? exclude : include).push(t);
  }
  return { include, exclude };
}

/** Search results (posts and pages), "nothing found", then "More posts". */
export const SearchScreen = observer(({ term, paged }: { term: string; paged: number }) => {
  const db = useDb();
  const site = useSite();
  const navigate = useNavigate();
  const ppp = site.settings.posts_per_page;
  useDocTitle(`Search Results for “${term}”`);
  const { include } = searchTerms(term);
  let coll = db.search_results.sort("post_date", "desc");
  // `like` matches the text anywhere (the server adds the wildcards)
  for (const w of include) coll = coll.where({ haystack: { like: w } });
  const page = useWindow(coll, (paged - 1) * ppp, ppp);
  const posts = page.items.filter((x): x is NonNullable<typeof x> => !!x).map(toResult);
  const total = Math.max(1, Math.ceil(page.length / ppp));
  const base = linkTo({ kind: "search", term }, site.ctx);
  if (page.settled && paged > 1 && posts.length === 0) return <NotFoundScreen />;
  return (
    <div className="list-screen">
      <header className="list-header">
        <h1 className="list-title">Search results for: “{term}”</h1>
      </header>
      <SearchForm key={term} initial={term} onSearch={(t) => navigate(linkTo({ kind: "search", term: t }, site.ctx))} />
      {!page.settled && !posts.length ? <p className="site-loading">Loading…</p>
        : <PostList posts={posts} current={paged} total={total} base={base} empty={<p className="nothing-found">{NOTHING}</p>} />}
      <MorePostsBlock />
    </div>
  );
});

/** The latest posts, sticky ones first (lists.md "More posts"; six, as the original shows). */
const MORE_POSTS = 6;

export const MorePostsBlock = observer(() => {
  const db = useDb();
  const site = useSite();
  const linkOf = useLinkOf();
  const stickies = useWindow(db.posts.where({ sticky: 1 }).sort("post_date", "desc"), 0, MORE_POSTS);
  const latest = useWindow(db.posts.where({ sticky: 0 }).sort("post_date", "desc"), 0, MORE_POSTS);
  const all = [...stickies.items, ...latest.items].filter((x): x is NonNullable<typeof x> => !!x).map(toPost).slice(0, MORE_POSTS);
  return <MorePosts dateFormat={site.settings.date_format} items={all.map((p) => ({ id: p.id, title: displayTitle(p), href: linkOf(p), date: p.date }))} />;
});
