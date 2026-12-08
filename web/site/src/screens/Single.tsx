// A single post, a page, and the comments (single-and-page.md, comments.md).
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { observer, useCollection, useRecord, useWindow } from "@vantage-ui/client/react";
import { runAction, useDb } from "../db";
import { addHeld, forgetHeld, heldFor, loadCommenter, responsesTitle, saveCommenter, thread } from "../lib/comments";
import { splitPages, titleText } from "../lib/content";
import { authorLink, categoryLink, innerPageLink, pageLink, postLink, tagLink } from "../lib/permalinks";
import type { Unlocked } from "../lib/postpass";
import { toComment, toPost, type CommentView, type PostView } from "../lib/view";
import { CommentForm, CommentList } from "../components/comments";
import { FeaturedImage, PageLinks, PostMeta, PostNavigation, PostTags, PostTitle } from "../components/post";
import { useSite } from "../site";
import { PostBody, ProtectedGate } from "./Body";
import { useAttachments, useDocTitle } from "./hooks";
import { lite, MorePostsBlock } from "./Lists";
import { NotFoundScreen } from "./NotFound";

/** Replaces the address with the canonical link when they differ (no 301 from an SPA). */
function useCanonical(target: string | null, when: boolean) {
  const loc = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (!when || !target) return;
    const here = loc.pathname + loc.search;
    if (here !== target) navigate(target + loc.hash, { replace: true });
  }, [target, when, loc.pathname, loc.search, loc.hash, navigate]);
}

export const SingleById = observer(({ id, page, canonical }: { id: number; page: number; canonical: boolean }) => {
  const db = useDb();
  const ref = useMemo(() => db.posts.ref(String(id)), [db, id]);
  const { value, status } = useRecord(ref);
  if (status === "missing" || status === "error") return <NotFoundScreen />;
  if (!value) return <p className="site-loading">Loading…</p>;
  return <SinglePost post={toPost(value)} page={page} canonical={canonical} />;
});

export const SingleByName = observer(({ name, year, monthnum, day, page }: { name: string; year?: string; monthnum?: string; day?: string; page: number }) => {
  const db = useDb();
  const { items, loadState } = useCollection(db.posts.where({ post_name: name }).sort("post_date", "desc"));
  if ((loadState === "idle" || loadState === "loading") && !items.length) return <p className="site-loading">Loading…</p>;
  const rows = items.map(toPost);
  const hit = rows.find((p) => (!year || p.date.startsWith(year)) && (!monthnum || p.date.slice(5, 7) === monthnum) && (!day || p.date.slice(8, 10) === day)) ?? rows[0];
  if (!hit) return <NotFoundScreen />;
  return <SinglePost post={hit} page={page} canonical />;
});

function Adjacent({ post }: { post: PostView }) {
  const db = useDb();
  const site = useSite();
  const prev = useWindow(db.posts.where({ post_date: { lt: post.date } }).sort("post_date", "desc"), 0, 1);
  const next = useWindow(db.posts.where({ post_date: { gt: post.date } }).sort("post_date", "asc"), 0, 1);
  const p = prev.items[0] ? toPost(prev.items[0]) : null;
  const n = next.items[0] ? toPost(next.items[0]) : null;
  const t = (x: PostView) => (x.protected ? `Protected: ${x.title}` : x.title);
  return <PostNavigation previous={p && { title: t(p), href: postLink(lite(p), site.ctx) }} next={n && { title: t(n), href: postLink(lite(n), site.ctx) }} />;
}
const AdjacentPosts = observer(Adjacent);

export const SinglePost = observer(({ post, page, canonical }: { post: PostView; page: number; canonical: boolean }) => {
  const site = useSite();
  const link = postLink(lite(post), site.ctx);
  useDocTitle(post.protected ? `Protected: ${post.title}` : post.title);
  const pages = splitPages(post.content).length;
  useCanonical(innerPageLink(link, page, site.ctx), canonical && site.settings.permalink_structure !== "");
  const att = useAttachments([post]);
  if (!post.protected && page > pages) return <NotFoundScreen />;
  const cats = [...post.categories].sort((a, b) => (a.name ?? "").localeCompare(b.name ?? "")).map((c) => ({ name: c.name ?? c.slug, href: categoryLink(c.id, site.ctx) }));
  const tags = post.tags.map((t) => ({ name: t.name ?? t.slug, href: tagLink(t.slug, site.ctx) }));
  return (
    <article className={`single post-${post.id}`}>
      <PostTitle post={post} level={1} className="single-title" />
      <FeaturedImage attachment={post.thumbnailId ? att.byId.get(post.thumbnailId) : null} />
      <PostMeta author={post.authorName} authorHref={authorLink(post.authorId, post.authorNicename, site.ctx)} categories={cats} />
      <ProtectedGate post={post} whileLocked={<AdjacentPosts post={post} />}>{(u, pw) => {
        const total = u ? splitPages(u.content).length : pages;
        return (
          <>
            <PostBody post={post} link={link} page={page} attachments={att.byId} children={att.children.get(post.id)} content={u?.content} />
            <PageLinks current={Math.min(page, total)} total={total} link={(n) => innerPageLink(link, n, site.ctx)} />
            <PostTags tags={tags} />
            <AdjacentPosts post={post} />
            <CommentsSection post={post} unlocked={u} password={pw} />
          </>
        );
      }}</ProtectedGate>
      <MorePostsBlock />
    </article>
  );
});

/** A page: featured image, title, content (no author line, no comments in this theme). */
export const PageScreen = observer(({ id, page, isFront }: { id: number; page: number; isFront?: boolean }) => {
  const site = useSite();
  const p = site.pages.find((x) => x.id === id);
  const att = useAttachments(p ? [p] : []);
  useDocTitle(p ? (p.protected ? `Protected: ${p.title}` : p.title) : null, !!isFront);
  if (!p) return <NotFoundScreen />;
  const link = pageLink(p.id, site.ctx);
  const total = splitPages(p.content).length;
  return (
    <article className={`page page-${p.id}`}>
      <FeaturedImage attachment={p.thumbnailId ? att.byId.get(p.thumbnailId) : null} />
      <PostTitle post={p} level={1} className="single-title" />
      <ProtectedGate post={p}>{(u) => (
        <>
          <PostBody post={p} link={link} page={page} attachments={att.byId} children={att.children.get(p.id)} content={u?.content} />
          <PageLinks current={Math.min(page, total)} total={u ? splitPages(u.content).length : total} link={(n) => innerPageLink(link, n, site.ctx)} />
        </>
      )}</ProtectedGate>
    </article>
  );
});

// ---------------------------------------------------------------- comments

const ApprovedComments = observer(({ post, render }: { post: PostView; render: (list: CommentView[]) => JSX.Element }) => {
  const db = useDb();
  const { items } = useCollection(db.comments.where({ comment_post_ID: post.id }).sort("comment_date", "asc"));
  return render(items.map(toComment));
});

/** The comments of a post: heading, threaded list, the form (or why there is none). */
export function CommentsSection({ post, unlocked, password }: { post: PostView; unlocked: Unlocked | null; password: string | null }) {
  if (post.type !== "post") return null;
  if (unlocked) return <CommentsBlock post={post} approved={unlocked.comments.map(toComment)} password={password} />;
  return <ApprovedComments post={post} render={(list) => <CommentsBlock post={post} approved={list} password={null} />} />;
}

function CommentsBlock({ post, approved, password }: { post: PostView; approved: CommentView[]; password: string | null }) {
  const db = useDb();
  const site = useSite();
  const s = site.settings;
  const [replyTo, setReplyTo] = useState<{ id: number; author: string } | null>(null);
  const [mine, setMine] = useState<CommentView[]>([]);
  const [held, setHeld] = useState<CommentView[]>(() => heldFor(post.id));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollTo = useRef<number | null>(null);

  const approvedIds = approved.map((c) => c.id);
  useEffect(() => { forgetHeld(held.filter((h) => approvedIds.includes(h.id)).map((h) => h.id)); },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [approvedIds.join(",")]);
  useEffect(() => {
    if (scrollTo.current == null) return;
    document.getElementById(`comment-${scrollTo.current}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    scrollTo.current = null;
  });

  const extra = [...mine, ...held].filter((c) => !approvedIds.includes(c.id));
  const all = [...approved, ...extra];
  const nodes = thread(all, s.thread_comments, s.thread_comments ? s.thread_comments_depth : 1, s.comment_order);
  const count = approved.length + mine.filter((c) => !approvedIds.includes(c.id)).length;
  const open = post.commentsOpen;
  const title = titleText(post.title);

  const form = (
    <CommentForm key={replyTo?.id ?? 0} replyToAuthor={replyTo?.author ?? null} onCancelReply={() => setReplyTo(null)}
      requireNameEmail={s.require_name_email} showCookiesOptIn={s.show_comments_cookies_opt_in}
      initial={loadCommenter()} busy={busy} error={error}
      onSubmit={async (v) => {
        setBusy(true);
        setError(null);
        const r = await runAction<{ id: number; status: string; comment: Record<string, unknown> }>(db, "site_comment_submit", {
          post_id: post.id, parent: replyTo?.id ?? 0, author: v.author, email: v.email, url: v.url, comment: v.comment,
          user_agent: navigator.userAgent, post_password: password ?? "",
        });
        setBusy(false);
        if (!r.ok) { setError(r.message); return false; }
        saveCommenter(v.remember ? { author: v.author, email: v.email, url: v.url } : null);
        const c = toComment({ ...r.value.comment, comment_type: "comment", by_post_author: 0 });
        if (r.value.status === "approved") setMine((m) => [...m, c]);
        else { addHeld(c); setHeld(heldFor(post.id)); }
        scrollTo.current = c.id;
        setReplyTo(null);
        return true;
      }} />
  );
  const bottom = !open
    ? (count > 0 ? <p className="comments-closed">Comments are closed.</p> : null)
    : s.comment_registration ? <p className="must-log-in">You must be logged in to post a comment.</p>
    : replyTo ? null : form;

  if (!open && count === 0 && extra.length === 0) return null;
  return (
    <section id="comments" className="comments">
      <h2 className="comments-heading">Comments</h2>
      {count > 0 && <h3 className="comments-title">{responsesTitle(count, title)}</h3>}
      <CommentList nodes={nodes} dateFormat={s.date_format} timeFormat={s.time_format} showAvatars={s.show_avatars}
        maxDepth={s.thread_comments ? s.thread_comments_depth : 1} canReply={open && s.thread_comments && !s.comment_registration}
        replyTo={replyTo?.id ?? null} onReply={(id, author) => setReplyTo({ id, author })} form={form} siteUrls={site.siteUrls} />
      {bottom}
    </section>
  );
}
