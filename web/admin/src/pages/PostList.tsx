// The Posts and Pages lists (edit.php, edit.php?post_type=page): views, filters, search, sort,
// paging, row actions, Quick Edit, Bulk Edit, Screen Options, Empty Trash. One list for both
// types; `postType="page"` gives the page tree (menu order, then title, "— " per level),
// the page labels and the Page Attributes fields in Quick and Bulk Edit.
// Specs: 01 notes/posts-list.md, quick-edit.md, bulk-edit.md, screen-options.md, trash.md;
// 02 notes/pages-list.md, page-quick-edit.md, page-trash-delete.md; 04 comments-list.md (bubble).
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { observer, useCollection, useCount, useWindow } from "@vantage-ui/client/react";
import { useDb } from "../db";
import type { Me } from "../auth";
import type { PagesFields, PostsFields } from "../vantage.gen";
import { refresh, runAction, type Db } from "../lib/run";
import { useSettings } from "../lib/settings";
import { excerpt, listDate, pageStateLabels, parseTerms, permalinkPath, treeOrder, type PageOption } from "../lib/wp";
import { Pagination } from "../components/Pagination";
import { ScreenOptions } from "../components/ScreenOptions";
import { CommentBubble } from "../components/CommentBubble";
import { useScreenOptions } from "../hooks/useScreenOptions";
import { usePageTemplates } from "../hooks/usePageTemplates";
import { BulkEditRow, QuickEditRow, type BulkEditArgs, type PageFormData, type QuickEditArgs } from "../components/QuickEdit";
import type { CategoryItem } from "../components/CategoryChecklist";
import { LockedInfo } from "../components/LockDialogs";

export type PostType = "post" | "page";

/** A row of either list: the fields both share, plus each type's own. */
export type ListRow = { id: string } & Partial<Omit<PostsFields, "id">> & Partial<Omit<PagesFields, "id">>;

const HIDDEN = ["trash", "auto-draft"];

type View = "all" | "mine" | "publish" | "sticky" | "draft" | "pending" | "private" | "future" | "trash";

const VIEWS: { key: View; label: string; posts?: true }[] = [
  { key: "all", label: "All" },
  { key: "mine", label: "Mine" },
  { key: "publish", label: "Published" },
  { key: "sticky", label: "Sticky", posts: true },
  { key: "draft", label: "Drafts" },
  { key: "pending", label: "Pending" },
  { key: "private", label: "Private" },
  { key: "future", label: "Scheduled" },
  { key: "trash", label: "Trash" },
];

const POST_COLUMNS = [
  { id: "author", label: "Author" },
  { id: "categories", label: "Categories" },
  { id: "tags", label: "Tags" },
  { id: "comments", label: "Comments" },
  { id: "date", label: "Date" },
];
const PAGE_COLUMNS = [
  { id: "author", label: "Author" },
  { id: "comments", label: "Comments" },
  { id: "date", label: "Date" },
];

type Where = Record<string, unknown>;
type OrderBy = "tree" | "title" | "comments" | "date" | "modified";

const WORDS = {
  post: { one: "post", many: "posts", Plural: "Posts", add: "Add New Post", base: "/posts", screen: "edit-post" as const, edit: "Edit Post" },
  page: { one: "page", many: "pages", Plural: "Pages", add: "Add Page", base: "/pages", screen: "edit-page" as const, edit: "Edit Page" },
};

function viewWhere(view: View, me: Me): Where {
  switch (view) {
    case "all": return { post_status: { not_in: HIDDEN } };
    case "mine": return { post_status: { not_in: HIDDEN }, post_author: me.userId };
    case "sticky": return { post_status: "publish", sticky: 1 };
    default: return { post_status: view };
  }
}

/** The entity of the type. Both are read the same way; the page one has the tree columns. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function entity(db: Db, postType: PostType): any {
  return postType === "page" ? db.pages : db.posts;
}

function postStates(p: ListRow, view: View): string[] {
  const out: string[] = [];
  if (p.has_password) out.push("Password protected");
  const st = p.post_status;
  if (st === "private" && view !== "private") out.push("Private");
  if (st === "draft" && view !== "draft") out.push("Draft");
  if (st === "pending" && view !== "pending") out.push("Pending");
  if (p.sticky && st !== "trash" && view !== "sticky") out.push("Sticky");
  if (st === "future" && view !== "future") out.push("Scheduled");
  out.push(...pageStateLabels(p.page_state));
  return out;
}

// --- status links ---------------------------------------------------------------------------

const ViewLink = observer(({ v, me, current, first, postType }: { v: (typeof VIEWS)[number]; me: Me; current: View; first: boolean; postType: PostType }) => {
  const db = useDb();
  const { count } = useCount(entity(db, postType).where(viewWhere(v.key, me)));
  if (v.key !== "all" && !count) return null;
  const base = WORDS[postType].base;
  const href = v.key === "all" ? base : v.key === "mine" ? `${base}?author=me` : v.key === "sticky" ? `${base}?show_sticky=1` : `${base}?post_status=${v.key}`;
  return (
    <li className={v.key}>
      {!first && " | "}
      <Link to={href} className={current === v.key ? "current" : ""} aria-current={current === v.key ? "page" : undefined}>
        {v.label} <span className="count">({count ?? "…"})</span>
      </Link>
    </li>
  );
});

// --- filters ---------------------------------------------------------------------------------

const MonthSelect = observer(({ value, onChange, postType }: { value: string; onChange: (v: string) => void; postType: PostType }) => {
  const db = useDb();
  const { items } = useCollection(db.post_months.where({ post_type: postType }));
  return (
    <select aria-label="Filter by date" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">All dates</option>
      {items.map((m) => <option key={m.id} value={m.month ?? ""}>{m.label}</option>)}
    </select>
  );
});

function CategorySelect({ items, value, onChange }: { items: CategoryItem[]; value: string; onChange: (v: string) => void }) {
  return (
    <select aria-label="Filter by category" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">All Categories</option>
      {treeOrder(items, (c) => c.parent_id ?? 0).map(({ item, depth }) => (
        <option key={item.id} value={String(item.id)}>{"   ".repeat(depth)}{item.name}</option>
      ))}
    </select>
  );
}

// --- one row ---------------------------------------------------------------------------------

export interface RowTitle { dashes: number; parentHint: string | null }

export const PostRow = observer(({ p, postType, view, hidden, extended, checked, onCheck, onAction, onQuickEdit, busy, viewUrl, title: shape, lockedBy }: {
  p: ListRow; postType: PostType; view: View; hidden: Set<string>; extended: boolean; checked: boolean; onCheck: (on: boolean) => void;
  onAction: (op: "trash" | "restore" | "delete", ids: string[]) => void; onQuickEdit: () => void; busy: boolean;
  viewUrl: string | null; title?: RowTitle;
  /** Someone else holds the edit lock (chunk 08): a lock instead of the checkbox, and their name. */
  lockedBy?: string | null;
}) => {
  const base = WORDS[postType].base;
  const trash = p.post_status === "trash";
  const title = p.post_title || "(no title)";
  const states = postStates(p, view);
  const cats = parseTerms(p.categories);
  const tags = parseTerms(p.tags);
  const dateLabel = p.post_status === "publish" ? "Published" : p.post_status === "future" ? "Scheduled" : "Last Modified";
  const dateValue = p.post_status === "publish" || p.post_status === "future" ? p.post_date : p.post_modified;
  const previewable = ["draft", "pending", "future"].includes(p.post_status ?? "");
  const dashes = shape ? "— ".repeat(shape.dashes) : "";

  return (
    <tr className={`iedit status-${p.post_status ?? ""} ${shape?.dashes ? `level-${shape.dashes}` : "level-0"} ${checked ? "is-checked" : ""} ${busy ? "is-busy" : ""} ${lockedBy ? "wp-locked" : ""}`}>
      <th scope="row" className="check-column">
        {lockedBy
          ? <span className="locked-indicator" title={`${lockedBy} is currently editing`}><span aria-hidden>🔒</span><span className="screen-reader-text">“{title}” is locked</span></span>
          : <input type="checkbox" aria-label={`Select ${title}`} checked={checked} onChange={(e) => onCheck(e.target.checked)} />}
      </th>
      <td className="column-title column-primary page-title">
        <strong>
          {dashes}
          {trash ? <span>{title}</span> : <Link className="row-title" to={`${base}/${p.id}/edit`}>{title}</Link>}
          {states.length > 0 && <> — <span className="post-state">{states.join(", ")}</span></>}
          {shape?.parentHint && <> | Parent Page: {shape.parentHint}</>}
        </strong>
        {postType === "page" && (p.post_parent ?? 0) > 0 && p.parent_title && <span className="screen-reader-text">Child of {p.parent_title}</span>}
        {lockedBy && <LockedInfo name={lockedBy} />}
        {extended && !trash && p.post_password === "" && <p className="excerpt">{excerpt(p.summary)}</p>}
        <div className="row-actions">
          {trash ? (
            <>
              <span className="untrash"><button type="button" className="linkbutton" onClick={() => onAction("restore", [p.id])}>Restore</button> | </span>
              <span className="delete"><button type="button" className="linkbutton submitdelete" onClick={() => onAction("delete", [p.id])}>Delete Permanently</button></span>
            </>
          ) : (
            <>
              <span className="edit"><Link to={`${base}/${p.id}/edit`}>Edit</Link> | </span>
              <span className="inline"><button type="button" className="linkbutton editinline" onClick={onQuickEdit}>Quick&nbsp;Edit</button> | </span>
              <span className="trash"><button type="button" className="linkbutton submitdelete" onClick={() => onAction("trash", [p.id])}>Trash</button> | </span>
              <span className="view">
                {previewable
                  ? <a href={`/posts/${p.id}/preview`} target="_blank" rel="noreferrer">Preview</a>
                  : viewUrl ? <a href={viewUrl} target="_blank" rel="noreferrer">View</a>
                    : <span className="linkbutton is-placeholder" title="The public site is not set up yet">View</span>}
              </span>
            </>
          )}
        </div>
      </td>
      {!hidden.has("author") && (
        <td className="column-author">
          {p.author_name ? <Link to={`${base}?author=${p.post_author ?? ""}`}>{p.author_name}</Link>
            : <><span aria-hidden>—</span><span className="screen-reader-text">(no author)</span></>}
        </td>
      )}
      {postType === "post" && !hidden.has("categories") && (
        <td className="column-categories">
          {cats.length === 0 ? <span aria-hidden>—</span> :
            cats.map((c, i) => <span key={c.id}>{i > 0 && ", "}<Link to={`/posts?cat=${c.id}`}>{c.name}</Link></span>)}
        </td>
      )}
      {postType === "post" && !hidden.has("tags") && (
        <td className="column-tags">
          {tags.length === 0 ? <span aria-hidden>—</span> :
            tags.map((t, i) => <span key={t.id}>{i > 0 && ", "}<Link to={`/posts?tag=${t.id}`}>{t.name}</Link></span>)}
        </td>
      )}
      {!hidden.has("comments") && (
        <td className="column-comments">
          <CommentBubble postId={p.id} approved={p.comment_count ?? 0} pending={p.pending_comments ?? 0} linked={!trash} />
        </td>
      )}
      {!hidden.has("date") && <td className="column-date">{dateLabel}<br />{listDate(dateValue)}</td>}
    </tr>
  );
});

/** Dashes and the " | Parent Page" hint of each page row (pages-list.md). */
export function pageTitles(rows: readonly ListRow[], mode: "tree" | "search" | "flat"): Map<string, RowTitle> {
  const out = new Map<string, RowTitle>();
  const shown = new Set<string>();
  for (const r of rows) {
    const hasParent = (r.post_parent ?? 0) > 0 && Boolean(r.parent_title);
    const parentShown = shown.has(String(r.post_parent));
    out.set(r.id, {
      dashes: mode === "flat" ? 0 : r.depth ?? 0,
      parentHint: hasParent && (mode !== "tree" || !parentShown) ? r.parent_title ?? null : null,
    });
    shown.add(r.id);
  }
  return out;
}

// --- the screen ------------------------------------------------------------------------------

interface ListNotice { text: ReactNode; undo?: string[]; error?: boolean }

export const PostList = observer(({ me, postType = "post" }: { me: Me; postType?: PostType }) => {
  const db = useDb();
  const words = WORDS[postType];
  const isPage = postType === "page";
  const settings = useSettings();
  const location = useLocation();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const so = useScreenOptions(words.screen);
  const perPage = so.value.perPage || 20;
  const columns = isPage ? PAGE_COLUMNS : POST_COLUMNS;
  const extended = !isPage && so.value.mode === "excerpt";

  const status = params.get("post_status") ?? "";
  const authorParam = params.get("author") ?? "";
  const view: View = !isPage && params.get("show_sticky") === "1" ? "sticky"
    : status && VIEWS.some((v) => v.key === status) ? (status as View)
    : authorParam === "me" ? "mine" : "all";
  // The Comments column is left out of the Drafts, Pending and Scheduled views (get_columns).
  const hidden = new Set([...so.value.hidden, ...(["draft", "pending", "future"].includes(view) ? ["comments"] : [])]);
  const authorId = authorParam === "me" ? me.userId : authorParam ? Number(authorParam) : null;
  const month = params.get("m") ?? "";
  const cat = isPage ? "" : params.get("cat") ?? "";
  const tag = isPage ? "" : params.get("tag") ?? "";
  const s = params.get("s") ?? "";
  const orderParam = params.get("orderby");
  // Drafts sort by last modified (newest first), Pending by modified (oldest first), as WordPress.
  const orderby: OrderBy = orderParam === "title" ? "title" : orderParam === "comment_count" ? "comments" : orderParam === "date" ? "date"
    : view === "draft" || view === "pending" ? "modified" : isPage ? "tree" : "date";
  const order: "asc" | "desc" = params.get("order") === "asc" ? "asc" : params.get("order") === "desc" ? "desc"
    : orderby === "title" || orderby === "tree" ? "asc" : orderby === "modified" && view === "pending" ? "asc" : "desc";
  const paged = Math.max(1, Number(params.get("paged") ?? "1") || 1);

  const update = (changes: Record<string, string | null>, keepPage = false) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    if (!keepPage) next.delete("paged");
    setParams(next);
  };

  // The server filters, sorts and pages.
  const where: Where = { ...viewWhere(view, me) };
  if (authorId !== null && !Number.isNaN(authorId)) where.post_author = authorId;
  if (month) where.month = month;
  if (cat) where.category_ids = { like: `,${cat},` };
  if (tag) where.tag_ids = { like: `,${tag},` };
  if (s) where.haystack = { like: s };
  const sortCol = { tree: "tree_key", title: "post_title", comments: "comment_count", date: "post_date", modified: "post_modified" }[orderby];
  const collection = entity(db, postType).where(where).sort(sortCol, order);
  const page = useWindow(collection, (paged - 1) * perPage, perPage);
  const { count: total } = useCount(collection);
  const { count: trashCount } = useCount(entity(db, postType).where({ post_status: "trash" }));
  const categories = useCollection(db.categories.where(isPage ? { name: "\u0000" } : {})).items as unknown as CategoryItem[];
  const authors = useCollection(db.authors.where({})).items;
  const site = useCollection(db.site.where({})).items[0];
  const pageData = usePageFormData(isPage);

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulk, setBulk] = useState({ top: "-1", bottom: "-1" });
  const [monthDraft, setMonthDraft] = useState(month);
  const [catDraft, setCatDraft] = useState(cat);
  const [search, setSearch] = useState(s);
  const [notice, setNotice] = useState<ListNotice | null>(null);
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [quickId, setQuickId] = useState<string | null>(null);
  const [bulkIds, setBulkIds] = useState<string[] | null>(null);

  useEffect(() => { setMonthDraft(month); setCatDraft(cat); setSearch(s); }, [month, cat, s]);
  useEffect(() => { setSelected(new Set()); setBulkIds(null); setQuickId(null); }, [params]);
  // "Move to Trash" in the editor lands here with the Undo notice.
  useEffect(() => {
    const st = location.state as { trashed?: string[]; frontPageReset?: boolean } | null;
    if (st?.trashed) {
      setNotice({ text: <>{trashText(st.trashed.length)}{st.frontPageReset && <> Your homepage now shows your latest posts.</>}</>, undo: st.trashed });
      navigate(location.pathname + location.search, { replace: true, state: null });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location, navigate]);

  const n = (k: number, verb: string) => (k === 1 ? `1 ${words.one} ${verb}` : `${k} ${words.many} ${verb}`);
  const trashText = (k: number) => `${n(k, "moved to the Trash.")}`;

  const rows = (page.items as (ListRow | undefined)[]).filter((p): p is ListRow => p !== undefined);
  const titles = isPage ? pageTitles(rows, s ? "search" : orderby === "tree" ? "tree" : "flat") : null;
  // Edit locks of the rows on screen held by someone else (chunk 08; re-read every 10 s).
  const lockRows = useCollection(db.post_locks.where({ ID: { in: rows.length ? rows.map((p) => Number(p.id)) : [-1] } })).items;
  const lockedBy = new Map(lockRows.filter((l) => l.lock_user !== me.userId).map((l) => [String(l.id), l.lock_name ?? ""]));
  const lockedText = (k: number) => k === 1 ? `1 ${words.one} not updated, somebody is editing it.` : `${k} ${words.many} not updated, somebody is editing them.`;
  const allChecked = rows.length > 0 && rows.every((p) => selected.has(p.id));
  const colSpan = 2 + columns.filter((c) => !hidden.has(c.id)).length;

  async function run(op: "trash" | "restore" | "delete" | "undo", ids: string[]) {
    if (ids.length === 0) return;
    setBusyIds(new Set(ids));
    const r = op === "trash" ? await runAction<{ moved: number; locked?: number; front_page_reset?: boolean }>(db, "post_trash", { ids: ids.join(",") })
      : op === "delete" ? await runAction<{ deleted: number }>(db, "post_delete", { ids: ids.join(",") })
      : await runAction<{ restored: number }>(db, "post_restore", { ids: ids.join(","), ...(op === "undo" ? { previous_status: true } : {}) });
    setBusyIds(new Set());
    if (!r.ok) { setNotice({ text: r.message, error: true }); return; }
    await refresh(db);
    setSelected(new Set());
    const k = ids.length;
    if (op === "trash") {
      const v = r.value as { moved?: number; locked?: number; front_page_reset?: boolean };
      const moved = v.moved ?? k;
      const locked = v.locked ?? 0;
      const movedIds = locked > 0 ? ids.filter((x) => !lockedBy.has(x)) : ids;
      setNotice({
        text: <>{moved > 0 && trashText(moved)}{locked > 0 && <> {lockedText(locked)}</>}{v.front_page_reset && <> Your homepage now shows your latest posts.</>}</>,
        undo: moved > 0 ? movedIds : undefined,
      });
    } else if (op === "restore") setNotice({ text: k === 1 ? <>{n(1, "restored from the Trash.")} <Link to={`${words.base}/${ids[0]}/edit`}>{words.edit}</Link></> : n(k, "restored from the Trash.") });
    else if (op === "undo") setNotice({ text: n(k, "restored from the Trash.") });
    else setNotice({ text: n(k, "permanently deleted.") });
  }

  async function emptyTrash() {
    const k = trashCount ?? 0;
    if (!window.confirm(`Permanently delete all ${k} ${k === 1 ? words.one : words.many} in the Trash?`)) return;
    const r = await runAction<{ deleted: number }>(db, "posts_empty_trash", { post_type: postType });
    if (!r.ok) { setNotice({ text: r.message, error: true }); return; }
    await refresh(db);
    setNotice({ text: n(r.value.deleted, "permanently deleted.") });
  }

  function applyBulk(which: "top" | "bottom") {
    const action = bulk[which];
    const ids = rows.filter((p) => selected.has(p.id)).map((p) => p.id);
    if (action === "-1") return;
    if (ids.length === 0) { setNotice({ text: "Please select at least one item to perform this action on.", error: true }); return; }
    if (action === "edit") { setQuickId(null); setBulkIds(ids); return; }
    if (action === "trash") void run("trash", ids);
    if (action === "untrash") void run("restore", ids);
    if (action === "delete") void run("delete", ids);
  }

  async function quickSave(args: QuickEditArgs): Promise<string | null> {
    const r = await runAction(db, "post_quick_edit", args);
    if (!r.ok) return r.message;
    await refresh(db);
    setQuickId(null);
    return null;
  }

  async function bulkSave(args: BulkEditArgs): Promise<string | null> {
    const r = await runAction<{ updated: number; skipped: number; locked?: number; skipped_titles?: string[] }>(db, "post_bulk_edit", args);
    if (!r.ok) return r.message;
    await refresh(db);
    setBulkIds(null);
    setSelected(new Set());
    const { updated, skipped, skipped_titles: names = [] } = r.value;
    setNotice({
      text: <>
        {n(updated, "updated.")}
        {skipped > 0 && <> {n(skipped, "not updated.")}</>}
        {(r.value.locked ?? 0) > 0 && <> {lockedText(r.value.locked ?? 0)}</>}
        {names.length > 0 && <> Not updated: {names.join(", ")} (a page can’t be a sub-page of itself or of one of its sub-pages).</>}
      </>,
    });
    return null;
  }

  const sortLink = (col: "title" | "comments" | "date", label: ReactNode, className = "") => {
    const active = orderby === col;
    const nextOrder = active ? (order === "asc" ? "desc" : "asc") : col === "title" ? "asc" : "desc";
    const param = col === "comments" ? "comment_count" : col;
    return (
      <th scope="col" className={`manage-column column-${col} ${col === "title" ? "column-primary" : ""} ${className} ${active ? `sorted ${order}` : "sortable"}`}
        aria-sort={active ? (order === "asc" ? "ascending" : "descending") : undefined}>
        <button type="button" className="sort-link" onClick={() => update({ orderby: param, order: nextOrder })}>
          <span>{label}</span>
          <span className="sorting-indicators" aria-hidden>
            <span className={`sorting-indicator asc ${active && order === "asc" ? "on" : ""}`}>▲</span>
            <span className={`sorting-indicator desc ${active && order === "desc" ? "on" : ""}`}>▼</span>
          </span>
        </button>
      </th>
    );
  };

  const bulkOptions = view === "trash"
    ? [["-1", "Bulk actions"], ["untrash", "Restore"], ["delete", "Delete permanently"]]
    : [["-1", "Bulk actions"], ["edit", "Edit"], ["trash", "Move to Trash"]];

  const tablenav = (which: "top" | "bottom") => (
    <div className={`tablenav ${which}`}>
      <div className="alignleft actions bulkactions">
        <select aria-label="Select bulk action" value={bulk[which]} onChange={(e) => setBulk({ ...bulk, [which]: e.target.value })}>
          {bulkOptions.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>{" "}
        <button type="button" className="button action" onClick={() => applyBulk(which)}>Apply</button>
      </div>
      {which === "top" && (
        <div className="alignleft actions">
          <MonthSelect value={monthDraft} onChange={setMonthDraft} postType={postType} />{" "}
          {!isPage && <><CategorySelect items={categories} value={catDraft} onChange={setCatDraft} />{" "}</>}
          <button type="button" className="button" onClick={() => update({ m: monthDraft || null, cat: catDraft || null })}>Filter</button>
          {view === "trash" && (trashCount ?? 0) > 0 && <>{" "}<button type="button" className="button apply" onClick={() => void emptyTrash()}>Empty Trash</button></>}
        </div>
      )}
      {which === "bottom" && view === "trash" && (trashCount ?? 0) > 0 && (
        <div className="alignleft actions"><button type="button" className="button apply" onClick={() => void emptyTrash()}>Empty Trash</button></div>
      )}
      <Pagination total={total} perPage={perPage} page={paged} where={which} setPage={(p) => update({ paged: p > 1 ? String(p) : null }, true)} />
      <br className="clear" />
    </div>
  );

  const header = (
    <tr>
      <td className="manage-column column-cb check-column">
        <input type="checkbox" aria-label="Select All" checked={allChecked}
          onChange={(e) => setSelected(e.target.checked ? new Set(rows.map((p) => p.id)) : new Set())} />
      </td>
      {sortLink("title", "Title")}
      {!hidden.has("author") && <th scope="col" className="manage-column column-author">Author</th>}
      {!isPage && !hidden.has("categories") && <th scope="col" className="manage-column column-categories">Categories</th>}
      {!isPage && !hidden.has("tags") && <th scope="col" className="manage-column column-tags">Tags</th>}
      {!hidden.has("comments") && sortLink("comments", <span className="vers comment-grey-bubble" title="Comments" aria-label="Comments">💬</span>, "num")}
      {!hidden.has("date") && sortLink("date", "Date")}
    </tr>
  );

  const filtered = Boolean(authorParam && authorParam !== "me") || Boolean(cat) || Boolean(tag) || Boolean(month);
  const structure = site?.permalink_structure ?? "";
  const viewUrl = (p: ListRow) => !settings.siteUrl ? null
    : isPage ? `${settings.siteUrl}/?page_id=${p.id}`
    : `${settings.siteUrl}${permalinkPath(structure, { id: p.id, post_name: p.post_name, post_date: p.post_date })}`;
  const bulkPosts = bulkIds ? rows.filter((p) => bulkIds.includes(p.id)).map((p) => ({ id: p.id, post_title: p.post_title ?? null, category_ids: p.category_ids })) : [];
  const caption = orderby === "tree" ? "Table ordered by Hierarchical Menu Order and Title. Ascending."
    : `Table ordered by ${{ title: "Title", comments: "Comments", date: "Date", modified: "Last Modified" }[orderby]}. ${order === "asc" ? "Ascending" : "Descending"}.`;

  return (
    <div className="wrap">
      <ScreenOptions togglesTitle="Columns" toggles={columns} value={so.value} perPage viewMode={!isPage} error={so.error}
        onToggle={(h) => void so.save({ hidden: h })} onApply={(v) => void so.save({ perPage: v.perPage, ...(isPage ? {} : { mode: v.mode }) })} />
      <h1 className="wp-heading-inline">{words.Plural}</h1>{" "}
      <Link to={`${words.base}/new`} className="page-title-action">{words.add}</Link>
      {s && <span className="subtitle">Search results for: <strong>{s}</strong></span>}
      <hr className="wp-header-end" />

      {notice && (
        <div className={`notice ${notice.error ? "notice-error" : "notice-success"} is-dismissible`} role={notice.error ? "alert" : "status"}>
          <p>
            {notice.text}{" "}
            {notice.undo && (
              <button type="button" className="linkbutton" onClick={() => { const ids = notice.undo!; setNotice(null); void run("undo", ids); }}>Undo</button>
            )}
          </p>
          <button type="button" className="notice-dismiss" aria-label="Dismiss this notice." onClick={() => setNotice(null)}>×</button>
        </div>
      )}

      <ul className="subsubsub">
        {VIEWS.filter((v) => !(isPage && v.posts)).map((v, i) => (
          <ViewLink key={v.key} v={v} me={me} current={filtered ? ("" as View) : view} first={i === 0} postType={postType} />
        ))}
      </ul>

      <form className="search-box" onSubmit={(e: FormEvent) => { e.preventDefault(); update({ s: search.trim() || null }); }}>
        <label className="screen-reader-text" htmlFor="post-search-input">Search {words.Plural}:</label>
        <input type="search" id="post-search-input" value={search} onChange={(e) => setSearch(e.target.value)} />{" "}
        <button type="submit" className="button">Search {words.Plural}</button>
      </form>

      {tablenav("top")}

      <table className={`wp-list-table widefat fixed striped table-view-${extended ? "excerpt" : "list"} posts ${isPage ? "pages" : ""}`}>
        <caption className="screen-reader-text">{caption}</caption>
        <thead>{header}</thead>
        <tbody id="the-list">
          {bulkIds && (
            <BulkEditRow posts={bulkPosts} categories={categories} authors={authors} colSpan={colSpan} page={pageData}
              onRemove={(id) => { const next = bulkIds.filter((x) => x !== id); setBulkIds(next.length ? next : null); }}
              onCancel={() => setBulkIds(null)} onSubmit={bulkSave} />
          )}
          {page.error ? (
            <tr className="no-items"><td className="colspanchange" colSpan={colSpan} role="alert">{page.error}</td></tr>
          ) : !page.settled && rows.length === 0 ? (
            <tr className="no-items"><td className="colspanchange" colSpan={colSpan}>Loading…</td></tr>
          ) : rows.length === 0 ? (
            <tr className="no-items"><td className="colspanchange" colSpan={colSpan}>{view === "trash" ? `No ${words.many} found in Trash.` : `No ${words.many} found.`}</td></tr>
          ) : (
            rows.map((p) => quickId === p.id ? (
              <QuickEditRow key={p.id} post={{ ...p, post_title: p.post_title ?? null, post_name: p.post_name ?? null, post_date: p.post_date ?? null,
                post_author: p.post_author ?? null, post_password: p.post_password ?? null, post_status: p.post_status ?? null,
                comment_status: p.comment_status ?? null, ping_status: p.ping_status ?? null, sticky: p.sticky ?? null }}
                categories={categories} authors={authors} colSpan={colSpan} page={pageData}
                onCancel={() => setQuickId(null)} onSubmit={quickSave} />
            ) : (
              <PostRow key={p.id} p={p} postType={postType} view={view} hidden={hidden} extended={extended} busy={busyIds.has(p.id)}
                checked={selected.has(p.id)} viewUrl={viewUrl(p)} title={titles?.get(p.id)} lockedBy={lockedBy.get(p.id) ?? null}
                onCheck={(on) => {
                  const next = new Set(selected);
                  if (on) next.add(p.id); else next.delete(p.id);
                  setSelected(next);
                }}
                onQuickEdit={() => { setBulkIds(null); setQuickId(p.id); }}
                onAction={(op, ids) => void run(op, ids)} />
            ))
          )}
        </tbody>
        <tfoot>{header}</tfoot>
      </table>

      {tablenav("bottom")}
    </div>
  );
});

/** Parent choices (published pages in tree order) and templates for the page forms. */
export function usePageFormData(enabled: boolean): PageFormData | undefined {
  const db = useDb();
  const parents = useCollection(db.pages.where(enabled ? { post_status: "publish" } : { ID: -1 }).sort("tree_key", "asc")).items;
  const templates = usePageTemplates(enabled);
  if (!enabled) return undefined;
  return { pages: parents as unknown as PageOption[], templates };
}
