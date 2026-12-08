// The rows of the Comments list and of the editor's Comments box: the comment row with its
// row actions per status, the inline Reply form and the inline Quick Edit form.
// Specs: agents/chunks/04-comments/notes/comments-list.md, comment-moderation.md,
// comment-reply.md, comment-edit.md.
import { useState } from "react";
import { Link } from "react-router";
import { CommentBubble } from "./CommentBubble";
import { listDate, shortUrl } from "../lib/wp";
import { safeCommentHtml } from "../lib/sanitize";

export interface CommentItem {
  id: string;
  comment_post_ID: number | null;
  comment_author: string | null;
  comment_author_email: string | null;
  comment_author_url: string | null;
  comment_author_IP: string | null;
  comment_date: string | null;
  comment_content: string | null;
  comment_approved: string | null;
  comment_type: string | null;
  comment_parent: number | null;
  parent_author: string | null;
  post_title: string | null;
  post_status: string | null;
  post_comment_count: number | null;
  post_pending: number | null;
}

export type CommentOp = "approve" | "unapprove" | "spam" | "unspam" | "trash" | "restore" | "delete";

export const OP_ACTION: Record<CommentOp, string> = {
  approve: "comment_approve", unapprove: "comment_unapprove", spam: "comment_spam", unspam: "comment_unspam",
  trash: "comment_trash", restore: "comment_restore", delete: "comment_delete",
};

/** Initials avatar (no Gravatar: the copy calls no outside service). */
export function Avatar({ name, size = 32 }: { name: string | null; size?: number }) {
  const parts = (name ?? "?").trim().split(/\s+/).filter(Boolean);
  const initials = ((parts[0]?.[0] ?? "?") + (parts.length > 1 ? parts[parts.length - 1]![0] : "")).toUpperCase();
  let h = 0;
  for (const ch of name ?? "") h = (h * 31 + ch.charCodeAt(0)) % 360;
  return (
    <span className="avatar avatar-initials" aria-hidden style={{ width: size, height: size, lineHeight: `${size}px`, fontSize: size * 0.4, background: `hsl(${h} 35% 55%)` }}>
      {initials}
    </span>
  );
}

function isPing(c: CommentItem) { return c.comment_type === "pingback" || c.comment_type === "trackback"; }

export function CommentAuthorCell({ c, onSearchIp }: { c: CommentItem; onSearchIp?: (ip: string) => void }) {
  const url = shortUrl(c.comment_author_url);
  return (
    <td className="author column-author">
      <strong>{!isPing(c) && <Avatar name={c.comment_author} />} {c.comment_author || "Anonymous"}</strong>
      {url && <><br /><a href={c.comment_author_url ?? "#"} target="_blank" rel="noreferrer nofollow">{url}</a></>}
      {c.comment_author_email && <><br /><a href={`mailto:${c.comment_author_email}`}>{c.comment_author_email}</a></>}
      {c.comment_author_IP && <><br />{onSearchIp
        ? <button type="button" className="linkbutton" onClick={() => onSearchIp(c.comment_author_IP!)}>{c.comment_author_IP}</button>
        : c.comment_author_IP}</>}
    </td>
  );
}

export interface CommentRowProps {
  c: CommentItem;
  /** Columns: the list shows In response to; the editor box and `?p=` leave it out. */
  showResponse?: boolean;
  showCheckbox?: boolean;
  checked?: boolean;
  onCheck?: (on: boolean) => void;
  busy?: boolean;
  onAction: (op: CommentOp) => void;
  onReply: () => void;
  onQuickEdit: () => void;
  onSearchIp?: (ip: string) => void;
  /** Replaces the row: "Comment by X moved to the Trash. Undo". */
  undo?: { text: string; onUndo: () => void } | null;
  colSpan: number;
}

export function CommentRow({ c, showResponse = true, showCheckbox = true, checked, onCheck, busy, onAction, onReply, onQuickEdit, onSearchIp, undo, colSpan }: CommentRowProps) {
  const st = c.comment_approved ?? "0";
  if (undo) {
    return (
      <tr className={`undo ${st === "spam" ? "spam-undo" : "trash-undo"}`}>
        <td colSpan={colSpan}><div className="undo-inside">{undo.text} <button type="button" className="linkbutton" onClick={undo.onUndo}>Undo</button></div></td>
      </tr>
    );
  }
  const btn = (op: CommentOp, label: string, cls = "") => (
    <button type="button" className={`linkbutton ${cls}`} onClick={() => onAction(op)}>{label}</button>
  );
  const actions: React.ReactNode[] = [];
  if (st === "spam") {
    actions.push(<span key="unspam" className="unspam">{btn("unspam", "Not Spam")}</span>, <span key="delete" className="delete">{btn("delete", "Delete Permanently", "submitdelete")}</span>);
  } else if (st === "trash") {
    actions.push(<span key="spam" className="spam">{btn("spam", "Spam", "submitdelete")}</span>, <span key="untrash" className="untrash">{btn("restore", "Restore")}</span>,
      <span key="delete" className="delete">{btn("delete", "Delete Permanently", "submitdelete")}</span>);
  } else {
    actions.push(st === "0"
      ? <span key="approve" className="approve">{btn("approve", "Approve")}</span>
      : <span key="unapprove" className="unapprove">{btn("unapprove", "Unapprove")}</span>);
    actions.push(
      <span key="reply" className="reply"><button type="button" className="linkbutton" onClick={onReply}>Reply</button></span>,
      <span key="quickedit" className="quickedit"><button type="button" className="linkbutton" onClick={onQuickEdit}>Quick&nbsp;Edit</button></span>,
      <span key="edit" className="edit"><Link to={`/comments/${c.id}/edit`}>Edit</Link></span>,
      <span key="spam" className="spam">{btn("spam", "Spam", "submitdelete")}</span>,
      <span key="trash" className="trash">{btn("trash", "Trash", "submitdelete")}</span>,
    );
  }
  return (
    <tr className={`comment ${st === "0" ? "unapproved" : "approved"} ${checked ? "is-checked" : ""} ${busy ? "is-busy" : ""}`} id={`comment-${c.id}`}>
      {showCheckbox && (
        <th scope="row" className="check-column">
          <input type="checkbox" aria-label={`Select comment by ${c.comment_author ?? ""}`} checked={checked} onChange={(e) => onCheck?.(e.target.checked)} />
        </th>
      )}
      <CommentAuthorCell c={c} onSearchIp={onSearchIp} />
      <td className="comment column-comment column-primary">
        {(c.comment_parent ?? 0) > 0 && c.parent_author && (
          <p className="comment-in-reply-to">In reply to <a href={`#comment-${c.comment_parent}`}>{c.parent_author}</a>.</p>
        )}
        {isPing(c) && <p className="comment-type"><strong>{c.comment_type === "pingback" ? "Pingback" : "Trackback"}</strong></p>}
        {/* Visitor HTML, cleaned to the comment allow-list first (lib/sanitize.ts). */}
        <div className="comment-text" dangerouslySetInnerHTML={{ __html: safeCommentHtml(c.comment_content) }} />
        <div className="row-actions">
          {actions.map((a, i) => <span key={i}>{i > 0 && " | "}{a}</span>)}
        </div>
      </td>
      {showResponse && (
        <td className="response column-response">
          <div className="response-links">
            {c.post_status === "trash" ? <span>{c.post_title || "(no title)"}</span>
              : <Link to={`/posts/${c.comment_post_ID}/edit`} className="comments-edit-item-link">{c.post_title || "(no title)"}</Link>}
            <br /><span className="post-com-count-wrapper post-com-count-wrapper-wide">
              <CommentBubble postId={c.comment_post_ID ?? 0} approved={c.post_comment_count ?? 0} pending={c.post_pending ?? 0} linked={c.post_status !== "trash"} />
            </span>
          </div>
        </td>
      )}
      <td className="date column-date">
        <div className="submitted-on">{listDate(c.comment_date)}</div>
      </td>
    </tr>
  );
}

/** The inline Reply / Add Comment form. */
export function ReplyRow({ heading, button, colSpan, onCancel, onSubmit }: {
  heading: string; button: string; colSpan: number; onCancel: () => void; onSubmit: (content: string) => Promise<string | null>;
}) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true);
    setError(null);
    const err = await onSubmit(text);
    setBusy(false);
    if (err) setError(err);
  }
  return (
    <tr className="inline-edit-row replyrow">
      <td colSpan={colSpan} className="colspanchange">
        <fieldset className="comment-reply">
          <legend><span className="hidden" id="replyhead">{heading}</span></legend>
          <div id="replycontainer">
            <label htmlFor="replycontent" className="screen-reader-text">Comment</label>
            <textarea id="replycontent" rows={8} cols={40} value={text} onChange={(e) => setText(e.target.value)} autoFocus />
          </div>
          <div id="replysubmit" className="submit">
            {error && <div className="notice notice-error notice-alt inline"><p className="error" role="alert">{error}</p></div>}
            <p className="reply-submit-buttons">
              <button type="button" className="save button button-primary" disabled={busy} onClick={() => void submit()}>{button}</button>{" "}
              <button type="button" className="cancel button" onClick={onCancel}>Cancel</button>
              {busy && <span className="spinner is-active" />}
            </p>
          </div>
        </fieldset>
      </td>
    </tr>
  );
}

export interface CommentQuickEditArgs { id: number; content: string; author: string; email: string; url: string }

/** Quick Edit: text, Name, Email, URL. */
export function CommentQuickEditRow({ c, colSpan, onCancel, onSubmit }: {
  c: CommentItem; colSpan: number; onCancel: () => void; onSubmit: (args: CommentQuickEditArgs) => Promise<string | null>;
}) {
  const [content, setContent] = useState(c.comment_content ?? "");
  const [author, setAuthor] = useState(c.comment_author ?? "");
  const [email, setEmail] = useState(c.comment_author_email ?? "");
  const [url, setUrl] = useState(c.comment_author_url ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true);
    setError(null);
    const err = await onSubmit({ id: Number(c.id), content, author, email, url });
    setBusy(false);
    if (err) setError(err);
  }
  return (
    <tr className="inline-edit-row replyrow quick-edit-comment">
      <td colSpan={colSpan} className="colspanchange">
        <fieldset className="comment-reply">
          <legend><span id="editlegend">Edit Comment</span></legend>
          <div id="replycontainer">
            <label htmlFor={`qe-content-${c.id}`} className="screen-reader-text">Comment</label>
            <textarea id={`qe-content-${c.id}`} rows={8} cols={40} value={content} onChange={(e) => setContent(e.target.value)} />
          </div>
          <div id="edithead" className="inline-edit-comment-fields">
            <label><span>Name</span> <input type="text" value={author} onChange={(e) => setAuthor(e.target.value)} /></label>
            <label><span>Email</span> <input type="text" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label><span>URL</span> <input type="text" value={url} onChange={(e) => setUrl(e.target.value)} /></label>
          </div>
          <div className="submit">
            {error && <div className="notice notice-error notice-alt inline"><p className="error" role="alert">{error}</p></div>}
            <p className="reply-submit-buttons">
              <button type="button" className="save button button-primary" disabled={busy} onClick={() => void submit()}>Update Comment</button>{" "}
              <button type="button" className="cancel button" onClick={onCancel}>Cancel</button>
              {busy && <span className="spinner is-active" />}
            </p>
          </div>
        </fieldset>
      </td>
    </tr>
  );
}
