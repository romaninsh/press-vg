// Edit Comment (comment.php?action=editcomment): Author box, the text, the Save box with
// Status, Submitted on, In response to, In reply to (Parent comment), Move to Trash, Update.
// Spec: agents/chunks/04-comments/notes/comment-edit.md.
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { observer, useRecord, useWindow } from "@vantage-ui/client/react";
import { useDb } from "../db";
import { refresh, runAction } from "../lib/run";
import { boxDate, dateParts, partsToText, validParts, type DateParts } from "../lib/wp";
import { Notice } from "../components/Notice";
import { Postbox } from "../components/Postbox";
import { DateFields } from "../components/DateFields";
import type { CommentItem } from "../components/CommentRows";

export interface ParentChoice { id: string; label: string }

/** Parent comment choices: the post's comments (approved only when the edited one is
 *  approved), not the comment itself or its replies, newest 100. */
export function parentCommentChoices(all: readonly CommentItem[], editedId: string, editedApproved: boolean): ParentChoice[] {
  const kids = new Map<string, string[]>();
  for (const c of all) {
    const p = String(c.comment_parent ?? 0);
    kids.set(p, [...(kids.get(p) ?? []), c.id]);
  }
  const banned = new Set<string>([editedId]);
  const todo = [editedId];
  while (todo.length) for (const k of kids.get(todo.pop()!) ?? []) if (!banned.has(k)) { banned.add(k); todo.push(k); }
  return all
    .filter((c) => !banned.has(c.id) && (c.comment_approved === "1" || (!editedApproved && c.comment_approved === "0")))
    .slice(0, 100)
    .map((c) => {
      const text = (c.comment_content ?? "").replace(/<[^>]*>/g, "").trim();
      return { id: c.id, label: `${c.comment_author || "Anonymous"}: ${text.length > 50 ? `${text.slice(0, 50)}…` : text}` };
    });
}

interface Form { author: string; email: string; url: string; content: string; status: string; date: DateParts | null; parent: string }

export const CommentEdit = observer(() => {
  const db = useDb();
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const ref = useMemo(() => db.comments.ref(id), [db, id]);
  const { value: c, status, error } = useRecord(ref);
  const siblings = useWindow(db.comments.where({ comment_post_ID: c?.comment_post_ID ?? -1, comment_approved: { in: ["0", "1"] } })
    .sort("comment_date_gmt", "desc"), 0, 100).items.filter(Boolean) as unknown as CommentItem[];

  const [form, setForm] = useState<Form | null>(null);
  const [editDate, setEditDate] = useState(false);
  const [editParent, setEditParent] = useState(false);
  const [dateDraft, setDateDraft] = useState<DateParts | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!c || form) return;
    setForm({
      author: c.comment_author ?? "", email: c.comment_author_email ?? "", url: c.comment_author_url ?? "",
      content: c.comment_content ?? "", status: c.comment_approved === "spam" ? "spam" : c.comment_approved ?? "0",
      date: null, parent: String(c.comment_parent ?? 0),
    });
  }, [c, form]);

  if (status === "error") return <div className="wrap"><Notice kind="error">{error}</Notice></div>;
  if (status === "missing") return <div className="wrap"><Notice kind="error">Invalid comment ID.</Notice></div>;
  if (!c || !form) return <div className="wrap"><h1>Edit Comment</h1><p>Loading…</p></div>;
  if (c.post_status === "trash") {
    return <div className="wrap"><div className="wp-die-message">You cannot edit this comment because the associated post is in the Trash. Please restore the post first, then try again.</div></div>;
  }
  if (c.comment_approved === "trash") {
    return <div className="wrap"><div className="wp-die-message">This comment is in the Trash. Please move it out of the Trash if you want to edit it.</div></div>;
  }

  const set = (p: Partial<Form>) => setForm({ ...form, ...p });
  const listUrl = `/comments?p=${c.comment_post_ID}`;
  const choices = parentCommentChoices(siblings, c.id, form.status === "1");
  const parentLabel = form.parent === "0" ? "None"
    : siblings.find((s) => s.id === form.parent)?.comment_author ?? (form.parent === String(c.comment_parent) ? c.parent_author : null) ?? `#${form.parent}`;

  async function update() {
    setBusy(true);
    setNotice(null);
    const r = await runAction(db, "comment_save", {
      id: Number(c!.id), author: form!.author, email: form!.email, url: form!.url, content: form!.content,
      status: form!.status, comment_date: form!.date ? partsToText(form!.date) : "", comment_parent: Number(form!.parent),
    });
    setBusy(false);
    if (!r.ok) { setNotice(r.message); return; }
    await refresh(db);
    navigate(`${listUrl}#comment-${c!.id}`);
  }

  async function trash() {
    const r = await runAction(db, "comment_trash", { ids: String(c!.id) });
    if (!r.ok) { setNotice(r.message); return; }
    await refresh(db);
    navigate(listUrl);
  }

  return (
    <div className="wrap">
      <h1>Edit Comment</h1>
      {notice && <Notice kind="error" onDismiss={() => setNotice(null)}>{notice}</Notice>}
      <div id="poststuff">
        <div id="post-body" className="metabox-holder columns-2">
          <div id="post-body-content" className="edit-form-section edit-comment-section">
            <div id="namediv" className="stuffbox">
              <div className="inside">
                <h2 className="edit-comment-author">Author</h2>
                <fieldset>
                  <legend className="screen-reader-text">Comment Author</legend>
                  <table className="form-table editcomment" role="presentation"><tbody>
                    <tr><td className="first"><label htmlFor="name">Name</label></td>
                      <td><input type="text" id="name" size={30} value={form.author} onChange={(e) => set({ author: e.target.value })} /></td></tr>
                    <tr><td className="first"><label htmlFor="email">Email</label></td>
                      <td><input type="text" id="email" size={30} value={form.email} onChange={(e) => set({ email: e.target.value })} /></td></tr>
                    <tr><td className="first"><label htmlFor="newcomment_author_url">URL</label></td>
                      <td><input type="text" id="newcomment_author_url" className="code" size={30} value={form.url} onChange={(e) => set({ url: e.target.value })} /></td></tr>
                  </tbody></table>
                </fieldset>
              </div>
            </div>
            <div id="postdiv" className="postarea">
              <label htmlFor="content" className="screen-reader-text">Comment</label>
              <textarea id="content" className="wp-editor-area comment-content" rows={12} value={form.content} onChange={(e) => set({ content: e.target.value })} />
            </div>
          </div>

          <div id="postbox-container-1" className="postbox-container">
            <Postbox id="submitdiv" title="Save">
              <div className="submitbox" id="submitcomment">
                <div id="minor-publishing">
                  <div id="misc-publishing-actions">
                    <div className="misc-pub-section misc-pub-comment-status" id="comment-status">
                      Status:
                      <fieldset id="comment-status-radio">
                        <legend className="screen-reader-text">Comment status</legend>
                        <label><input type="radio" name="comment_status" checked={form.status === "1"} onChange={() => set({ status: "1" })} /> Approved</label><br />
                        <label><input type="radio" name="comment_status" checked={form.status === "0"} onChange={() => set({ status: "0" })} /> Pending</label><br />
                        <label><input type="radio" name="comment_status" checked={form.status === "spam"} onChange={() => set({ status: "spam" })} /> Spam</label>
                      </fieldset>
                    </div>
                    <div className="misc-pub-section curtime misc-pub-curtime">
                      <span id="timestamp">Submitted on: <b>{boxDate(form.date ? partsToText(form.date) : c.comment_date)}</b></span>{" "}
                      {!editDate && <button type="button" className="linkbutton edit-timestamp" onClick={() => { setDateDraft(form.date ?? dateParts(c.comment_date)); setEditDate(true); }}>Edit <span className="screen-reader-text">date and time</span></button>}
                      {editDate && dateDraft && (
                        <fieldset id="timestampdiv">
                          <legend className="screen-reader-text">Date and time</legend>
                          <DateFields value={dateDraft} onChange={setDateDraft} idPrefix="c-" />
                          <p>
                            <button type="button" className="button" onClick={() => { if (validParts(dateDraft)) { set({ date: dateDraft }); setEditDate(false); } }}>OK</button>{" "}
                            <button type="button" className="linkbutton cancel-timestamp" onClick={() => setEditDate(false)}>Cancel</button>
                          </p>
                        </fieldset>
                      )}
                    </div>
                    <div className="misc-pub-section misc-pub-response-to">
                      In response to: <b><Link to={`/${c.post_type === "page" ? "pages" : "posts"}/${c.comment_post_ID}/edit`}>{c.post_title || "(no title)"}</Link></b>
                    </div>
                    <div className="misc-pub-section misc-pub-reply-to">
                      In reply to: <b>{parentLabel}</b>{" "}
                      {!editParent && <button type="button" className="linkbutton" onClick={() => setEditParent(true)}>Edit <span className="screen-reader-text">parent comment</span></button>}
                      {editParent && (
                        <p>
                          <label htmlFor="parent_comment">Parent comment</label><br />
                          <select id="parent_comment" value={form.parent} onChange={(e) => set({ parent: e.target.value })}>
                            <option value="0">None (top-level comment)</option>
                            {form.parent !== "0" && !choices.some((x) => x.id === form.parent) && <option value={form.parent}>{parentLabel}</option>}
                            {choices.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                          </select>{" "}
                          <button type="button" className="button" onClick={() => setEditParent(false)}>OK</button>
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="clear" />
                </div>
                <div id="major-publishing-actions">
                  <div id="delete-action">
                    <button type="button" className="linkbutton submitdelete deletion" onClick={() => void trash()}>Move to Trash</button>
                  </div>
                  <div id="publishing-action">
                    {busy && <span className="spinner is-active" />}
                    <button type="button" className="button button-primary button-large" id="save" disabled={busy} onClick={() => void update()}>Update</button>
                  </div>
                  <div className="clear" />
                </div>
              </div>
            </Postbox>
          </div>
        </div>
      </div>
    </div>
  );
});
