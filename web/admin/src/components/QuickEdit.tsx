// Quick Edit and Bulk Edit: the inline forms of the Posts and Pages lists. With `page` the
// form is the page one (chunk 02, page-quick-edit.md): Parent, Order, Template instead of
// categories, tags, pings and sticky.
import { useState } from "react";
import { CategoryChecklist, type CategoryItem } from "./CategoryChecklist";
import { DateFields } from "./DateFields";
import { ParentSelect, TemplateSelect } from "./PageAttributes";
import { dateParts, parseIdList, parseTerms, partsToText, validParts, type DateParts, type PageOption, type PageTemplate } from "../lib/wp";

/** What the page forms need besides the row. */
export interface PageFormData { pages: readonly PageOption[]; templates: readonly PageTemplate[] }

export interface AuthorItem { id: string; label: string | null }

export interface QuickEditPost {
  id: string;
  post_title: string | null;
  post_name: string | null;
  post_date: string | null;
  post_author: number | null;
  post_password: string | null;
  post_status: string | null;
  comment_status: string | null;
  ping_status: string | null;
  sticky: number | null;
  category_ids?: string | null;
  tags?: string | null;
  post_parent?: number | null;
  menu_order?: number | null;
  page_template?: string | null;
}

export type QuickEditArgs = {
  id: number; post_title: string; post_name: string; date: string; post_author: number; post_password: string;
  private: boolean; allow_comments: boolean; post_status: string;
  category_ids?: string; tags?: string; allow_pings?: boolean; sticky?: boolean;
  post_parent?: number; menu_order?: number; page_template?: string;
};

export function QuickEditRow({ post, categories, authors, colSpan, onCancel, onSubmit, page }: {
  post: QuickEditPost; categories: readonly CategoryItem[]; authors: readonly AuthorItem[]; colSpan: number;
  onCancel: () => void; onSubmit: (args: QuickEditArgs) => Promise<string | null>; page?: PageFormData;
}) {
  const stored = post.post_status ?? "draft";
  const [title, setTitle] = useState(post.post_title ?? "");
  const [slug, setSlug] = useState(post.post_name ?? "");
  const [date, setDate] = useState<DateParts>(dateParts(post.post_date) ?? { year: "", month: "01", day: "", hour: "", minute: "", second: "00" });
  const [author, setAuthor] = useState(String(post.post_author ?? ""));
  const [password, setPassword] = useState(post.post_password ?? "");
  const [priv, setPriv] = useState(stored === "private");
  const [cats, setCats] = useState(new Set(parseIdList(post.category_ids)));
  const [tags, setTags] = useState(parseTerms(post.tags).map((t) => t.name).join(", "));
  const [comments, setComments] = useState(post.comment_status === "open");
  const [pings, setPings] = useState(post.ping_status === "open");
  const [status, setStatus] = useState(stored === "private" ? "publish" : stored);
  const [sticky, setSticky] = useState(Boolean(post.sticky));
  const [parent, setParent] = useState(String(post.post_parent ?? 0));
  const [order, setOrder] = useState(String(post.menu_order ?? 0));
  const [template, setTemplate] = useState(post.page_template || "default");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!validParts(date)) { setError("Invalid date."); return; }
    setBusy(true);
    setError(null);
    const base = {
      id: Number(post.id), post_title: title, post_name: slug, date: partsToText({ ...date, second: dateParts(post.post_date)?.second ?? "00" }),
      post_author: Number(author), post_password: priv ? "" : password, private: priv,
      allow_comments: comments, post_status: status,
    };
    const err = await onSubmit(page
      ? { ...base, post_parent: Number(parent), menu_order: Number(order) || 0, page_template: template }
      : { ...base, category_ids: [...cats].join(","), tags, allow_pings: pings, sticky: !priv && password === "" && sticky });
    setBusy(false);
    if (err) setError(err);
  }

  const statusOptions: [string, string][] = [];
  if (stored === "publish" || stored === "private" || stored === "future" || stored === "draft" || stored === "pending") statusOptions.push(["publish", "Published"]);
  if (stored === "future") statusOptions.push(["future", "Scheduled"]);
  statusOptions.push(["pending", "Pending Review"], ["draft", "Draft"]);

  return (
    <tr className="inline-edit-row inline-edit-row-post quick-edit-row">
      <td colSpan={colSpan} className="colspanchange">
        <div className="inline-edit-wrapper" role="region" aria-labelledby="quick-edit-legend">
          <fieldset className="inline-edit-col-left">
            <legend className="inline-edit-legend" id="quick-edit-legend">Quick Edit</legend>
            <div className="inline-edit-col">
              <label><span className="title">Title</span><span className="input-text-wrap"><input type="text" value={title} onChange={(e) => setTitle(e.target.value)} /></span></label>
              <label><span className="title">Slug</span><span className="input-text-wrap"><input type="text" value={slug} onChange={(e) => setSlug(e.target.value)} /></span></label>
              <fieldset className="inline-edit-date"><legend><span className="title">Date</span></legend><DateFields value={date} onChange={setDate} idPrefix="qe-" /></fieldset>
              <br className="clear" />
              <label className="inline-edit-author"><span className="title">Author</span>
                <select value={author} onChange={(e) => setAuthor(e.target.value)}>
                  {authors.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
                </select>
              </label>
              <div className="inline-edit-group wp-clearfix">
                <label className="alignleft"><span className="title">Password</span>
                  <span className="input-text-wrap"><input type="text" className="inline-edit-password-input" value={password} disabled={priv} onChange={(e) => setPassword(e.target.value)} /></span>
                </label>
                <span className="alignleft inline-edit-or">–OR–</span>
                <label className="alignleft inline-edit-private"><input type="checkbox" checked={priv} onChange={(e) => setPriv(e.target.checked)} /> <span className="checkbox-title">Private</span></label>
              </div>
            </div>
          </fieldset>
          {page ? (
            <fieldset className="inline-edit-col-center inline-edit-page-attributes">
              <div className="inline-edit-col">
                <label><span className="title">Parent</span>
                  <ParentSelect pages={page.pages} editedId={post.id} value={parent} onChange={setParent} noneLabel="Main Page (no parent)" />
                </label>
                <label><span className="title">Order</span><span className="input-text-wrap"><input type="text" className="inline-edit-menu-order-input" value={order} onChange={(e) => setOrder(e.target.value)} /></span></label>
                <label><span className="title">Template</span>
                  <TemplateSelect templates={page.templates} value={template} onChange={setTemplate} />
                </label>
              </div>
            </fieldset>
          ) : (
            <>
              <fieldset className="inline-edit-col-center inline-edit-categories">
                <div className="inline-edit-col">
                  <span className="title inline-edit-categories-label">Categories</span>
                  <CategoryChecklist className="cat-checklist category-checklist" items={categories} checked={cats}
                    onChange={(id, on) => { const n = new Set(cats); if (on) n.add(id); else n.delete(id); setCats(n); }} />
                </div>
              </fieldset>
              <fieldset className="inline-edit-col-right inline-edit-tags-wrap">
                <div className="inline-edit-tags">
                  <label className="inline-edit-tags-label"><span className="title">Tags</span>
                    <textarea cols={22} rows={1} className="tax_input_post_tag" value={tags} onChange={(e) => setTags(e.target.value)} />
                  </label>
                  <p className="howto">Separate tags with commas</p>
                </div>
              </fieldset>
            </>
          )}
          <fieldset className="inline-edit-col-right">
            <div className="inline-edit-col">
              <div className="inline-edit-group wp-clearfix">
                <label className="alignleft"><input type="checkbox" checked={comments} onChange={(e) => setComments(e.target.checked)} /> <span className="checkbox-title">Allow Comments</span></label>
                {!page && <label className="alignleft"><input type="checkbox" checked={pings} onChange={(e) => setPings(e.target.checked)} /> <span className="checkbox-title">Allow Pings</span></label>}
              </div>
              <div className="inline-edit-group wp-clearfix">
                <label className="inline-edit-status alignleft"><span className="title">Status</span>
                  <select value={status} onChange={(e) => setStatus(e.target.value)}>
                    {statusOptions.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                </label>
                {!page && !priv && password === "" && (
                  <label className="alignleft"><input type="checkbox" checked={sticky} onChange={(e) => setSticky(e.target.checked)} /> <span className="checkbox-title">Make this post sticky</span></label>
                )}
              </div>
            </div>
          </fieldset>
          <div className="submit inline-edit-save">
            <button type="button" className="button button-primary save" disabled={busy} onClick={() => void submit()}>Update</button>{" "}
            <button type="button" className="button cancel" onClick={onCancel}>Cancel</button>
            {busy && <span className="spinner is-active" />}
            {error && <div className="notice notice-error notice-alt inline"><p className="error" role="alert">{error}</p></div>}
          </div>
        </div>
      </td>
    </tr>
  );
}

export interface BulkPost { id: string; post_title: string | null; category_ids?: string | null }

export type BulkEditArgs = {
  ids: string; post_author: string; comment_status: string; post_status: string;
  category_ids?: string; indeterminate_category_ids?: string; tags?: string; ping_status?: string; sticky?: string;
  post_parent?: string; page_template?: string;
};

export function BulkEditRow({ posts, categories, authors, colSpan, onRemove, onCancel, onSubmit, page }: {
  posts: BulkPost[]; categories: readonly CategoryItem[]; authors: readonly AuthorItem[]; colSpan: number;
  onRemove: (id: string) => void; onCancel: () => void; onSubmit: (args: BulkEditArgs) => Promise<string | null>;
  page?: PageFormData;
}) {
  // A category on every chosen post starts ticked, on some indeterminate.
  const counts = new Map<number, number>();
  for (const p of posts) for (const c of parseIdList(p.category_ids)) counts.set(c, (counts.get(c) ?? 0) + 1);
  const allOn = new Set([...counts].filter(([, n]) => n === posts.length).map(([c]) => c));
  const someOn = new Set([...counts].filter(([, n]) => n < posts.length).map(([c]) => c));
  const [ticked, setTicked] = useState<Set<number>>(allOn);
  const [indet, setIndet] = useState<Set<number>>(someOn);
  const [tags, setTags] = useState("");
  const [author, setAuthor] = useState("-1");
  const [comments, setComments] = useState("");
  const [pings, setPings] = useState("");
  const [status, setStatus] = useState("-1");
  const [sticky, setSticky] = useState("-1");
  const [parent, setParent] = useState("-1");
  const [template, setTemplate] = useState("-1");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const touched = ticked.size !== allOn.size || [...ticked].some((c) => !allOn.has(c)) || indet.size !== someOn.size;

  async function submit() {
    setBusy(true);
    setError(null);
    const base = { ids: posts.map((p) => p.id).join(","), post_author: author, comment_status: comments, post_status: status };
    const err = await onSubmit(page ? { ...base, post_parent: parent, page_template: template } : {
      ...base,
      // Nothing touched: categories are left alone (WordPress sends none).
      category_ids: touched ? [...ticked].join(",") : "",
      indeterminate_category_ids: [...indet].join(","),
      tags, ping_status: pings, sticky,
    });
    setBusy(false);
    if (err) setError(err);
  }

  return (
    <tr className="inline-edit-row inline-edit-row-post bulk-edit-row bulk-edit-row-post">
      <td colSpan={colSpan} className="colspanchange">
        <div className="inline-edit-wrapper" role="region" aria-labelledby="bulk-edit-legend">
          <fieldset className="inline-edit-col-left">
            <legend className="inline-edit-legend" id="bulk-edit-legend">Bulk Edit</legend>
            <div className="inline-edit-col">
              <div id="bulk-title-div">
                <ul id="bulk-titles-list" role="list">
                  {posts.map((p) => (
                    <li key={p.id}>
                      <button type="button" className="ntdelbutton" onClick={() => onRemove(p.id)}><span aria-hidden>ⓧ</span><span className="screen-reader-text">Remove “{p.post_title}” from Bulk Edit</span></button>
                      <span className="title">{p.post_title || "(no title)"}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </fieldset>
          {page ? (
            <fieldset className="inline-edit-col-center inline-edit-page-attributes">
              <div className="inline-edit-col">
                <label><span className="title">Parent</span>
                  <ParentSelect pages={page.pages} value={parent} onChange={setParent} noneLabel="Main Page (no parent)" noChange />
                </label>
                <label><span className="title">Template</span>
                  <TemplateSelect templates={page.templates} value={template} onChange={setTemplate} noChange />
                </label>
              </div>
            </fieldset>
          ) : (
            <>
              <fieldset className="inline-edit-col-center inline-edit-categories">
                <div className="inline-edit-col">
                  <span className="title inline-edit-categories-label">Categories</span>
                  <CategoryChecklist className="cat-checklist category-checklist" items={categories} checked={ticked} indeterminate={indet}
                    onChange={(id, on) => {
                      const n = new Set(ticked); if (on) n.add(id); else n.delete(id); setTicked(n);
                      const i = new Set(indet); i.delete(id); setIndet(i);
                    }} />
                </div>
              </fieldset>
              <fieldset className="inline-edit-col-right inline-edit-tags-wrap">
                <div className="inline-edit-tags">
                  <label className="inline-edit-tags-label"><span className="title">Tags</span>
                    <textarea cols={22} rows={1} value={tags} onChange={(e) => setTags(e.target.value)} />
                  </label>
                  <p className="howto">Separate tags with commas</p>
                </div>
              </fieldset>
            </>
          )}
          <fieldset className="inline-edit-col-right">
            <div className="inline-edit-col">
              <label className="inline-edit-author"><span className="title">Author</span>
                <select value={author} onChange={(e) => setAuthor(e.target.value)}>
                  <option value="-1">— No Change —</option>
                  {authors.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
                </select>
              </label>
              <div className="inline-edit-group wp-clearfix">
                <label className="alignleft"><span className="title">Comments</span>
                  <select value={comments} onChange={(e) => setComments(e.target.value)}>
                    <option value="">— No Change —</option><option value="open">Allow</option><option value="closed">Do not allow</option>
                  </select>
                </label>
                {!page && (
                  <label className="alignright"><span className="title">Pings</span>
                    <select value={pings} onChange={(e) => setPings(e.target.value)}>
                      <option value="">— No Change —</option><option value="open">Allow</option><option value="closed">Do not allow</option>
                    </select>
                  </label>
                )}
              </div>
              <div className="inline-edit-group wp-clearfix">
                <label className="inline-edit-status alignleft"><span className="title">Status</span>
                  <select value={status} onChange={(e) => setStatus(e.target.value)}>
                    <option value="-1">— No Change —</option><option value="publish">Published</option><option value="future">Scheduled</option>
                    <option value="private">Private</option><option value="pending">Pending Review</option><option value="draft">Draft</option>
                  </select>
                </label>
                {!page && (
                  <label className="alignright"><span className="title">Sticky</span>
                    <select value={sticky} onChange={(e) => setSticky(e.target.value)}>
                      <option value="-1">— No Change —</option><option value="sticky">Sticky</option><option value="unsticky">Not Sticky</option>
                    </select>
                  </label>
                )}
              </div>
            </div>
          </fieldset>
          <div className="submit inline-edit-save">
            <button type="button" className="button button-primary" disabled={busy || posts.length === 0} onClick={() => void submit()}>Update</button>{" "}
            <button type="button" className="button cancel" onClick={onCancel}>Cancel</button>
            {busy && <span className="spinner is-active" />}
            {error && <div className="notice notice-error notice-alt inline"><p className="error" role="alert">{error}</p></div>}
          </div>
        </div>
      </td>
    </tr>
  );
}
