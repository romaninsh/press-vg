// The Comments list (edit-comments.php): views with counts, type filter, search, sort, paging,
// row actions per status with the row-level Undo, Reply / Approve and Reply, Quick Edit, bulk
// actions per view, Empty Spam / Empty Trash, "Comments on “X”" with ?p=.
// Specs: agents/chunks/04-comments/notes/comments-list.md, comment-moderation.md,
// comment-reply.md, comment-edit.md.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { observer, useCount, useRecord, useWindow } from "@vantage-ui/client/react";
import { useDb } from "../db";
import type { Me } from "../auth";
import { refresh, runAction, type Db } from "../lib/run";
import { useScreenOptions } from "../hooks/useScreenOptions";
import { Pagination } from "../components/Pagination";
import { ScreenOptions } from "../components/ScreenOptions";
import { CommentQuickEditRow, CommentRow, OP_ACTION, ReplyRow, type CommentItem, type CommentOp, type CommentQuickEditArgs } from "../components/CommentRows";

type Status = "all" | "mine" | "moderated" | "approved" | "spam" | "trash";
type Where = Record<string, unknown>;

const VIEWS: { key: Status; label: string }[] = [
  { key: "all", label: "All" },
  { key: "mine", label: "Mine" },
  { key: "moderated", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "spam", label: "Spam" },
  { key: "trash", label: "Trash" },
];

const COLUMNS = [
  { id: "author", label: "Author" },
  { id: "response", label: "In response to" },
  { id: "date", label: "Submitted on" },
];

const BULK: Record<Status, [string, string][]> = {
  all: [["unapprove", "Unapprove"], ["approve", "Approve"], ["spam", "Mark as spam"], ["trash", "Move to Trash"]],
  moderated: [["approve", "Approve"], ["spam", "Mark as spam"], ["trash", "Move to Trash"]],
  approved: [["unapprove", "Unapprove"], ["spam", "Mark as spam"], ["trash", "Move to Trash"]],
  mine: [["trash", "Move to Trash"]],
  spam: [["unspam", "Not spam"], ["delete", "Delete permanently"]],
  trash: [["spam", "Mark as spam"], ["restore", "Restore"], ["delete", "Delete permanently"]],
};

function statusWhere(st: Status, me: Me): Where {
  switch (st) {
    case "all": return { comment_approved: { in: ["0", "1"] } };
    case "mine": return { comment_approved: { in: ["0", "1"] }, user_id: me.userId };
    case "moderated": return { comment_approved: "0" };
    case "approved": return { comment_approved: "1" };
    default: return { comment_approved: st };
  }
}

/** WordPress's notices after a moderation action. */
function doneText(op: CommentOp, n: number): string | null {
  const c = n === 1 ? "1 comment" : `${n} comments`;
  switch (op) {
    case "approve": return `${c} approved.`;
    case "unapprove": return null;
    case "spam": return `${c} marked as spam.`;
    case "unspam": return `${c} restored from the spam.`;
    case "trash": return `${c} moved to the Trash.`;
    case "restore": return `${c} restored from the Trash.`;
    case "delete": return `${c} permanently deleted.`;
  }
}

export async function moderate(db: Db, op: CommentOp, ids: string[]) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return runAction<{ done: number; ids: number[] }>(db, OP_ACTION[op] as any, { ids: ids.join(",") });
}

/** Run the reply action; "Approve and Reply" when the parent is pending. */
export async function reply(db: Db, c: CommentItem | null, postId: number, content: string): Promise<string | null> {
  const r = await runAction(db, "comment_reply", {
    post_id: postId, parent_id: c ? Number(c.id) : 0, content, approve_parent: c?.comment_approved === "0",
  });
  if (!r.ok) return r.message;
  await refresh(db);
  return null;
}

export async function quickEditComment(db: Db, args: CommentQuickEditArgs): Promise<string | null> {
  const r = await runAction(db, "comment_quick_edit", args);
  if (!r.ok) return r.message;
  await refresh(db);
  return null;
}

const ViewLink = observer(({ v, me, base, current, first, setStatus }: {
  v: (typeof VIEWS)[number]; me: Me; base: Where; current: Status; first: boolean; setStatus: (s: Status) => void;
}) => {
  const db = useDb();
  const { count } = useCount(db.comments.where({ ...base, ...statusWhere(v.key, me) }));
  return (
    <li className={v.key}>
      {!first && " | "}
      <button type="button" className={`linkbutton ${current === v.key ? "current" : ""}`} aria-current={current === v.key ? "page" : undefined}
        onClick={() => setStatus(v.key)}>
        {v.label} <span className="count">(<span className={`${v.key}-count`}>{count ?? "…"}</span>)</span>
      </button>
    </li>
  );
});

const TypeSelect = observer(({ value, onChange }: { value: string; onChange: (v: string) => void }) => {
  const db = useDb();
  const { count: comments } = useCount(db.comments.where({ type_group: "comment" }));
  const { count: pings } = useCount(db.comments.where({ type_group: "pings" }));
  return (
    <select aria-label="Filter by comment type" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">All comment types</option>
      {(comments ?? 0) > 0 && <option value="comment">Comments</option>}
      {(pings ?? 0) > 0 && <option value="pings">Pings</option>}
    </select>
  );
});

const PostHeading = observer(({ postId }: { postId: string }) => {
  const db = useDb();
  const { value } = useRecord(db.post_edit.ref(postId));
  const isPage = value?.post_type === "page";
  return (
    <>
      Comments on “<Link to={`/${isPage ? "pages" : "posts"}/${postId}/edit`}>{value?.post_title || "(no title)"}</Link>”
    </>
  );
});

export const CommentList = observer(({ me }: { me: Me }) => {
  const db = useDb();
  const [params, setParams] = useSearchParams();
  const so = useScreenOptions("edit-comments");
  const perPage = so.value.perPage || 20;
  const hidden = new Set(so.value.hidden);

  const stParam = params.get("comment_status") ?? "all";
  const status: Status = VIEWS.some((v) => v.key === stParam) ? (stParam as Status) : "all";
  const type = params.get("comment_type") ?? "";
  const postId = params.get("p") ?? "";
  const s = params.get("s") ?? "";
  const orderParam = params.get("orderby") ?? "";
  const orderby = ["comment_author", "comment_post_ID"].includes(orderParam) ? orderParam : "comment_date_gmt";
  const order: "asc" | "desc" = params.get("order") === "asc" ? "asc" : params.get("order") === "desc" ? "desc" : orderby === "comment_date_gmt" ? "desc" : "asc";
  const paged = Math.max(1, Number(params.get("paged") ?? "1") || 1);
  // Empty Spam / Trash removes only what was there when the list was loaded.
  const loadedAt = useRef(new Date().toISOString().slice(0, 19).replace("T", " "));

  const update = (changes: Record<string, string | null>, keepPage = false) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v === null || v === "") next.delete(k); else next.set(k, v);
    }
    if (!keepPage) next.delete("paged");
    setParams(next);
  };

  const base: Where = {};
  if (postId) base.comment_post_ID = Number(postId);
  if (type) base.type_group = type;
  const where: Where = { ...base, ...statusWhere(status, me) };
  if (s) where.haystack = { like: s };
  const collection = db.comments.where(where).sort(orderby as "comment_date_gmt", order);
  const page = useWindow(collection, (paged - 1) * perPage, perPage);
  const { count: total } = useCount(collection);

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulk, setBulk] = useState({ top: "-1", bottom: "-1" });
  const [typeDraft, setTypeDraft] = useState(type);
  const [search, setSearch] = useState(s);
  const [notice, setNotice] = useState<{ text: ReactNode; error?: boolean; undo?: { op: CommentOp; ids: string[] } } | null>(null);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [inline, setInline] = useState<{ id: string; kind: "reply" | "edit" } | null>(null);
  const [undoRows, setUndoRows] = useState<Map<string, { text: string; op: CommentOp }>>(new Map());

  useEffect(() => { setTypeDraft(type); setSearch(s); }, [type, s]);
  useEffect(() => { setSelected(new Set()); setInline(null); setUndoRows(new Map()); loadedAt.current = new Date().toISOString().slice(0, 19).replace("T", " "); }, [params]);

  // The browser title reads "Comments (5)" while comments wait.
  const { count: pending } = useCount(db.comments.where({ comment_approved: "0" }));
  useEffect(() => {
    const before = document.title;
    document.title = pending ? `Comments (${pending})` : "Comments";
    return () => { document.title = before; };
  }, [pending]);

  const rows = (page.items as (CommentItem | undefined)[]).filter((c): c is CommentItem => c !== undefined);
  const showResponse = !postId && !hidden.has("response");
  const colSpan = 3 + (showResponse ? 1 : 0) + (hidden.has("date") ? 0 : 1);

  async function act(op: CommentOp, ids: string[], opts: { rowUndo?: CommentItem } = {}) {
    if (ids.length === 0) return;
    setBusy(new Set(ids));
    const r = await moderate(db, op, ids);
    setBusy(new Set());
    if (!r.ok) { setNotice({ text: r.message, error: true }); return; }
    setSelected(new Set());
    if (opts.rowUndo && (op === "spam" || op === "trash")) {
      const who = opts.rowUndo.comment_author || "Anonymous";
      const m = new Map(undoRows);
      m.set(opts.rowUndo.id, { text: op === "spam" ? `Comment by ${who} marked as spam.` : `Comment by ${who} moved to the Trash.`, op });
      setUndoRows(m);
      setNotice(null);
      // No reload: the undo line stays in the row's place until the list refreshes (spec).
      return;
    }
    await refresh(db);
    const text = doneText(op, r.value.done);
    const undoOp: CommentOp | null = op === "spam" ? "unspam" : op === "trash" ? "restore" : null;
    setNotice(text ? { text, undo: undoOp ? { op: undoOp, ids: r.value.ids.map(String) } : undefined } : null);
  }

  async function undoRow(id: string, op: CommentOp) {
    const r = await moderate(db, op === "spam" ? "unspam" : "restore", [id]);
    if (!r.ok) { setNotice({ text: r.message, error: true }); return; }
    const m = new Map(undoRows);
    m.delete(id);
    setUndoRows(m);
    await refresh(db);
  }

  async function empty() {
    const st = status === "spam" ? "spam" : "trash";
    if (!window.confirm(st === "spam" ? "Permanently delete every comment marked as spam?" : "Permanently delete every comment in the Trash?")) return;
    const r = await runAction<{ done: number }>(db, "comment_empty", { status: st, before_gmt: loadedAt.current });
    if (!r.ok) { setNotice({ text: r.message, error: true }); return; }
    await refresh(db);
    setNotice({ text: doneText("delete", r.value.done) });
  }

  function applyBulk(which: "top" | "bottom") {
    const op = bulk[which] as CommentOp | "-1";
    if (op === "-1") return;
    const ids = rows.filter((c) => selected.has(c.id)).map((c) => c.id);
    if (ids.length === 0) { setNotice({ text: "Please select at least one item to perform this action on.", error: true }); return; }
    void act(op, ids);
  }

  const sortLink = (col: string, label: string, cls: string) => {
    const active = orderby === col;
    const nextOrder = active ? (order === "asc" ? "desc" : "asc") : col === "comment_date_gmt" ? "desc" : "asc";
    return (
      <th scope="col" className={`manage-column ${cls} ${active ? `sorted ${order}` : "sortable"}`} aria-sort={active ? (order === "asc" ? "ascending" : "descending") : undefined}>
        <button type="button" className="sort-link" onClick={() => update({ orderby: col === "comment_date_gmt" ? "comment_date" : col, order: nextOrder })}>
          <span>{label}</span>
          <span className="sorting-indicators" aria-hidden>
            <span className={`sorting-indicator asc ${active && order === "asc" ? "on" : ""}`}>▲</span>
            <span className={`sorting-indicator desc ${active && order === "desc" ? "on" : ""}`}>▼</span>
          </span>
        </button>
      </th>
    );
  };

  const emptyButton = (status === "spam" || status === "trash") && (total ?? 0) > 0 && (
    <button type="button" className="button apply" onClick={() => void empty()}>{status === "spam" ? "Empty Spam" : "Empty Trash"}</button>
  );

  const tablenav = (which: "top" | "bottom") => (
    <div className={`tablenav ${which}`}>
      <div className="alignleft actions bulkactions">
        <select aria-label="Select bulk action" value={bulk[which]} onChange={(e) => setBulk({ ...bulk, [which]: e.target.value })}>
          <option value="-1">Bulk actions</option>
          {BULK[status].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>{" "}
        <button type="button" className="button action" onClick={() => applyBulk(which)}>Apply</button>
      </div>
      <div className="alignleft actions">
        {which === "top" && <><TypeSelect value={typeDraft} onChange={setTypeDraft} />{" "}
          <button type="button" className="button" onClick={() => update({ comment_type: typeDraft || null })}>Filter</button>{" "}</>}
        {emptyButton}
      </div>
      <Pagination total={total} perPage={perPage} page={paged} where={which} setPage={(p) => update({ paged: p > 1 ? String(p) : null }, true)} />
      <br className="clear" />
    </div>
  );

  const header = (
    <tr>
      <td className="manage-column column-cb check-column">
        <input type="checkbox" aria-label="Select All" checked={rows.length > 0 && rows.every((c) => selected.has(c.id))}
          onChange={(e) => setSelected(e.target.checked ? new Set(rows.map((c) => c.id)) : new Set())} />
      </td>
      {sortLink("comment_author", "Author", "column-author")}
      <th scope="col" className="manage-column column-comment column-primary">Comment</th>
      {showResponse && sortLink("comment_post_ID", "In response to", "column-response")}
      {!hidden.has("date") && sortLink("comment_date_gmt", "Submitted on", "column-date")}
    </tr>
  );

  const emptyText = status === "moderated" ? "No comments awaiting moderation." : status === "trash" ? "No comments found in Trash." : "No comments found.";

  return (
    <div className="wrap">
      <ScreenOptions togglesTitle="Columns" toggles={COLUMNS} value={so.value} perPage error={so.error}
        onToggle={(h) => void so.save({ hidden: h })} onApply={(v) => void so.save({ perPage: v.perPage })} />
      <h1 className="wp-heading-inline">{postId ? <PostHeading postId={postId} /> : "Comments"}</h1>
      {s && <span className="subtitle">Search results for: <strong>{s}</strong></span>}
      <hr className="wp-header-end" />

      {notice && (
        <div className={`notice ${notice.error ? "notice-error" : "notice-success"} is-dismissible`} role={notice.error ? "alert" : "status"}>
          <p>{notice.text}{" "}
            {notice.undo && <button type="button" className="linkbutton" onClick={() => { const u = notice.undo!; setNotice(null); void act(u.op, u.ids); }}>Undo</button>}
          </p>
          <button type="button" className="notice-dismiss" aria-label="Dismiss this notice." onClick={() => setNotice(null)}>×</button>
        </div>
      )}

      <ul className="subsubsub">
        {VIEWS.map((v, i) => <ViewLink key={v.key} v={v} me={me} base={base} current={status} first={i === 0}
          setStatus={(k) => update({ comment_status: k === "all" ? null : k })} />)}
      </ul>

      <form className="search-box" onSubmit={(e: FormEvent) => { e.preventDefault(); update({ s: search.trim() || null }); }}>
        <label className="screen-reader-text" htmlFor="comment-search-input">Search Comments:</label>
        <input type="search" id="comment-search-input" value={search} onChange={(e) => setSearch(e.target.value)} />{" "}
        <button type="submit" className="button">Search Comments</button>
      </form>

      {tablenav("top")}

      <table className="wp-list-table widefat fixed striped table-view-list comments">
        <caption className="screen-reader-text">{orderby === "comment_date_gmt" ? `Ordered by Comment Date, ${order === "asc" ? "ascending" : "descending"}.` : "Comments"}</caption>
        <thead>{header}</thead>
        <tbody id="the-comment-list">
          {page.error ? (
            <tr className="no-items"><td colSpan={colSpan} role="alert">{page.error}</td></tr>
          ) : !page.settled && rows.length === 0 ? (
            <tr className="no-items"><td colSpan={colSpan}>Loading…</td></tr>
          ) : rows.length === 0 ? (
            <tr className="no-items"><td colSpan={colSpan}>{emptyText}</td></tr>
          ) : rows.flatMap((c) => {
            const out = [];
            const u = undoRows.get(c.id);
            if (inline?.id === c.id && inline.kind === "edit") {
              out.push(<CommentQuickEditRow key={`e${c.id}`} c={c} colSpan={colSpan} onCancel={() => setInline(null)}
                onSubmit={async (a) => { const err = await quickEditComment(db, a); if (!err) setInline(null); return err; }} />);
            } else {
              out.push(<CommentRow key={c.id} c={c} showResponse={showResponse} checked={selected.has(c.id)} busy={busy.has(c.id)} colSpan={colSpan}
                onCheck={(on) => { const n = new Set(selected); if (on) n.add(c.id); else n.delete(c.id); setSelected(n); }}
                onAction={(op) => void act(op, [c.id], { rowUndo: c })}
                onReply={() => setInline({ id: c.id, kind: "reply" })}
                onQuickEdit={() => setInline({ id: c.id, kind: "edit" })}
                onSearchIp={(ip) => update({ s: ip })}
                undo={u ? { text: u.text, onUndo: () => void undoRow(c.id, u.op) } : null} />);
            }
            if (inline?.id === c.id && inline.kind === "reply") {
              out.push(<ReplyRow key={`r${c.id}`} heading="Reply to Comment" button={c.comment_approved === "0" ? "Approve and Reply" : "Reply"}
                colSpan={colSpan} onCancel={() => setInline(null)}
                onSubmit={async (text) => {
                  const err = await reply(db, c, c.comment_post_ID ?? 0, text);
                  if (!err) { setInline(null); setNotice({ text: c.comment_approved === "0" ? "Comment approved. Reply added." : "Reply added." }); }
                  return err;
                }} />);
            }
            return out;
          })}
        </tbody>
        <tfoot>{header}</tfoot>
      </table>

      {tablenav("bottom")}
    </div>
  );
});
