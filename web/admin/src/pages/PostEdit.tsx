// Add New Post / Edit Post, Add Page / Edit Page: the classic editor's shape (01 notes/editor.md).
// Pages (02 notes/page-attributes.md): no Categories, Tags, Excerpt, sticky or pings; a Page
// Attributes box. Both get the Comments box (04 notes/comment-reply.md).
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router";
import { observer, useCollection, useRecord, useWindow } from "@vantage-ui/client/react";
import { newestFirst, RevisionsBoxList, RevisionsLine, type RevisionItem } from "../components/Revisions";
import { PostLockedDialog, TakenOverDialog } from "../components/LockDialogs";
import { useEditLock } from "../hooks/useEditLock";
import { fieldsDiffer, type PostFields } from "../lib/normalize";
import { siteNow } from "../lib/wpdate";
import { useDb } from "../db";
import { refresh, runAction } from "../lib/run";
import { useSettings } from "../lib/settings";
import { boxDate, parseIdList, parseTerms, permalinkPath, phpDate, slugPreview, wordCount, ZERO_DATE } from "../lib/wp";
import { Notice } from "../components/Notice";
import { Postbox } from "../components/Postbox";
import { PublishBox, type PublishState, type Visibility } from "../components/PublishBox";
import { CategoriesBox } from "../components/CategoriesBox";
import { TagsBox } from "../components/TagsBox";
import { RichEditor } from "../components/RichEditor";
import { ScreenOptions } from "../components/ScreenOptions";
import { useScreenOptions } from "../hooks/useScreenOptions";
import type { CategoryItem } from "../components/CategoryChecklist";
import { PageAttributesBox, type PageAttributesValue } from "../components/PageAttributes";
import { CommentsBox } from "../components/CommentsBox";
import { usePageFormData, type PostType } from "./PostList";
import { can, type Me } from "../auth";
import { FeaturedImageBox, MediaPicker } from "../components/MediaPicker";

const POST_BOXES = [
  { id: "postimagediv", label: "Featured image" },
  { id: "postexcerpt", label: "Excerpt" },
  { id: "commentstatusdiv", label: "Discussion" },
  { id: "commentsdiv", label: "Comments" },
  { id: "slugdiv", label: "Slug" },
  { id: "authordiv", label: "Author" },
  { id: "categorydiv", label: "Categories" },
  { id: "tagsdiv-post_tag", label: "Tags" },
];
const PAGE_BOXES = [
  { id: "pageparentdiv", label: "Page Attributes" },
  { id: "postimagediv", label: "Featured image" },
  { id: "commentstatusdiv", label: "Discussion" },
  { id: "commentsdiv", label: "Comments" },
  { id: "slugdiv", label: "Slug" },
  { id: "authordiv", label: "Author" },
];

const W = {
  post: { One: "Post", base: "/posts", add: "Add New Post", edit: "Edit Post" },
  page: { One: "Page", base: "/pages", add: "Add Page", edit: "Edit Page" },
};

interface SaveResult { id: number; post_status: string; post_name: string; post_date: string; message: string }

/** Autosave every 60 s when the text changed (AUTOSAVE_INTERVAL; chunk 08 notes/autosave.md). */
const AUTOSAVE_MS = 60_000;
const backupKey = (id: string) => `press-autosave-${id}`;
type Fields = Required<{ [K in keyof PostFields]: string }>;
const fieldsOf = (f: { title: string; content: string; excerpt: string }): Fields =>
  ({ post_title: f.title, post_content: f.content, post_excerpt: f.excerpt });

interface FormState {
  title: string; content: string; excerpt: string; slug: string; slugEdited: boolean;
  publish: PublishState; cats: Set<number>; tags: string[]; comments: boolean; pings: boolean; author: number;
  attrs: PageAttributesValue;
}

/** Now as a local wall time in the browser (the server decides scheduling; this only picks the button's word). */
function nowLocal(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

export function PostNew({ postType = "post" }: { postType?: PostType }) {
  const db = useDb();
  const navigate = useNavigate();
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void runAction<{ id: number }>(db, "post_new", { post_type: postType }).then((r) => {
      if (r.ok) navigate(`${W[postType].base}/${r.value.id}/edit`, { replace: true });
      else setError(r.message);
    });
  }, [db, navigate, postType]);
  return (
    <div className="wrap">
      <h1 className="wp-heading-inline">{W[postType].add}</h1>
      {error ? <Notice kind="error">{error}</Notice> : <p>Loading…</p>}
    </div>
  );
}

export const PostEdit = observer(({ postType = "post", me }: { postType?: PostType; me: Me }) => {
  const db = useDb();
  const isPage = postType === "page";
  const w = W[postType];
  const BASE_BOXES = isPage ? PAGE_BOXES : POST_BOXES;
  const pageData = usePageFormData(isPage);
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const settings = useSettings();
  const ref = useMemo(() => db.post_edit.ref(id), [db, id]);
  const { value: post, status, error } = useRecord(ref);
  const site = useCollection(db.site.where({})).items[0];
  const categories = useCollection(db.categories.where({})).items as unknown as CategoryItem[];
  const authors = useCollection(db.authors.where({})).items;
  const mostUsed = useWindow(db.tags.sort("posts", "desc"), 0, 45).items.filter(Boolean);
  const so = useScreenOptions(isPage ? "page" : "post");

  const [form, setForm] = useState<FormState | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: "success" | "error"; text: ReactNode } | null>(null);
  const [editSlug, setEditSlug] = useState<string | null>(null);
  const [addMedia, setAddMedia] = useState(false);
  const insertApi = useRef<((html: string) => void) | null>(null);

  // --- chunk 08: revisions, autosave, browser backup, edit lock --------------------------------
  const location = useLocation();
  const numId = Number(id) > 0 ? Number(id) : null;
  const revisions = useCollection(db.revisions.where({ post_parent: numId ?? -1 })).items as unknown as RevisionItem[];
  const newestAutosave = useWindow(db.revisions.where({ post_parent: numId ?? -1, is_autosave: 1 }).sort("post_date", "desc"), 0, 1);
  const editable = Boolean(post) && post?.post_status !== "trash" && (!post?.post_type || post.post_type === postType);
  const snapshot = useRef<Fields | null>(null);
  const formRef = useRef(form);
  formRef.current = form;
  const offsetRef = useRef<number | null | undefined>(null);
  offsetRef.current = site?.offset_minutes;
  const [autosaveMsg, setAutosaveMsg] = useState<string | null>(null);
  const [takenSaving, setTakenSaving] = useState(false);
  const [autosaveNotice, setAutosaveNotice] = useState<string | null>(null);
  const autosaveChecked = useRef(false);
  const [backup, setBackup] = useState<Fields | null>(null);
  const backupChecked = useRef(false);

  const doAutosave = useCallback(async () => {
    const f = formRef.current;
    if (!f || numId === null) return;
    const fields = fieldsOf(f);
    if (snapshot.current && !fieldsDiffer(fields, snapshot.current)) return;
    const r = await runAction<{ kind: string; id: number }>(db, "post_autosave", { post_id: numId, ...fields });
    if (!r.ok) { setAutosaveMsg(r.message || "Error while saving."); return; }
    snapshot.current = fields;
    sessionStorage.removeItem(backupKey(String(numId)));
    setAutosaveMsg(`Draft saved at ${phpDate("g:i:s a", siteNow(offsetRef.current))}.`);
  }, [db, numId]);

  const lock = useEditLock(numId, editable, () => {
    setTakenSaving(true);
    void doAutosave().finally(() => setTakenSaving(false));
  });

  useEffect(() => {
    if (!editable || lock.state.kind !== "mine") return;
    const t = setInterval(() => void doAutosave(), AUTOSAVE_MS);
    return () => clearInterval(t);
  }, [editable, lock.state.kind, doAutosave]);

  // Browser backup: the unsaved text, kept in this tab's sessionStorage while typing.
  useEffect(() => {
    if (!dirty || !form || numId === null) return;
    const t = setTimeout(() => sessionStorage.setItem(backupKey(String(numId)), JSON.stringify({ ...fieldsOf(form), time: Date.now() })), 1000);
    return () => clearTimeout(t);
  }, [form, dirty, numId]);

  // "There is an autosave of this post that is more recent than the version below." (on load only)
  useEffect(() => {
    if (autosaveChecked.current || !post || !newestAutosave.settled) return;
    autosaveChecked.current = true;
    const a = newestAutosave.items[0] as RevisionItem | undefined;
    if (!a || post.post_status === "auto-draft") return;
    if ((a.post_modified_gmt ?? "") > (post.post_modified_gmt ?? "") && fieldsDiffer(a, post)) setAutosaveNotice(a.id);
  }, [post, newestAutosave.settled, newestAutosave.items]);

  // Back from Restore This Revision.
  useEffect(() => {
    const st = location.state as { restoredFrom?: string } | null;
    if (st?.restoredFrom) {
      setNotice({ kind: "success", text: `${w.One} restored to revision from ${phpDate("F j, Y @ H:i:s", st.restoredFrom)}.` });
      navigate(location.pathname, { replace: true, state: null });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state]);

  // Fill the form from the stored post (first load, and after a save).
  useEffect(() => {
    if (!post || dirty) return;
    const st = post.post_status ?? "draft";
    const vis: Visibility = st === "private" ? "private" : post.post_password ? "password" : "public";
    const loaded = {
      title: st === "auto-draft" && post.post_title === "Auto Draft" ? "" : post.post_title ?? "",
      content: post.post_content ?? "",
      excerpt: post.post_excerpt ?? "",
    };
    snapshot.current = fieldsOf(loaded);
    if (!backupChecked.current) {
      backupChecked.current = true;
      try {
        const raw = sessionStorage.getItem(backupKey(String(post.id)));
        const b = raw ? (JSON.parse(raw) as Fields) : null;
        if (b && fieldsDiffer(b, snapshot.current)) setBackup(b);
        else if (raw) sessionStorage.removeItem(backupKey(String(post.id)));
      } catch { /* a broken backup is ignored */ }
    }
    setForm({
      ...loaded,
      slug: post.post_name ?? "",
      slugEdited: false,
      publish: {
        status: st === "auto-draft" ? "draft" : st === "private" ? "publish" : st,
        visibility: vis, password: post.post_password ?? "", sticky: Boolean(post.sticky), date: null,
      },
      cats: new Set(parseIdList(post.category_ids)),
      tags: parseTerms(post.tags).map((t) => t.name),
      comments: post.comment_status === "open",
      pings: post.ping_status === "open",
      author: post.post_author ?? 0,
      attrs: { parent: post.post_parent ?? 0, order: String(post.menu_order ?? 0), template: post.page_template || "default" },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post, post?.post_modified, post?.post_status, dirty]);

  // "Leave site? Changes you made may not be saved."
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  if (status === "error") return <div className="wrap"><Notice kind="error">{error}</Notice></div>;
  if (status === "missing") return <div className="wrap"><Notice kind="error">You attempted to edit an item that doesn’t exist. Perhaps it was deleted?</Notice></div>;
  if (post && post.post_type && post.post_type !== postType) return <Navigate to={`${W[post.post_type as PostType]?.base ?? "/posts"}/${post.id}/edit`} replace />;
  if (!post || !form) return <div className="wrap"><h1 className="wp-heading-inline">{w.edit}</h1><p>Loading…</p></div>;
  if (post.post_status === "trash") {
    return <div className="wrap"><div className="wp-die-message">You cannot edit this item because it is in the Trash. Please restore it and try again.</div></div>;
  }

  const set = (patch: Partial<FormState>) => { setForm({ ...form, ...patch }); setDirty(true); };
  // The Revisions box and the Publish box line exist only with more than one revision (not on auto-drafts).
  const hasRevisions = revisions.length > 1 && post.post_status !== "auto-draft";
  const latestRevision = hasRevisions ? newestFirst(revisions)[0] : undefined;
  const BOXES = hasRevisions ? [{ id: "revisionsdiv", label: "Revisions" }, ...BASE_BOXES] : BASE_BOXES;
  const hidden = new Set(so.value.hidden);
  const shown = (box: string) => !hidden.has(box);
  const stored = post.post_status ?? "draft";
  const isNew = stored === "auto-draft";
  const structure = site?.permalink_structure ?? "";
  const base = settings.siteUrl || (site?.home ?? "");
  const slugShown = form.slug || slugPreview(form.title);
  const viewUrl = !settings.siteUrl ? null : isPage ? `${settings.siteUrl}/?page_id=${post.id}`
    : `${settings.siteUrl}${permalinkPath(structure, { id: post.id, post_name: post.post_name, post_date: post.post_date })}`;
  const previewUrl = `/posts/${post.id}/preview`;

  function preview() {
    sessionStorage.setItem(`press-preview-${post!.id}`, JSON.stringify({ title: form!.title, content: form!.content }));
    window.open(previewUrl, "_blank");
    // post_preview(): your own draft is saved, otherwise the changes become your autosave (08 autosave.md).
    if (lock.state.kind === "mine") void doAutosave();
  }

  async function save(intent: "draft" | "pending" | "publish" | "update") {
    if (!form || !post) return;
    setBusy(true);
    setNotice(null);
    const p = form.publish;
    const args: Record<string, unknown> = {
      id: Number(post.id), intent, post_status: p.status,
      post_title: form.title, post_content: form.content, post_excerpt: form.excerpt,
      visibility: p.visibility, post_password: p.password, date: p.date ?? "", allow_comments: form.comments,
    };
    if (isPage) {
      args.post_parent = form.attrs.parent;
      args.menu_order = Number(form.attrs.order) || 0;
      args.page_template = form.attrs.template;
    } else {
      Object.assign(args, { sticky: p.sticky, category_ids: [...form.cats].join(","), tags: form.tags.join(", "), allow_pings: form.pings });
    }
    if (form.author) args.post_author = form.author;
    if (form.slugEdited) args.post_name = form.slug;
    const r = await runAction<SaveResult>(db, "post_save", args);
    setBusy(false);
    if (!r.ok) { setNotice({ kind: "error", text: r.message }); return; }
    sessionStorage.removeItem(backupKey(String(post.id)));
    setBackup(null);
    setAutosaveNotice(null);
    setDirty(false);
    await refresh(db);
    const one = w.One;
    const view = viewUrl ? <a href={viewUrl} target="_blank" rel="noreferrer">View {one.toLowerCase()}</a> : null;
    const prev = <a href={previewUrl} target="_blank" rel="noreferrer" onClick={() => preview()}>Preview {one.toLowerCase()}</a>;
    const texts: Record<string, ReactNode> = {
      published: <>{one} published. {view}</>,
      updated: <>{one} updated. {view}</>,
      scheduled: <>{one} scheduled for: <strong>{boxDate(r.value.post_date)}</strong>. {prev}</>,
      draft_updated: <>{one} draft updated. {prev}</>,
      submitted: <>{one} submitted. {prev}</>,
    };
    setNotice({ kind: "success", text: texts[r.value.message] ?? `${one} updated.` });
  }

  async function trash() {
    if (!post) return;
    const r = await runAction<{ front_page_reset?: boolean }>(db, "post_trash", { ids: String(post.id) });
    if (!r.ok) { setNotice({ kind: "error", text: r.message }); return; }
    setDirty(false);
    await refresh(db);
    navigate(w.base, { state: { trashed: [String(post.id)], frontPageReset: Boolean(r.value.front_page_reset) } });
  }

  const permalink = (!isNew || form.title) && (
    <div id="edit-slug-box">
      <strong>Permalink:</strong>{" "}
      {!structure ? (
        <>
          {viewUrl ? <a href={viewUrl} target="_blank" rel="noreferrer">{base}/?{isPage ? "page_id" : "p"}={post.id}</a> : <span id="sample-permalink">{base}/?{isPage ? "page_id" : "p"}={post.id}</span>}{" "}
          <Link to="/settings/permalinks" className="button button-small">Change Permalink Structure</Link>
        </>
      ) : editSlug !== null ? (
        <>
          <span id="sample-permalink">{base}{permalinkPath(structure, { id: post.id, post_date: post.post_date }, "").replace(/\/$/, "")}/</span>
          <input type="text" id="new-post-slug" aria-label="URL Slug" value={editSlug} onChange={(e) => setEditSlug(e.target.value)} />{" "}
          <button type="button" className="save button button-small" onClick={() => { set({ slug: slugPreview(editSlug), slugEdited: true }); setEditSlug(null); }}>OK</button>{" "}
          <button type="button" className="cancel linkbutton" onClick={() => setEditSlug(null)}>Cancel</button>
        </>
      ) : (
        <>
          <span id="sample-permalink">
            {base}{permalinkPath(structure, { id: post.id, post_date: post.post_date }, "\u0000").split("\u0000")[0]}
            <span id="editable-post-name"><strong>{slugShown}</strong></span>
            {permalinkPath(structure, { id: post.id, post_date: post.post_date }, "\u0000").split("\u0000")[1] ?? ""}
          </span>{" "}
          <button type="button" className="edit-slug button button-small" aria-label="Edit permalink" onClick={() => setEditSlug(slugShown)}>Edit</button>
        </>
      )}
    </div>
  );

  const lastEdited = (
    <td className="autosave-info">
      <span className="autosave-message" role="status">{autosaveMsg ?? " "}</span>{" "}
      {!isNew && post.post_modified && (
        <span id="last-edit">
          {post.last_editor ? `Last edited by ${post.last_editor} on ` : "Last edited on "}
          {phpDate(site?.date_format ?? "F j, Y", post.post_modified)} at {phpDate(site?.time_format ?? "g:i a", post.post_modified)}
        </span>
      )}
    </td>
  );

  const side = (
    <div id="postbox-container-1" className="postbox-container">
      <Postbox id="submitdiv" title="Publish">
        <PublishBox storedStatus={stored} storedDate={post.post_date ?? ""} floating={(post.post_date_gmt ?? ZERO_DATE) === ZERO_DATE}
          value={form.publish} onChange={(publish) => set({ publish })} busy={busy} nowLocal={nowLocal()}
          onSave={(i) => void save(i)} onPreview={preview} onTrash={() => void trash()} canStick={!isPage}
          extra={latestRevision && <RevisionsLine count={revisions.length} latestId={latestRevision.id} />} />
      </Postbox>
      {isPage && shown("pageparentdiv") && pageData && (
        <Postbox id="pageparentdiv" title="Page Attributes">
          <PageAttributesBox pages={pageData.pages} templates={pageData.templates} editedId={post.id}
            value={form.attrs} onChange={(attrs) => set({ attrs })} />
        </Postbox>
      )}
      {!isPage && shown("categorydiv") && (
        <Postbox id="categorydiv" title="Categories">
          <CategoriesBox items={categories} checked={form.cats} onChange={(cats) => set({ cats })}
            onAdd={async (name, parentId) => {
              const r = await runAction<{ id: number }>(db, "term_add", { taxonomy: "category", name, if_exists: "use", ...(parentId ? { parent_id: parentId } : {}) });
              if (!r.ok) return { error: r.message };
              await refresh(db);
              return { id: r.value.id };
            }} />
        </Postbox>
      )}
      {!isPage && shown("tagsdiv-post_tag") && (
        <Postbox id="tagsdiv-post_tag" title="Tags">
          <TagsBox tags={form.tags} onChange={(tags) => set({ tags })}
            mostUsed={mostUsed.map((t) => ({ name: t!.name ?? "", posts: t!.posts ?? 0 }))} />
        </Postbox>
      )}
      {shown("postimagediv") && (
        <Postbox id="postimagediv" title="Featured image">
          {can(me, "upload_files")
            ? <FeaturedImageBox me={me} postId={Number(post.id)} thumbnailId={post.thumbnail_id} />
            : post.thumbnail_id ? <p>Featured image: #{post.thumbnail_id}</p> : null}
        </Postbox>
      )}
    </div>
  );

  return (
    <div className="wrap">
      <ScreenOptions togglesTitle="Screen elements" toggles={BOXES} value={so.value} layout error={so.error}
        onToggle={(h) => void so.save({ hidden: h })} onApply={() => undefined} onLayout={(l) => void so.save({ layout: l })} />
      <h1 className="wp-heading-inline">{isNew ? w.add : w.edit}</h1>
      {!isNew && <> <Link to={`${w.base}/new`} className="page-title-action">{w.add}</Link></>}
      <hr className="wp-header-end" />
      {notice && <Notice kind={notice.kind} onDismiss={() => setNotice(null)}>{notice.text}</Notice>}
      {autosaveNotice && (
        <Notice kind="warning">
          There is an autosave of this {w.One.toLowerCase()} that is more recent than the version below.{" "}
          <Link to={`/revisions/${autosaveNotice}`}>View the autosave</Link>
        </Notice>
      )}
      {backup && (
        <Notice kind="warning" onDismiss={() => { setBackup(null); sessionStorage.removeItem(backupKey(String(post.id))); }}>
          The backup of this {w.One.toLowerCase()} in your browser is different from the version below.{" "}
          <button type="button" className="linkbutton" onClick={() => {
            set({ title: backup.post_title, content: backup.post_content, excerpt: backup.post_excerpt });
            setBackup(null);
          }}>Restore the backup</button>
          <span className="help">This will replace the current editor content with the last backup version. You can use undo and redo in the editor to get the old content back or to return to the restored version.</span>
        </Notice>
      )}
      {lock.state.kind === "blocked" && (
        <PostLockedDialog name={lock.state.name} noun={isPage ? "page" : "post"} backLabel={isPage ? "All Pages" : "All Posts"}
          onBack={() => navigate(w.base)} onPreview={preview} onTakeOver={() => void lock.takeOver()} />
      )}
      {lock.state.kind === "lost" && (
        <TakenOverDialog name={lock.state.name} saving={takenSaving} backLabel={isPage ? "All Pages" : "All Posts"}
          onBack={() => { setDirty(false); navigate(w.base); }} />
      )}

      <div id="poststuff">
        <div id="post-body" className={`metabox-holder columns-${so.value.layout === 1 ? 1 : 2}`}>
          <div id="post-body-content">
            <div id="titlediv">
              <div id="titlewrap">
                <label className="screen-reader-text" htmlFor="title">Add title</label>
                <input type="text" id="title" size={30} spellCheck autoComplete="off" placeholder="Add title"
                  value={form.title} onChange={(e) => set({ title: e.target.value })} />
              </div>
              <div className="inside">{permalink}</div>
            </div>
            <div id="postdivrich" className="postarea">
              <RichEditor value={form.content} onChange={(content) => set({ content })}
                defaultTab={form.content.includes("<!-- wp:") ? "text" : "visual"}
                onAddMedia={can(me, "upload_files") ? () => setAddMedia(true) : undefined}
                insertApi={insertApi} siteBase={site?.siteurl ?? ""} />
              {addMedia && (
                <MediaPicker me={me} mode="insert" postId={Number(post.id)} onClose={() => setAddMedia(false)}
                  onInsert={(html) => insertApi.current?.(html)}
                  onChoose={async (a) => {
                    const r = await runAction(db, "post_set_thumbnail", { post_id: Number(post.id), attachment_id: Number(a.id) });
                    if (!r.ok) return r.message;
                    await refresh(db);
                    return null;
                  }} />
              )}
              <table id="post-status-info"><tbody><tr>
                <td id="wp-word-count">Word count: <span className="word-count">{wordCount(form.content)}</span></td>
                {lastEdited}
              </tr></tbody></table>
            </div>
          </div>

          {so.value.layout !== 1 && side}

          <div id="postbox-container-2" className="postbox-container">
            {so.value.layout === 1 && side}
            {hasRevisions && shown("revisionsdiv") && (
              <Postbox id="revisionsdiv" title="Revisions">
                <RevisionsBoxList items={revisions} />
              </Postbox>
            )}
            {!isPage && shown("postexcerpt") && (
              <Postbox id="postexcerpt" title="Excerpt">
                <label className="screen-reader-text" htmlFor="excerpt">Excerpt</label>
                <textarea rows={1} cols={40} id="excerpt" value={form.excerpt} onChange={(e) => set({ excerpt: e.target.value })} />
                <p>Excerpts are optional hand-crafted summaries of your content that can be used in your theme.</p>
              </Postbox>
            )}
            {shown("commentstatusdiv") && (
              <Postbox id="commentstatusdiv" title="Discussion">
                <p className="meta-options">
                  <label className="selectit"><input type="checkbox" checked={form.comments} onChange={(e) => set({ comments: e.target.checked })} /> Allow comments</label><br />
                  {!isPage && <label className="selectit"><input type="checkbox" checked={form.pings} onChange={(e) => set({ pings: e.target.checked })} /> Allow <a href="https://en.wikipedia.org/wiki/Trackback" target="_blank" rel="noreferrer">trackbacks and pingbacks</a></label>}
                </p>
              </Postbox>
            )}
            {shown("commentsdiv") && !isNew && (
              <Postbox id="commentsdiv" title="Comments">
                <CommentsBox postId={post.id} postStatus={stored} />
              </Postbox>
            )}
            {shown("slugdiv") && (
              <Postbox id="slugdiv" title="Slug">
                <label className="screen-reader-text" htmlFor="post_name">Slug</label>
                <input type="text" size={13} id="post_name" value={form.slug} onChange={(e) => set({ slug: e.target.value, slugEdited: true })} />
              </Postbox>
            )}
            {shown("authordiv") && (
              <Postbox id="authordiv" title="Author">
                <label className="screen-reader-text" htmlFor="post_author_override">Author</label>
                <select id="post_author_override" value={form.author} onChange={(e) => set({ author: Number(e.target.value) })}>
                  {authors.map((a) => <option key={a.id} value={Number(a.id)}>{a.label}</option>)}
                </select>
              </Postbox>
            )}
          </div>
        </div>
        <br className="clear" />
      </div>
    </div>
  );
});
