// Dashboard widgets of chunk 10 (presentational; pages/Dashboard.tsx feeds them):
// Activity (notes/activity-widget.md), Your Recent Drafts (recent-drafts.md), the Welcome
// panel (welcome-panel.md) and the dashboard's movable box (screen-options.md).
import { useState, type DragEvent, type ReactNode } from "react";
import { Link } from "react-router";
import { Avatar, ReplyRow, type CommentItem, type CommentOp } from "../../components/CommentRows";
import { phpDate, stripTags } from "../../lib/wp";
import { dashboardDate, trimWords } from "../../lib/wpdate";

// ------------------------------------------------------------------ the box

export function DashboardBox({ id, title, closed, children, onToggle, onUp, onDown, onDragStart, onDropBefore }: {
  id: string; title: string; closed: boolean; children: ReactNode;
  onToggle: () => void; onUp?: () => void; onDown?: () => void;
  onDragStart?: (e: DragEvent) => void; onDropBefore?: (e: DragEvent) => void;
}) {
  return (
    <div id={id} className={`postbox ${closed ? "closed" : ""}`}
      onDragOver={onDropBefore ? (e) => e.preventDefault() : undefined} onDrop={onDropBefore}>
      <div className="postbox-header">
        <h2 className="hndle" draggable={Boolean(onDragStart)} onDragStart={onDragStart}>{title}</h2>
        <div className="handle-actions">
          <button type="button" className="handle-order-higher" aria-disabled={!onUp} disabled={!onUp} onClick={onUp}>
            <span className="screen-reader-text">Move up</span><span aria-hidden>⌃</span>
          </button>
          <button type="button" className="handle-order-lower" aria-disabled={!onDown} disabled={!onDown} onClick={onDown}>
            <span className="screen-reader-text">Move down</span><span aria-hidden>⌄</span>
          </button>
          <button type="button" className="handlediv" aria-expanded={!closed} onClick={onToggle}>
            <span className="screen-reader-text">Toggle panel: {title}</span>
            <span aria-hidden>{closed ? "▼" : "▲"}</span>
          </button>
        </div>
      </div>
      {!closed && <div className="inside">{children}</div>}
    </div>
  );
}

// ------------------------------------------------------------------ Welcome

export function WelcomePanel({ siteTitle, onDismiss }: { siteTitle: string; onDismiss: () => void }) {
  return (
    <div id="welcome-panel" className="welcome-panel">
      <button type="button" className="welcome-panel-close" onClick={onDismiss} aria-label="Dismiss the welcome panel">
        <span aria-hidden>×</span> Dismiss
      </button>
      <div className="welcome-panel-content">
        <div className="welcome-panel-header">
          <h2>Welcome to {siteTitle || "your site"}</h2>
          <p>A few places to start.</p>
        </div>
        <div className="welcome-panel-column-container">
          <div className="welcome-panel-column">
            <h3>Write your first post</h3>
            <p>Share news, notes or a story with your readers.</p>
            <Link to="/posts/new">Add a new post</Link>
          </div>
          <div className="welcome-panel-column">
            <h3>Add a page</h3>
            <p>Pages hold content that rarely changes, such as About or Contact.</p>
            <Link to="/pages/new">Add a new page</Link>
          </div>
          <div className="welcome-panel-column">
            <h3>Change your site’s look</h3>
            <p>Pick colours and fonts, or set up the menu your visitors use.</p>
            <Link to="/appearance/styles">Edit styles</Link> · <Link to="/menus">Set up your menu</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Recent Drafts

export interface DraftItem { id: string; post_title: string | null; post_date: string | null; content_preview: string | null }

export function RecentDrafts({ drafts }: { drafts: readonly DraftItem[] }) {
  if (drafts.length === 0) return null;
  return (
    <div className="drafts">
      {drafts.length > 3 && <p className="view-all"><Link to="/posts?post_status=draft">View all drafts</Link></p>}
      <h2 className="hide-if-no-js">Your Recent Drafts</h2>
      <ul>
        {drafts.slice(0, 3).map((d) => (
          <li key={d.id}>
            <div className="draft-title">
              <Link to={`/posts/${d.id}/edit`}>{d.post_title || "(no title)"}</Link>{" "}
              <time dateTime={d.post_date ?? ""}>{phpDate("F j, Y", d.post_date)}</time>
            </div>
            {d.content_preview && <p>{trimWords(d.content_preview, 10)}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ------------------------------------------------------------------ Activity

export interface ActivityPost { id: string; post_title: string | null; post_date: string | null }
export interface ActivityComment extends CommentItem { user_id?: number | null; post_has_password?: number | null }
export interface CommentCounts { all: number | null; mine: number | null; pending: number | null; approved: number | null; spam: number | null; trash: number | null }

function PostLines({ id, title, posts, now, timeFormat }: { id: string; title: string; posts: readonly ActivityPost[]; now: string; timeFormat: string }) {
  if (posts.length === 0) return null;
  return (
    <div id={id} className="activity-block">
      <h3>{title}</h3>
      <ul>
        {posts.map((p) => (
          <li key={p.id}>
            <span>{dashboardDate(p.post_date, now, timeFormat)}</span>{" "}
            <Link to={`/posts/${p.id}/edit`} aria-label={`Edit “${p.post_title || "(no title)"}”`}>{p.post_title || "(no title)"}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function commentExcerpt(c: ActivityComment): string {
  if (c.post_has_password) return "Password protected";
  return trimWords(stripTags(c.comment_content ?? "").replace(/[\r\n]+/g, " "), 20);
}

function CommentLine({ c, siteUrl, undo, onAction, onReply }: {
  c: ActivityComment; siteUrl: string; undo: string | null;
  onAction: (op: CommentOp) => void; onReply: (content: string) => Promise<string | null>;
}) {
  const [replying, setReplying] = useState(false);
  const st = c.comment_approved ?? "0";
  const ping = c.comment_type === "pingback" || c.comment_type === "trackback";
  const post = <Link to={`/posts/${c.comment_post_ID}/edit`}>{c.post_title || "(no title)"}</Link>;
  const pending = st === "0" && <span className="approve"> [Pending]</span>;
  if (undo) {
    return (
      <li className="comment undo">
        <div className="undo-inside">{undo} <button type="button" className="linkbutton" onClick={() => onAction(st === "spam" ? "unspam" : "restore")}>Undo</button></div>
      </li>
    );
  }
  const btn = (op: CommentOp, label: string, cls = "") => <button type="button" className={`linkbutton ${cls}`} onClick={() => onAction(op)}>{label}</button>;
  const actions: ReactNode[] = [
    st === "0" ? <span key="a" className="approve">{btn("approve", "Approve")}</span> : <span key="u" className="unapprove">{btn("unapprove", "Unapprove")}</span>,
    <span key="r" className="reply"><button type="button" className="linkbutton" onClick={() => setReplying(true)}>Reply</button></span>,
    <span key="e" className="edit"><Link to={`/comments/${c.id}/edit`}>Edit</Link></span>,
    <span key="s" className="spam">{btn("spam", "Spam", "submitdelete")}</span>,
    <span key="t" className="trash">{btn("trash", "Trash", "submitdelete")}</span>,
  ];
  if (st === "1" && siteUrl) actions.push(<span key="v" className="view"><a href={`${siteUrl}/?p=${c.comment_post_ID}#comment-${c.id}`} target="_blank" rel="noreferrer">View</a></span>);
  return (
    <li id={`comment-${c.id}`} className={`comment ${st === "0" ? "unapproved" : "approved"} ${ping ? "pingback" : ""}`}>
      {!ping && <Avatar name={c.comment_author} size={50} />}
      <div className="dashboard-comment-wrap has-row-actions">
        <p className="comment-meta">
          {ping ? <>{c.comment_type === "pingback" ? "Pingback" : "Trackback"} on {post}{pending}</>
            : <>From <cite className="comment-author">{c.comment_author_url ? <a href={c.comment_author_url} rel="external nofollow noreferrer" target="_blank">{c.comment_author || "Anonymous"}</a> : c.comment_author || "Anonymous"}</cite> on {post}{pending}</>}
        </p>
        {ping && <p className="comment-author">{c.comment_author}</p>}
        <blockquote><p>{commentExcerpt(c)}</p></blockquote>
        <p className="row-actions">{actions.map((a, i) => <span key={i}>{i > 0 && " | "}{a}</span>)}</p>
        {replying && (
          <table className="reply-table"><tbody>
            <ReplyRow heading="Reply to Comment" button={st === "0" ? "Approve and Reply" : "Reply"} colSpan={1}
              onCancel={() => setReplying(false)}
              onSubmit={async (content) => { const err = await onReply(content); if (!err) setReplying(false); return err; }} />
          </tbody></table>
        )}
      </div>
    </li>
  );
}

export function ActivityView({ future, recent, comments, counts, now, timeFormat, siteUrl, undo, onAction, onReply }: {
  future: readonly ActivityPost[]; recent: readonly ActivityPost[]; comments: readonly ActivityComment[]; counts: CommentCounts;
  now: string; timeFormat: string; siteUrl: string;
  undo: Record<string, string>;
  onAction: (c: ActivityComment, op: CommentOp) => void;
  onReply: (c: ActivityComment, content: string) => Promise<string | null>;
}) {
  if (future.length === 0 && recent.length === 0 && comments.length === 0) {
    return <div id="activity-widget"><div className="no-activity"><p>No activity yet!</p></div></div>;
  }
  const v = (label: string, status: string, n: number | null, first = false) => (
    <li className={status}>{!first && " | "}<Link to={status === "all" ? "/comments" : `/comments?comment_status=${status}`}>{label} <span className="count">({n ?? "…"})</span></Link></li>
  );
  return (
    <div id="activity-widget">
      <PostLines id="future-posts" title="Publishing Soon" posts={future} now={now} timeFormat={timeFormat} />
      <PostLines id="published-posts" title="Recently Published" posts={recent} now={now} timeFormat={timeFormat} />
      {comments.length > 0 && (
        <div id="latest-comments" className="activity-block">
          <h3>Recent Comments</h3>
          <ul id="the-comment-list">
            {comments.map((c) => (
              <CommentLine key={c.id} c={c} siteUrl={siteUrl} undo={undo[c.id] ?? null}
                onAction={(op) => onAction(c, op)} onReply={(content) => onReply(c, content)} />
            ))}
          </ul>
          <h3 className="screen-reader-text">View more comments</h3>
          <ul className="subsubsub">
            {v("All", "all", counts.all, true)}
            {v("Mine", "mine", counts.mine)}
            {v("Pending", "moderated", counts.pending)}
            {v("Approved", "approved", counts.approved)}
            {v("Spam", "spam", counts.spam)}
            {v("Trash", "trash", counts.trash)}
          </ul>
        </div>
      )}
    </div>
  );
}
