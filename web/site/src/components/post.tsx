// Pieces of a post: title, featured image, "Written by … in …", tags, the password form,
// post navigation, "Pages: 1 2", "More posts", and the list summary (lists.md, single-and-page.md).
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { sanitize, wptexturize } from "../lib/content";
import { attachmentSrc, srcset, type AttachmentLite } from "../lib/media";
import { displayTitle, type PostView } from "../lib/view";
import { Html, PostDate } from "./basics";

export const titleHtml = (t: string) => sanitize(wptexturize(t));

export function PostTitle({ post, href, level = 2, className = "" }: { post: PostView; href?: string; level?: 1 | 2 | 3; className?: string }) {
  const H = `h${level}` as "h1" | "h2" | "h3";
  const inner = <Html as="span" html={titleHtml(displayTitle(post))} />;
  return <H className={`post-title ${className}`}>{href ? <Link to={href}>{inner}</Link> : inner}</H>;
}

/** The featured image, 3:2, `large` with every size in srcset. */
export function FeaturedImage({ attachment, href, title }: { attachment: AttachmentLite | null | undefined; href?: string; title?: string }) {
  if (!attachment?.file) return null;
  const src = attachmentSrc(attachment, "large");
  const img = (
    <img src={src.url} srcSet={srcset(attachment)} sizes="(max-width: 645px) 100vw, 645px"
      width={src.width || undefined} height={src.height || undefined} alt={attachment.alt ?? ""} loading="lazy" decoding="async" />
  );
  return (
    <figure className="featured-image">
      {href ? <Link to={href} aria-label={title ? `Read: ${title}` : undefined}>{img}</Link> : img}
    </figure>
  );
}

export interface TermLink { name: string; href: string }

/** "Written by <author> in <categories>" (the hidden-written-by pattern). */
export function PostMeta({ author, authorHref, categories }: { author: string; authorHref: string; categories: TermLink[] }) {
  return (
    <div className="post-meta">
      Written by <Link to={authorHref}>{author}</Link>
      {categories.length > 0 && <> in {categories.map((c, i) => <span key={c.href}>{i > 0 && ", "}<Link to={c.href}><Html as="span" html={titleHtml(c.name)} /></Link></span>)}</>}
    </div>
  );
}

export function PostTags({ tags }: { tags: TermLink[] }) {
  if (!tags.length) return null;
  return (
    <div className="post-tags">
      {tags.map((t) => <Link key={t.href} to={t.href} rel="tag" className="tag-pill"><Html as="span" html={titleHtml(t.name)} /></Link>)}
    </div>
  );
}

/** "← older" on the left, "newer →" on the right. */
export function PostNavigation({ previous, next }: { previous?: { title: string; href: string } | null; next?: { title: string; href: string } | null }) {
  if (!previous && !next) return null;
  return (
    <nav className="post-navigation wide" aria-label="Posts">
      <div className="nav-previous">{previous && <Link to={previous.href} rel="prev"><span aria-hidden="true">← </span><Html as="span" html={titleHtml(previous.title)} /></Link>}</div>
      <div className="nav-next">{next && <Link to={next.href} rel="next"><Html as="span" html={titleHtml(next.title)} /><span aria-hidden="true"> →</span></Link>}</div>
    </nav>
  );
}

/** wp_link_pages: "Pages: 1 2 3", the current one plain. */
export function PageLinks({ current, total, link }: { current: number; total: number; link: (n: number) => string }) {
  if (total <= 1) return null;
  return (
    <div className="page-links">
      Pages:{" "}
      {Array.from({ length: total }, (_, i) => i + 1).map((n) => n === current
        ? <span key={n} className="post-page-numbers current" aria-current="page">{n}</span>
        : <Link key={n} className="post-page-numbers" to={link(n)}>{n}</Link>)}
    </div>
  );
}

/** get_the_password_form, with our line under the field when the password is wrong. */
export function PasswordForm({ postId, busy, error, onSubmit }: { postId: number; busy?: boolean; error?: string | null; onSubmit: (password: string) => void }) {
  const [pw, setPw] = useState("");
  const id = `pwbox-${postId}`;
  return (
    <form className="post-password-form" onSubmit={(e) => { e.preventDefault(); onSubmit(pw); }}>
      <p>This content is password-protected. To view it, please enter the password below.</p>
      <p className="post-password-row">
        <label htmlFor={id}>Password: <input id={id} name="post_password" type="password" spellCheck={false} size={20} value={pw} onChange={(e) => setPw(e.target.value)} /></label>
        <button type="submit" className="button" disabled={busy}>Enter</button>
      </p>
      {error && <p role="alert" className="form-error">{error}</p>}
    </form>
  );
}

export interface MoreItem { id: number; title: string; href: string; date: string }

/** "MORE POSTS": title on the left, date on the right, hairlines between. */
export function MorePosts({ items, dateFormat }: { items: MoreItem[]; dateFormat: string }) {
  if (!items.length) return null;
  return (
    <section className="more-posts wide" aria-labelledby="more-posts-heading">
      <h2 id="more-posts-heading" className="more-posts-heading">More posts</h2>
      <ul>
        {items.map((p) => (
          <li key={p.id}>
            <h3 className="more-posts-title"><Link to={p.href}><Html as="span" html={titleHtml(p.title)} /></Link></h3>
            <PostDate date={p.date} format={dateFormat} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** One post in a list: image, title, teaser (or the password form), date. */
export function PostSummary({ post, href, image, body, dateFormat }: {
  post: PostView; href: string; image?: ReactNode; body: ReactNode; dateFormat: string;
}) {
  return (
    <article className={`post-summary${post.sticky ? " sticky" : ""}`}>
      {image}
      <PostTitle post={post} href={href} level={2} />
      <div className="post-summary-body">{body}</div>
      <PostDate date={post.date} format={dateFormat} href={href} />
    </article>
  );
}
