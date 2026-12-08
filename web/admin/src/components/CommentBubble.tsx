// The comment count bubble of the Posts, Pages and Comments lists (comments_bubble):
// approved count linking to the post's approved comments, pending count in a red circle
// linking to its pending ones, "—" when there are none. No links for a trashed post.
// Spec: agents/chunks/04-comments/notes/comments-list.md.
import { Link } from "react-router";

export function CommentBubble({ postId, approved, pending, linked = true }: {
  postId: string | number; approved: number; pending: number; linked?: boolean;
}) {
  const a = approved ?? 0;
  const p = pending ?? 0;
  const approvedText = a > 0 ? String(a) : "—";
  const approvedLabel = a === 1 ? "1 approved comment" : a > 0 ? `${a} approved comments` : "No approved comments";
  const pendingLabel = p === 1 ? "1 pending comment" : `${p} pending comments`;
  const approvedCls = `post-com-count ${a > 0 ? "post-com-count-approved" : "post-com-count-no-comments"}`;
  return (
    <div className="post-com-count-wrapper">
      {a > 0 && linked ? (
        <Link to={`/comments?p=${postId}&comment_status=approved`} className={approvedCls}>
          <span className="comment-count-approved" aria-hidden>{approvedText}</span>
          <span className="screen-reader-text">{approvedLabel}</span>
        </Link>
      ) : (
        <span className={approvedCls} title={a > 0 ? approvedLabel : undefined}>
          <span className="comment-count-no-comments" aria-hidden>{approvedText}</span>
          <span className="screen-reader-text">{approvedLabel}</span>
        </span>
      )}
      {p > 0 && (linked ? (
        <Link to={`/comments?p=${postId}&comment_status=moderated`} className="post-com-count post-com-count-pending">
          <span className="comment-count-pending" aria-hidden>{p}</span>
          <span className="screen-reader-text">{pendingLabel}</span>
        </Link>
      ) : (
        <span className="post-com-count post-com-count-pending">
          <span className="comment-count-pending" aria-hidden>{p}</span>
          <span className="screen-reader-text">{pendingLabel}</span>
        </span>
      ))}
    </div>
  );
}

/** The red count bubble after "Comments" in the menu and in the admin bar (hidden at 0). */
export function PendingCount({ count, className = "awaiting-mod" }: { count: number | null; className?: string }) {
  if (!count) return null;
  return (
    <span className={`${className} count-${count}`}>
      <span className="pending-count" aria-hidden>{count}</span>
      <span className="screen-reader-text">{count === 1 ? "1 Comment in moderation" : `${count} Comments in moderation`}</span>
    </span>
  );
}
