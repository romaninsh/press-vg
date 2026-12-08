// The threaded comments list and the form (chunk 07 notes/comments.md).
import { useEffect, useRef, useState, type ReactNode } from "react";
import { renderComment } from "../lib/content";
import { formatDate, isoDate } from "../lib/date";
import type { Commenter, ThreadNode } from "../lib/comments";
import { Avatar, Html } from "./basics";
import { titleHtml } from "./post";

export interface CommentListProps {
  nodes: ThreadNode[];
  dateFormat: string;
  timeFormat: string;
  showAvatars: boolean;
  maxDepth: number;
  canReply: boolean;
  replyTo: number | null;
  onReply: (id: number, author: string) => void;
  form: ReactNode;      // the form, shown under the comment being replied to
  siteUrls: string[];
}

function CommentItem({ node, p }: { node: ThreadNode; p: CommentListProps }) {
  const c = node.comment;
  const author = c.authorUrl
    ? <a href={c.authorUrl} rel="external nofollow ugc" className="url"><Html as="span" html={titleHtml(c.author)} /></a>
    : <Html as="span" html={titleHtml(c.author || "Anonymous")} />;
  return (
    <li id={`comment-${c.id}`} className={`comment depth-${node.depth}${c.byPostAuthor ? " bypostauthor" : ""}${c.held ? " held" : ""}`}>
      <article className="comment-body">
        <div className="comment-head">
          {p.showAvatars && <Avatar name={c.author} />}
          <div>
            <a href={`#comment-${c.id}`} className="comment-date">
              <time dateTime={isoDate(c.date)} title={`${formatDate(p.dateFormat, c.date)} at ${formatDate(p.timeFormat, c.date)}`}>{formatDate(p.dateFormat, c.date)}</time>
            </a>
            <div className="comment-author">{author}</div>
          </div>
        </div>
        <div className="comment-main">
        {c.held && <p className="comment-awaiting-moderation">Your comment is awaiting moderation. This is a preview; your comment will be visible after it has been approved.</p>}
        <Html className="comment-content" html={renderComment(c.content, p.siteUrls)} />
        {p.canReply && !c.held && node.depth < p.maxDepth && (
          <div className="comment-reply">
            <a href={`#comment-${c.id}`} className="comment-reply-link" aria-label={`Reply to ${c.author}`}
              onClick={(e) => { e.preventDefault(); p.onReply(c.id, c.author); }}>Reply</a>
          </div>
        )}
        </div>
      </article>
      {p.replyTo === c.id && p.form}
      {node.children.length > 0 && (
        <ol className="children">
          {node.children.map((n) => <CommentItem key={n.comment.id} node={n} p={p} />)}
        </ol>
      )}
    </li>
  );
}

export function CommentList(p: CommentListProps) {
  if (!p.nodes.length) return null;
  return <ol className="comment-list">{p.nodes.map((n) => <CommentItem key={n.comment.id} node={n} p={p} />)}</ol>;
}

export interface CommentFormProps {
  replyToAuthor: string | null;
  onCancelReply: () => void;
  requireNameEmail: boolean;
  showCookiesOptIn: boolean;
  initial: Commenter | null;
  busy: boolean;
  error: string | null;
  onSubmit: (v: Commenter & { comment: string; remember: boolean }) => Promise<boolean>;
}

/** comment_form with WordPress's words; errors show above the button and the text stays. */
export function CommentForm(p: CommentFormProps) {
  const [author, setAuthor] = useState(p.initial?.author ?? "");
  const [email, setEmail] = useState(p.initial?.email ?? "");
  const [url, setUrl] = useState(p.initial?.url ?? "");
  const [comment, setComment] = useState("");
  const [remember, setRemember] = useState(p.initial !== null);
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (p.replyToAuthor) area.current?.focus(); }, [p.replyToAuthor]);
  const req = p.requireNameEmail;
  return (
    <div id="respond" className="comment-respond">
      <h3 id="reply-title" className="comment-reply-title">
        {p.replyToAuthor ? <>Leave a Reply to <Html as="span" html={titleHtml(p.replyToAuthor)} /></> : "Leave a Reply"}
        {p.replyToAuthor && <small> <a href="#respond" id="cancel-comment-reply-link" onClick={(e) => { e.preventDefault(); p.onCancelReply(); }}>Cancel reply</a></small>}
      </h3>
      <form className="comment-form" noValidate onSubmit={async (e) => {
        e.preventDefault();
        const ok = await p.onSubmit({ author, email, url, comment, remember });
        if (ok) setComment("");
      }}>
        <p className="comment-notes">
          <span id="email-notes">Your email address will not be published.</span>
          {req && <> <span className="required-field-message">Required fields are marked <span className="required">*</span></span></>}
        </p>
        <p className="comment-form-comment">
          <label htmlFor="comment">Comment <span className="required">*</span></label>
          <textarea ref={area} id="comment" name="comment" cols={45} rows={8} maxLength={65525} required value={comment} onChange={(e) => setComment(e.target.value)} />
        </p>
        <p className="comment-form-author">
          <label htmlFor="author">Name{req && <> <span className="required">*</span></>}</label>
          <input id="author" name="author" type="text" autoComplete="name" maxLength={245} required={req} value={author} onChange={(e) => setAuthor(e.target.value)} />
        </p>
        <p className="comment-form-email">
          <label htmlFor="email">Email{req && <> <span className="required">*</span></>}</label>
          <input id="email" name="email" type="email" autoComplete="email" maxLength={100} required={req} aria-describedby="email-notes" value={email} onChange={(e) => setEmail(e.target.value)} />
        </p>
        <p className="comment-form-url">
          <label htmlFor="url">Website</label>
          <input id="url" name="url" type="url" autoComplete="url" maxLength={200} value={url} onChange={(e) => setUrl(e.target.value)} />
        </p>
        {p.showCookiesOptIn && (
          <p className="comment-form-cookies-consent">
            <input id="wp-comment-cookies-consent" name="wp-comment-cookies-consent" type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />{" "}
            <label htmlFor="wp-comment-cookies-consent">Save my name, email, and website in this browser for the next time I comment.</label>
          </p>
        )}
        {p.error && <p role="alert" className="form-error">{p.error}</p>}
        <p className="form-submit">
          <button type="submit" className="button" disabled={p.busy}>{p.busy ? "Posting…" : "Post Comment"}</button>
        </p>
      </form>
    </div>
  );
}
