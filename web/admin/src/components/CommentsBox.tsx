// The editor's Comments box (post_comment_meta_box): the post's comments with the list's row
// actions, and Add Comment for a new top-level comment. Spec: 04 notes/comment-reply.md.
import { useState } from "react";
import { Link } from "react-router";
import { observer, useCount, useWindow } from "@vantage-ui/client/react";
import { useDb } from "../db";
import { refresh } from "../lib/run";
import { moderate, quickEditComment, reply } from "../pages/CommentList";
import { CommentQuickEditRow, CommentRow, ReplyRow, type CommentItem } from "./CommentRows";

/** The box's body without data access, for the gallery and the editor. */
export function CommentsBoxView({ comments, total, postId, canComment, onAction, onReply, onQuickEdit, error }: {
  comments: readonly CommentItem[]; total: number | null; postId: string; canComment: boolean;
  onAction: (op: Parameters<typeof moderate>[1], id: string) => Promise<void> | void;
  onReply: (c: CommentItem | null, text: string) => Promise<string | null>;
  onQuickEdit: (args: Parameters<typeof quickEditComment>[1]) => Promise<string | null>;
  error?: string | null;
}) {
  const [inline, setInline] = useState<{ id: string; kind: "reply" | "edit" } | null>(null);
  const colSpan = 3;
  return (
    <div className="comments-box">
      {canComment && (
        <p className="hide-if-no-js" id="add-new-comment">
          <button type="button" className="button" onClick={() => setInline({ id: "new", kind: "reply" })}>Add Comment</button>
        </p>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <table className="widefat fixed striped comments wp-list-table comments-box">
        <tbody id="the-comment-list">
          {inline?.id === "new" && (
            <ReplyRow heading="Add Comment" button="Add Comment" colSpan={colSpan} onCancel={() => setInline(null)}
              onSubmit={async (t) => { const e = await onReply(null, t); if (!e) setInline(null); return e; }} />
          )}
          {comments.length === 0 && inline?.id !== "new" && (
            <tr className="no-items"><td colSpan={colSpan}><p id="no-comments">No comments yet.</p></td></tr>
          )}
          {comments.flatMap((c) => {
            const out = [];
            if (inline?.id === c.id && inline.kind === "edit") {
              out.push(<CommentQuickEditRow key={`e${c.id}`} c={c} colSpan={colSpan} onCancel={() => setInline(null)}
                onSubmit={async (a) => { const e = await onQuickEdit(a); if (!e) setInline(null); return e; }} />);
            } else {
              out.push(<CommentRow key={c.id} c={c} showResponse={false} showCheckbox={false} colSpan={colSpan}
                onAction={(op) => void onAction(op, c.id)} onReply={() => setInline({ id: c.id, kind: "reply" })}
                onQuickEdit={() => setInline({ id: c.id, kind: "edit" })} />);
            }
            if (inline?.id === c.id && inline.kind === "reply") {
              out.push(<ReplyRow key={`r${c.id}`} heading="Reply to Comment" button={c.comment_approved === "0" ? "Approve and Reply" : "Reply"}
                colSpan={colSpan} onCancel={() => setInline(null)}
                onSubmit={async (t) => { const e = await onReply(c, t); if (!e) setInline(null); return e; }} />);
            }
            return out;
          })}
        </tbody>
      </table>
      {(total ?? 0) > comments.length && (
        <p className="hide-if-no-js" id="show-comments"><Link to={`/comments?p=${postId}`}>Show more comments</Link></p>
      )}
    </div>
  );
}

/** The editor's box over the API: approved and pending comments of the post, newest first. */
export const CommentsBox = observer(({ postId, postStatus }: { postId: string; postStatus: string }) => {
  const db = useDb();
  const coll = db.comments.where({ comment_post_ID: Number(postId), comment_approved: { in: ["0", "1"] } }).sort("comment_date_gmt", "desc");
  const comments = useWindow(coll, 0, 10).items.filter(Boolean) as unknown as CommentItem[];
  const { count } = useCount(coll);
  const [error, setError] = useState<string | null>(null);
  return (
    <CommentsBoxView comments={comments} total={count} postId={postId}
      canComment={!["draft", "pending", "auto-draft", "trash"].includes(postStatus)} error={error}
      onAction={async (op, id) => {
        setError(null);
        const r = await moderate(db, op, [id]);
        if (!r.ok) setError(r.message); else await refresh(db);
      }}
      onReply={(c, text) => reply(db, c, Number(postId), text)}
      onQuickEdit={(a) => quickEditComment(db, a)} />
  );
});
