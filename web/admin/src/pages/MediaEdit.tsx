// Edit Media (post.php?post=40&action=edit for an attachment): title, permalink, the image,
// Alternative Text, Caption, Description; the Save box with the file's facts, File URL, Download
// file, Delete permanently and Update; Discussion, Comments, Slug and Author boxes.
// "Media file updated." after saving. Chunk 03 notes/details-edit.md.
import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { observer, useCollection, useWindow } from "@vantage-ui/client/react";
import { useDb } from "../db";
import { refresh, runAction } from "../lib/run";
import { phpDate } from "../lib/wp";
import { extLabel, fileName, sizeFormat, uploadUrl, type MediaItem } from "../lib/media";
import { Notice } from "../components/Notice";
import { Postbox } from "../components/Postbox";
import { CommentsBox } from "../components/CommentsBox";
import { CONFIRM_ONE, CopyUrl, MediaPreview } from "../components/AttachmentDetails";

interface Form { title: string; alt: string; caption: string; description: string; slug: string; comments: boolean; pings: boolean; author: number }

const toForm = (a: MediaItem): Form => ({
  title: a.post_title ?? "", alt: a.alt ?? "", caption: a.post_excerpt ?? "", description: a.post_content ?? "",
  slug: a.post_name ?? "", comments: a.comment_status === "open", pings: a.ping_status === "open", author: a.post_author ?? 0,
});

export const MediaEdit = observer(() => {
  const db = useDb();
  const navigate = useNavigate();
  const { id = "" } = useParams();
  const win = useWindow(db.media.where({ ID: Number(id) || -1 }), 0, 1);
  const a = win.items[0] as MediaItem | undefined;
  const site = useCollection(db.site.where({})).items[0];
  const authors = useCollection(db.authors.where({})).items;
  const [form, setForm] = useState<Form | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: ReactNode } | null>(null);

  useEffect(() => { if (a && !dirty) setForm(toForm(a)); }, [a, a?.post_modified, a?.alt, dirty]);

  if (win.error) return <div className="wrap"><Notice kind="error">{win.error}</Notice></div>;
  if (win.settled && !a) return <div className="wrap"><Notice kind="error">You attempted to edit an item that doesn’t exist. Perhaps it was deleted?</Notice></div>;
  if (!a || !form) return <div className="wrap"><h1 className="wp-heading-inline">Edit Media</h1><p>Loading…</p></div>;

  const set = (p: Partial<Form>) => { setForm({ ...form, ...p }); setDirty(true); };
  const isImage = a.mime_group === "image";

  async function update() {
    if (!a || !form) return;
    setBusy(true);
    const args: Record<string, unknown> = {
      id: Number(a.id), title: form.title, caption: form.caption, description: form.description,
      comment_status: form.comments ? "open" : "closed", ping_status: form.pings ? "open" : "closed",
    };
    if (isImage) args.alt = form.alt;
    if (form.slug !== (a.post_name ?? "")) args.post_name = form.slug;
    if (form.author && form.author !== a.post_author) args.post_author = form.author;
    const r = await runAction(db, "media_update", args);
    setBusy(false);
    if (!r.ok) { setNotice({ kind: "error", text: r.message }); return; }
    setDirty(false);
    await refresh(db);
    setNotice({ kind: "success", text: "Media file updated." });
  }

  async function remove() {
    if (!a || !window.confirm(CONFIRM_ONE)) return;
    const r = await runAction(db, "media_delete", { ids: a.id });
    if (!r.ok) { setNotice({ kind: "error", text: r.message }); return; }
    await refresh(db);
    navigate("/media?mode=list");
  }

  const fmt = `${site?.date_format ?? "F j, Y"} \\a\\t ${site?.time_format ?? "g:i a"}`;
  const permalink = `${(a.guid ?? "").split("/wp-content/")[0]}/?attachment_id=${a.id}`;
  return (
    <div className="wrap">
      <h1 className="wp-heading-inline">Edit Media</h1> <Link to="/media/new" className="page-title-action">Add Media File</Link>
      <hr className="wp-header-end" />
      {notice && <Notice kind={notice.kind} onDismiss={() => setNotice(null)}>{notice.text}</Notice>}
      <div id="poststuff">
        <div id="post-body" className="metabox-holder columns-2">
          <div id="post-body-content">
            <div id="titlediv">
              <div id="titlewrap">
                <label className="screen-reader-text" htmlFor="title">Add title</label>
                <input type="text" id="title" size={30} value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="Add title" />
              </div>
              <div className="inside">
                <div id="edit-slug-box"><strong>Permalink:</strong> <a href={uploadUrl(a.file)} target="_blank" rel="noreferrer">{permalink}</a></div>
              </div>
            </div>
            <div className="wp_attachment_holder">
              <div className="wp_attachment_image"><MediaPreview a={a} /></div>
            </div>
            <div className="wp_attachment_details edit-form-section">
              {isImage && (
                <p className="attachment-alt-text">
                  <label htmlFor="attachment_alt"><strong>Alternative Text</strong></label><br />
                  <textarea className="widefat" id="attachment_alt" rows={2} value={form.alt} onChange={(e) => set({ alt: e.target.value })} aria-describedby="alt-text-description" />
                </p>
              )}
              {isImage && (
                <p className="attachment-alt-text-description" id="alt-text-description">
                  <a href="https://www.w3.org/WAI/tutorials/images/decision-tree/" target="_blank" rel="noreferrer">Learn how to describe the purpose of the image</a>. Leave empty if the image is purely decorative.
                </p>
              )}
              <p>
                <label htmlFor="attachment_caption"><strong>{isImage ? "Image Caption" : "Caption"}</strong></label><br />
                <textarea className="widefat" id="attachment_caption" rows={3} value={form.caption} onChange={(e) => set({ caption: e.target.value })} />
              </p>
              <label htmlFor="attachment_content" className="attachment-content-description"><strong>Description</strong></label>
              <textarea className="widefat" id="attachment_content" rows={5} value={form.description} onChange={(e) => set({ description: e.target.value })} />
            </div>
          </div>

          <div id="postbox-container-1" className="postbox-container">
            <Postbox id="submitdiv" title="Save">
              <div className="submitbox" id="submitpost">
                <div className="misc-pub-section curtime misc-pub-curtime">Uploaded on: <b>{phpDate(fmt, a.post_date ?? "")}</b></div>
                <div className="misc-pub-section misc-pub-uploadedby">Uploaded by: <b>{a.author_name}</b></div>
                {a.post_parent ? (
                  <div className="misc-pub-section misc-pub-uploadedto">Uploaded to: <b><Link to={`/${a.parent_type === "page" ? "pages" : "posts"}/${a.post_parent}/edit`}>{a.parent_title || "(no title)"}</Link></b></div>
                ) : null}
                <div className="misc-pub-section misc-pub-attachment"><CopyUrl url={a.guid ?? ""} id="attachment_url" /></div>
                <div className="misc-pub-section misc-pub-download"><a href={uploadUrl(a.file)} download={fileName(a.file)}>Download file</a></div>
                <div className="misc-pub-section misc-pub-filename">File name: <strong>{fileName(a.file)}</strong></div>
                <div className="misc-pub-section misc-pub-filetype">File type: <strong>{extLabel(a.file)}</strong></div>
                <div className="misc-pub-section misc-pub-filesize">File size: <strong>{sizeFormat(a.filesize)}</strong></div>
                {a.width ? <div className="misc-pub-section misc-pub-dimensions">Dimensions: <strong>{a.width} by {a.height} pixels</strong></div> : null}
                <div id="major-publishing-actions">
                  <div id="delete-action"><button type="button" className="submitdelete deletion linkbutton" onClick={() => void remove()}>Delete permanently</button></div>
                  <div id="publishing-action">
                    {busy && <span className="spinner is-active" />}
                    <button type="button" className="button button-primary button-large" id="publish" disabled={busy} onClick={() => void update()}>Update</button>
                  </div>
                  <div className="clear" />
                </div>
              </div>
            </Postbox>
          </div>

          <div id="postbox-container-2" className="postbox-container">
            <Postbox id="commentstatusdiv" title="Discussion">
              <p className="meta-options">
                <label className="selectit"><input type="checkbox" checked={form.comments} onChange={(e) => set({ comments: e.target.checked })} /> Allow comments</label><br />
                <label className="selectit"><input type="checkbox" checked={form.pings} onChange={(e) => set({ pings: e.target.checked })} /> Allow <a href="https://en.wikipedia.org/wiki/Trackback" target="_blank" rel="noreferrer">trackbacks and pingbacks</a></label>
              </p>
            </Postbox>
            <Postbox id="commentsdiv" title="Comments">
              <CommentsBox postId={a.id} postStatus="inherit" />
            </Postbox>
            <Postbox id="slugdiv" title="Slug">
              <label className="screen-reader-text" htmlFor="post_name">Slug</label>
              <input type="text" size={13} id="post_name" value={form.slug} onChange={(e) => set({ slug: e.target.value })} />
            </Postbox>
            <Postbox id="authordiv" title="Author">
              <label className="screen-reader-text" htmlFor="post_author_override">Author</label>
              <select id="post_author_override" value={form.author} onChange={(e) => set({ author: Number(e.target.value) })}>
                {authors.map((u) => <option key={u.id} value={Number(u.id)}>{u.label}</option>)}
              </select>
            </Postbox>
          </div>
        </div>
        <br className="clear" />
      </div>
    </div>
  );
});
