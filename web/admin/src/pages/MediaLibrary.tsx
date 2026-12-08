// Media Library (upload.php): grid and list modes over one entity (`media`, admin_media), the
// type and month filters, search, the grid's Bulk select / Delete permanently and Load more,
// the list's columns, sorting, paging, row actions, Attach / Detach, Screen Options, and the
// details modal (?item=40). The mode is remembered per person (wp_media_library_mode).
// Chunk 03 notes/library.md, details-edit.md, delete.md.
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { observer, useCollection, useCount, useWindow } from "@vantage-ui/client/react";
import { useDb } from "../db";
import type { Me } from "../auth";
import { refresh, runAction, type Db } from "../lib/run";
import { listDate, phpDate } from "../lib/wp";
import { fileName, TYPE_FILTERS, uploadUrl, ICONS, type MediaItem } from "../lib/media";
import { MediaGrid } from "../components/MediaGrid";
import { MediaUploader } from "../components/MediaUploader";
import { AttachmentDetailsModal, CONFIRM_MANY, CONFIRM_ONE } from "../components/AttachmentDetails";
import { AttachDialog } from "../components/AttachDialog";
import { Pagination } from "../components/Pagination";
import { ScreenOptions } from "../components/ScreenOptions";
import { CommentBubble } from "../components/CommentBubble";
import { useScreenOptions } from "../hooks/useScreenOptions";

const GRID_PAGE = 40;
const COLUMNS = [
  { id: "author", label: "Author" },
  { id: "parent", label: "Uploaded to" },
  { id: "comments", label: "Comments" },
  { id: "date", label: "Date" },
];

type Where = Record<string, unknown>;

export function mediaWhere(filter: string, month: string, s: string, me: Me): Where {
  const w: Where = {};
  if (filter === "detached") w.post_parent = 0;
  else if (filter === "mine") w.post_author = me.userId;
  else if (filter) w.mime_group = filter;
  if (month) w.month = month;
  if (s) w.haystack = { like: s };
  return w;
}

/** "25 seconds ago" within a day, then Y/m/d (the list's Date column). */
export function mediaDate(d: string | null | undefined, now = new Date()): string {
  if (!d) return "";
  const t = new Date(d.replace(" ", "T"));
  const secs = Math.max(0, Math.round((now.getTime() - t.getTime()) / 1000));
  if (Number.isNaN(secs) || secs >= 86400) return phpDate("Y/m/d", d);
  const unit = secs < 60 ? ["second", secs] : secs < 3600 ? ["min", Math.max(1, Math.round(secs / 60))] : ["hour", Math.max(1, Math.round(secs / 3600))];
  const n = unit[1] as number;
  const word = unit[0] === "min" ? (n === 1 ? "min" : "mins") : `${unit[0]}${n === 1 ? "" : "s"}`;
  return `${n} ${word} ago`;
}

export const MonthFilter = observer(({ value, onChange }: { value: string; onChange: (v: string) => void }) => {
  const db = useDb();
  const { items } = useCollection(db.media_months.sort("month", "desc"));
  return (
    <select id="media-attachment-date-filters" aria-label="Filter by date" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">All dates</option>
      {items.map((m) => <option key={m.id} value={m.month ?? ""}>{m.label}</option>)}
    </select>
  );
});

export function TypeFilter({ value, onChange, extra }: { value: string; onChange: (v: string) => void; extra?: { value: string; label: string }[] }) {
  return (
    <select id="media-attachment-filters" aria-label="Filter by type" value={value} onChange={(e) => onChange(e.target.value)}>
      {[...TYPE_FILTERS.slice(0, 7), ...(extra ?? []), ...TYPE_FILTERS.slice(7)].map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
    </select>
  );
}

async function deleteMedia(db: Db, ids: string[]): Promise<{ ok: boolean; text: string }> {
  const r = await runAction<{ deleted: number; files_left: number }>(db, "media_delete", { ids: ids.join(",") });
  if (!r.ok) return { ok: false, text: r.message };
  await refresh(db);
  const n = r.value.deleted;
  return { ok: true, text: n === 1 ? "Media file permanently deleted." : `${n} media files permanently deleted.` };
}

export const MediaLibrary = observer(({ me }: { me: Me }) => {
  const db = useDb();
  const [params, setParams] = useSearchParams();
  const so = useScreenOptions("upload");
  const modeParam = params.get("mode");
  const mode = modeParam === "list" || modeParam === "grid" ? modeParam : so.value.mode === "list" ? "list" : "grid";
  const filter = params.get("attachment-filter") ?? "";
  const month = params.get("m") ?? "";
  const s = params.get("s") ?? "";
  const item = params.get("item");
  const [notice, setNotice] = useState<{ text: ReactNode; error?: boolean } | null>(null);
  const [showUploader, setShowUploader] = useState(false);

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) { if (v === null || v === "") next.delete(k); else next.set(k, v); }
    if (!("paged" in changes)) next.delete("paged");
    setParams(next);
  };
  const setMode = (m: "grid" | "list") => { void so.save({ mode: m }); update({ mode: m, item: null }); };

  return (
    <div className={`wrap ${mode === "grid" ? "upload-php-grid" : ""}`}>
      {mode === "list" && (
        <ScreenOptions togglesTitle="Columns" toggles={COLUMNS} value={so.value} perPage error={so.error}
          onToggle={(h) => void so.save({ hidden: h })} onApply={(v) => void so.save({ perPage: v.perPage })} />
      )}
      <h1 className="wp-heading-inline">Media Library</h1>{" "}
      {mode === "grid"
        ? <button type="button" className="page-title-action" aria-expanded={showUploader} onClick={() => setShowUploader(!showUploader)}>Add Media File</button>
        : <Link to="/media/new" className="page-title-action">Add Media File</Link>}
      {mode === "list" && s && <span className="subtitle">Search results for: <strong>{s}</strong></span>}
      <hr className="wp-header-end" />
      {notice && (
        <div className={`notice ${notice.error ? "notice-error" : "notice-success"} is-dismissible`} role={notice.error ? "alert" : "status"}>
          <p>{notice.text}</p>
          <button type="button" className="notice-dismiss" aria-label="Dismiss this notice." onClick={() => setNotice(null)}>×</button>
        </div>
      )}
      {mode === "grid" && showUploader && (
        <div className="uploader-inline">
          <button type="button" className="close" aria-label="Close uploader" onClick={() => setShowUploader(false)}>×</button>
          <MediaUploader />
        </div>
      )}
      {mode === "grid"
        ? <GridMode me={me} filter={filter} month={month} s={s} item={item} update={update} setMode={setMode} setNotice={setNotice} />
        : <ListMode me={me} filter={filter} month={month} s={s} params={params} update={update} setMode={setMode} setNotice={setNotice} hidden={new Set(so.value.hidden)} perPage={so.value.perPage || 20} />}
    </div>
  );
});

function ModeSwitch({ mode, setMode }: { mode: "grid" | "list"; setMode: (m: "grid" | "list") => void }) {
  return (
    <div className="view-switch">
      <button type="button" className={`view-list ${mode === "list" ? "current" : ""}`} aria-current={mode === "list" ? "page" : undefined} onClick={() => setMode("list")}>
        <span className="screen-reader-text">List view</span><span aria-hidden>☰</span>
      </button>
      <button type="button" className={`view-grid ${mode === "grid" ? "current" : ""}`} aria-current={mode === "grid" ? "page" : undefined} onClick={() => setMode("grid")}>
        <span className="screen-reader-text">Grid view</span><span aria-hidden>▦</span>
      </button>
    </div>
  );
}

// --- grid -----------------------------------------------------------------------------------

interface ModeProps {
  me: Me; filter: string; month: string; s: string;
  update: (c: Record<string, string | null>) => void; setMode: (m: "grid" | "list") => void;
  setNotice: (n: { text: ReactNode; error?: boolean } | null) => void;
}

const GridMode = observer(({ me, filter, month, s, item, update, setMode, setNotice }: ModeProps & { item: string | null }) => {
  const db = useDb();
  const [loaded, setLoaded] = useState(GRID_PAGE);
  const [bulk, setBulk] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [search, setSearch] = useState(s);
  const site = useCollection(db.site.where({})).items[0];
  useEffect(() => { setLoaded(GRID_PAGE); setSelected([]); }, [filter, month, s]);
  useEffect(() => { setSearch(s); }, [s]);
  const coll = db.media.where(mediaWhere(filter, month, s, me)).sort("post_date", "desc");
  const win = useWindow(coll, 0, loaded);
  const { count: total } = useCount(coll);
  const items = (win.items as (MediaItem | undefined)[]).filter((a): a is MediaItem => Boolean(a));
  const idx = item ? items.findIndex((a) => a.id === item) : -1;
  // An item opened by URL that isn't in the loaded window: read it on its own.
  const single = useWindow(db.media.where({ ID: item && idx < 0 ? Number(item) : -1 }), 0, 1);
  const open = idx >= 0 ? items[idx] : (single.items[0] as MediaItem | undefined);

  async function remove(ids: string[]) {
    const r = await deleteMedia(db, ids);
    setNotice({ text: r.text, error: !r.ok });
    if (r.ok) { setSelected([]); setBulk(false); update({ item: null }); }
  }

  return (
    <div className="media-frame mode-grid">
      <div className="media-toolbar wp-filter">
        <div className="media-toolbar-secondary">
          <ModeSwitch mode="grid" setMode={setMode} />
          {!bulk && (
            <>
              <label htmlFor="media-attachment-filters" className="screen-reader-text">Filter by type</label>
              <TypeFilter value={filter} onChange={(v) => update({ "attachment-filter": v || null })} />{" "}
              <label htmlFor="media-attachment-date-filters" className="screen-reader-text">Filter by date</label>
              <MonthFilter value={month} onChange={(v) => update({ m: v || null })} />{" "}
            </>
          )}
          {bulk ? (
            <>
              <button type="button" className="button media-button select-mode-toggle-button" onClick={() => { setBulk(false); setSelected([]); }}>Cancel</button>{" "}
              <button type="button" className="button media-button button-primary delete-selected-button" disabled={selected.length === 0}
                onClick={() => { if (window.confirm(selected.length === 1 ? CONFIRM_ONE : CONFIRM_MANY)) void remove(selected); }}>Delete permanently</button>
            </>
          ) : (
            <button type="button" className="button media-button select-mode-toggle-button" onClick={() => setBulk(true)}>Bulk select</button>
          )}
        </div>
        <div className="media-toolbar-primary search-form">
          <form onSubmit={(e: FormEvent) => { e.preventDefault(); update({ s: search.trim() || null }); }}>
            <label htmlFor="media-search-input" className="media-search-input-label">Search media</label>
            <input type="search" id="media-search-input" className="search" value={search} onChange={(e) => setSearch(e.target.value)}
              onBlur={() => { if (search.trim() !== s) update({ s: search.trim() || null }); }} />
          </form>
        </div>
      </div>
      {win.error ? <p className="error" role="alert">{win.error}</p> : (
        <MediaGrid items={items} selected={bulk ? selected : []} loading={!win.settled}
          onClick={(a) => {
            if (bulk) setSelected(selected.includes(a.id) ? selected.filter((x) => x !== a.id) : [...selected, a.id]);
            else update({ item: a.id });
          }} />
      )}
      <div className="load-more-wrapper">
        {total != null && total > 0 && <p className="load-more-count">Showing {Math.min(items.length, total)} of {total} media items</p>}
        {total != null && items.length < total && (
          <button type="button" className="button load-more button-primary" onClick={() => setLoaded(loaded + GRID_PAGE)}>Load more</button>
        )}
      </div>
      {open && !bulk && (
        <AttachmentDetailsModal a={open} dateFormat={site?.date_format ?? "F j, Y"}
          onClose={() => update({ item: null })}
          onPrev={idx > 0 ? () => update({ item: items[idx - 1]!.id }) : undefined}
          onNext={idx >= 0 && idx < items.length - 1 ? () => update({ item: items[idx + 1]!.id }) : undefined}
          onDelete={() => void remove([open.id])} />
      )}
    </div>
  );
});

// --- list -----------------------------------------------------------------------------------

type OrderBy = "title" | "author" | "parent" | "date";
const SORT_COL: Record<OrderBy, string> = { title: "post_title", author: "author_name", parent: "parent_title", date: "post_date" };

const ListMode = observer(({ me, filter, month, s, params, update, setMode, setNotice, hidden, perPage }: ModeProps & {
  params: URLSearchParams; hidden: Set<string>; perPage: number;
}) => {
  const db = useDb();
  const ob = params.get("orderby") as OrderBy | null;
  const orderby: OrderBy = ob && ob in SORT_COL ? ob : "date";
  const order: "asc" | "desc" = params.get("order") === "asc" ? "asc" : params.get("order") === "desc" ? "desc" : orderby === "date" ? "desc" : "asc";
  const paged = Math.max(1, Number(params.get("paged") ?? "1") || 1);
  const coll = db.media.where(mediaWhere(filter, month, s, me)).sort(SORT_COL[orderby], order);
  const page = useWindow(coll, (paged - 1) * perPage, perPage);
  const { count: total } = useCount(coll);
  const rows = (page.items as (MediaItem | undefined)[]).filter((a): a is MediaItem => Boolean(a));
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulk, setBulk] = useState({ top: "-1", bottom: "-1" });
  const [filterDraft, setFilterDraft] = useState({ t: filter, m: month });
  const [search, setSearch] = useState(s);
  const [attachFor, setAttachFor] = useState<string[] | null>(null);
  const [attachErr, setAttachErr] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  useEffect(() => { setSelected(new Set()); setFilterDraft({ t: filter, m: month }); setSearch(s); }, [filter, month, s, paged]);

  async function act(name: "media_detach" | "media_delete", ids: string[]) {
    if (name === "media_delete") {
      const r = await deleteMedia(db, ids);
      setNotice({ text: r.text, error: !r.ok });
      return;
    }
    const r = await runAction<{ detached: number }>(db, "media_detach", { ids: ids.join(",") });
    if (!r.ok) { setNotice({ text: r.message, error: true }); return; }
    await refresh(db);
    setNotice({ text: r.value.detached === 1 ? "Media file detached." : `${r.value.detached} media files detached.` });
  }

  async function attach(postId: number) {
    if (!attachFor) return;
    const r = await runAction<{ attached: number }>(db, "media_attach", { ids: attachFor.join(","), post_id: postId });
    if (!r.ok) { setAttachErr(r.message); return; }
    await refresh(db);
    setAttachFor(null);
    setAttachErr(null);
    setNotice({ text: r.value.attached === 1 ? "Media file attached." : `${r.value.attached} media files attached.` });
  }

  function applyBulk(which: "top" | "bottom") {
    const ids = rows.filter((a) => selected.has(a.id)).map((a) => a.id);
    const action = bulk[which];
    if (action === "-1") return;
    if (ids.length === 0) { setNotice({ text: "Please select at least one item to perform this action on.", error: true }); return; }
    if (action === "delete" && window.confirm(ids.length === 1 ? CONFIRM_ONE : CONFIRM_MANY)) void act("media_delete", ids);
    if (action === "attach") setAttachFor(ids);
  }

  const sortTh = (col: OrderBy, label: string, cls: string) => {
    const active = orderby === col;
    const next = active ? (order === "asc" ? "desc" : "asc") : col === "date" ? "desc" : "asc";
    return (
      <th scope="col" className={`manage-column column-${cls} ${col === "title" ? "column-primary" : ""} ${active ? `sorted ${order}` : "sortable"}`}
        aria-sort={active ? (order === "asc" ? "ascending" : "descending") : undefined}>
        <button type="button" className="sort-link" onClick={() => update({ orderby: col, order: next })}>
          <span>{label}</span>
          <span className="sorting-indicators" aria-hidden>
            <span className={`sorting-indicator asc ${active && order === "asc" ? "on" : ""}`}>▲</span>
            <span className={`sorting-indicator desc ${active && order === "desc" ? "on" : ""}`}>▼</span>
          </span>
        </button>
      </th>
    );
  };
  const allChecked = rows.length > 0 && rows.every((a) => selected.has(a.id));
  const header = (
    <tr>
      <td className="manage-column column-cb check-column">
        <input type="checkbox" aria-label="Select All" checked={allChecked} onChange={(e) => setSelected(e.target.checked ? new Set(rows.map((a) => a.id)) : new Set())} />
      </td>
      {sortTh("title", "File", "title")}
      {!hidden.has("author") && sortTh("author", "Author", "author")}
      {!hidden.has("parent") && sortTh("parent", "Uploaded to", "parent")}
      {!hidden.has("comments") && <th scope="col" className="manage-column column-comments num"><span className="vers comment-grey-bubble" title="Comments" aria-label="Comments">💬</span></th>}
      {!hidden.has("date") && sortTh("date", "Date", "date")}
    </tr>
  );
  const colSpan = 2 + COLUMNS.filter((c) => !hidden.has(c.id)).length;

  const tablenav = (which: "top" | "bottom") => (
    <div className={`tablenav ${which}`}>
      <div className="alignleft actions bulkactions">
        <select aria-label="Select bulk action" value={bulk[which]} onChange={(e) => setBulk({ ...bulk, [which]: e.target.value })}>
          <option value="-1">Bulk actions</option>
          {filter === "detached" && <option value="attach">Attach</option>}
          <option value="delete">Delete permanently</option>
        </select>{" "}
        <button type="button" className="button action" onClick={() => applyBulk(which)}>Apply</button>
      </div>
      <Pagination total={total} perPage={perPage} page={paged} where={which} setPage={(p) => update({ paged: p > 1 ? String(p) : null })} />
      <br className="clear" />
    </div>
  );

  return (
    <>
      <div className="wp-filter">
        <div className="filter-items">
          <ModeSwitch mode="list" setMode={setMode} />
          <TypeFilter value={filterDraft.t} onChange={(t) => setFilterDraft({ ...filterDraft, t })} />{" "}
          <MonthFilter value={filterDraft.m} onChange={(m) => setFilterDraft({ ...filterDraft, m })} />{" "}
          <button type="button" className="button" id="post-query-submit"
            onClick={() => update({ "attachment-filter": filterDraft.t || null, m: filterDraft.m || null })}>Filter</button>
        </div>
        <form className="search-form" onSubmit={(e: FormEvent) => { e.preventDefault(); update({ s: search.trim() || null }); }}>
          <label htmlFor="media-search-input" className="media-search-input-label">Search</label>
          <input type="search" id="media-search-input" className="search" value={search} onChange={(e) => setSearch(e.target.value)} />
        </form>
      </div>
      {tablenav("top")}
      <table className="wp-list-table widefat fixed striped table-view-list media">
        <caption className="screen-reader-text">Table ordered by {{ title: "File", author: "Author", parent: "Uploaded to", date: "Date" }[orderby]}. {order === "asc" ? "Ascending" : "Descending"}.</caption>
        <thead>{header}</thead>
        <tbody id="the-list">
          {page.error ? <tr className="no-items"><td colSpan={colSpan} role="alert">{page.error}</td></tr>
            : !page.settled && rows.length === 0 ? <tr className="no-items"><td colSpan={colSpan}>Loading…</td></tr>
            : rows.length === 0 ? <tr className="no-items"><td colSpan={colSpan}>No media files found.</td></tr>
            : rows.map((a) => (
              <tr key={a.id} id={`post-${a.id}`} className="author-self status-inherit">
                <th scope="row" className="check-column">
                  <input type="checkbox" aria-label={`Select ${a.post_title}`} checked={selected.has(a.id)}
                    onChange={(e) => { const n = new Set(selected); if (e.target.checked) n.add(a.id); else n.delete(a.id); setSelected(n); }} />
                </th>
                <td className="title column-title has-row-actions column-primary">
                  <strong className="has-media-icon">
                    <Link to={`/media/${a.id}/edit`} aria-label={`“${a.post_title}” (Edit)`}>
                      <span className="media-icon image-icon">
                        {a.mime_group === "image" ? <img width={60} height={60} src={uploadUrl(a.thumb_file ?? a.file)} alt="" loading="lazy" />
                          : <span className="icon" aria-hidden>{ICONS[a.mime_group ?? "other"]}</span>}
                      </span>
                      {a.post_title || "(no title)"}
                    </Link>
                  </strong>
                  <p className="filename"><span className="screen-reader-text">File name: </span>{fileName(a.file)}</p>
                  <div className="row-actions">
                    <span className="edit"><Link to={`/media/${a.id}/edit`}>Edit</Link> | </span>
                    <span className="delete"><button type="button" className="submitdelete linkbutton" onClick={() => { if (window.confirm(CONFIRM_ONE)) void act("media_delete", [a.id]); }}>Delete Permanently</button> | </span>
                    <span className="view"><a href={uploadUrl(a.file)} target="_blank" rel="noreferrer">View</a> | </span>
                    <span className="copy">
                      <button type="button" className="linkbutton" onClick={() => { void navigator.clipboard?.writeText(a.guid ?? ""); setCopied(a.id); setTimeout(() => setCopied(null), 2000); }}>Copy URL</button>
                      {copied === a.id && <span className="success" role="status"> Copied!</span>} | </span>
                    <span className="download"><a href={uploadUrl(a.file)} download={fileName(a.file)}>Download file</a></span>
                  </div>
                </td>
                {!hidden.has("author") && <td className="author column-author">{a.author_name}</td>}
                {!hidden.has("parent") && (
                  <td className="parent column-parent">
                    {a.post_parent ? (
                      <>
                        <strong><Link to={`/${a.parent_type === "page" ? "pages" : "posts"}/${a.post_parent}/edit`}>{a.parent_title || "(no title)"}</Link></strong><br />
                        <button type="button" className="hide-if-no-js detach-from-parent linkbutton" aria-label={`Detach from “${a.parent_title}”`}
                          onClick={() => void act("media_detach", [a.id])}>Detach</button>
                      </>
                    ) : (
                      <>
                        (Unattached)<br />
                        <button type="button" className="hide-if-no-js linkbutton" aria-label={`Attach “${a.post_title}” to existing content`}
                          onClick={() => setAttachFor([a.id])}>Attach</button>
                      </>
                    )}
                  </td>
                )}
                {!hidden.has("comments") && <td className="comments column-comments">{a.comment_count ? <CommentBubble approved={a.comment_count} pending={0} postId={Number(a.id)} /> : null}</td>}
                {!hidden.has("date") && <td className="date column-date" title={listDate(a.post_date)}>{mediaDate(a.post_date)}</td>}
              </tr>
            ))}
        </tbody>
        <tfoot>{header}</tfoot>
      </table>
      {tablenav("bottom")}
      {attachFor && <AttachDialog onClose={() => { setAttachFor(null); setAttachErr(null); }} onSelect={(id) => void attach(id)} error={attachErr} />}
    </>
  );
});
