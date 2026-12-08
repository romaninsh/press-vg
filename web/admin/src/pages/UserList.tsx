// The Users list (users.php): role views with counts, search, sort by username / email, paging,
// row actions, bulk Delete and "Change role to…", Screen Options.
// Spec: agents/chunks/05-users/notes/users-list.md, change-role.md.
import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { observer, useCollection, useCount, useWindow } from "@vantage-ui/client/react";
import { useDb } from "../db";
import { can, type Me } from "../auth";
import { refresh, runAction } from "../lib/run";
import { userSearchWhere } from "../lib/users";
import { useScreenOptions } from "../hooks/useScreenOptions";
import { useSettings } from "../lib/settings";
import { Pagination } from "../components/Pagination";
import { ScreenOptions } from "../components/ScreenOptions";
import { Notice, type NoticeData } from "../components/Notice";
import { ChangeRole, RoleViews, UserRow, type RoleOption, type UserItem } from "../components/Users";

const COLUMNS = [
  { id: "name", label: "Name" },
  { id: "email", label: "Email" },
  { id: "role", label: "Role" },
  { id: "posts", label: "Posts" },
];

export const UserList = observer(({ me }: { me: Me }) => {
  const db = useDb();
  const navigate = useNavigate();
  const location = useLocation();
  const { siteUrl } = useSettings();
  const [params, setParams] = useSearchParams();
  const so = useScreenOptions("users");
  const perPage = so.value.perPage || 20;
  const hidden = new Set(so.value.hidden);

  const role = params.get("role") ?? "";
  const s = params.get("s") ?? "";
  const orderby = params.get("orderby") === "email" ? "user_email" : "user_login";
  const order: "asc" | "desc" = params.get("order") === "desc" ? "desc" : "asc";
  const paged = Math.max(1, Number(params.get("paged") ?? "1") || 1);

  const update = (changes: Record<string, string | null>, keepPage = false) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) { if (v === null || v === "") next.delete(k); else next.set(k, v); }
    if (!keepPage) next.delete("paged");
    setParams(next);
  };

  const where: Record<string, unknown> = { ...userSearchWhere(s) };
  if (role === "none") where.role = "";
  else if (role) where.role = role;
  const collection = db.users.where(where).sort(orderby, order);
  const page = useWindow(collection, (paged - 1) * perPage, perPage);
  const { count: total } = useCount(collection);
  const { count: all } = useCount(db.users.where({ caps_meta: { ne: "" } }));
  const counts = useCollection(db.user_role_counts.where({})).items.map((c) => ({ role: c.id, role_name: c.role_name, users: c.users }));
  const roles: RoleOption[] = useCollection(db.roles.where({}).sort("position", "asc")).items.map((r) => ({ id: r.id, name: r.name }));

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulk, setBulk] = useState("-1");
  const [search, setSearch] = useState(s);
  const [notices, setNotices] = useState<NoticeData[]>((location.state as { notices?: NoticeData[] } | null)?.notices ?? []);
  useEffect(() => { setSearch(s); }, [s]);
  useEffect(() => { setSelected(new Set()); }, [params]);

  const rows = (page.items as (UserItem | undefined)[]).filter((u): u is UserItem => u !== undefined);
  const meId = String(me.userId);

  async function changeRole(newRole: string) {
    const ids = [...selected];
    if (ids.length === 0) return;
    const r = await runAction<{ changed: number; own_role_kept: boolean }>(db, "user_set_role", { ids: ids.join(","), role: newRole === "none" ? "" : newRole });
    if (!r.ok) { setNotices([{ kind: "error", text: r.message }]); return; }
    await refresh(db);
    const out: NoticeData[] = [{ kind: "success", text: "Changed roles." }];
    if (r.value.own_role_kept) out.push({ kind: "error", text: "You cannot change your own role to one that does not allow managing other users. Your role was not changed." });
    setNotices(out);
    setSelected(new Set());
  }

  function applyBulk() {
    if (bulk !== "delete") return;
    const ids = [...selected];
    if (ids.length === 0) { setNotices([{ kind: "error", text: "Please select at least one item to perform this action on." }]); return; }
    navigate(`/users/delete?ids=${ids.join(",")}`);
  }

  const sortLink = (col: "user_login" | "user_email", label: string, cls: string) => {
    const active = orderby === col;
    const nextOrder = active && order === "asc" ? "desc" : "asc";
    return (
      <th scope="col" className={`manage-column ${cls} ${active ? `sorted ${order}` : "sortable"}`} aria-sort={active ? (order === "asc" ? "ascending" : "descending") : undefined}>
        <button type="button" className="sort-link" onClick={() => update({ orderby: col === "user_email" ? "email" : "login", order: nextOrder })}>
          <span>{label}</span>
          <span className="sorting-indicators" aria-hidden>
            <span className={`sorting-indicator asc ${active && order === "asc" ? "on" : ""}`}>▲</span>
            <span className={`sorting-indicator desc ${active && order === "desc" ? "on" : ""}`}>▼</span>
          </span>
        </button>
      </th>
    );
  };

  const colSpan = 2 + COLUMNS.filter((c) => !hidden.has(c.id)).length;
  const header = (
    <tr>
      <td className="manage-column column-cb check-column">
        <input type="checkbox" aria-label="Select All" checked={rows.some((u) => u.id !== meId) && rows.filter((u) => u.id !== meId).every((u) => selected.has(u.id))}
          onChange={(e) => setSelected(e.target.checked ? new Set(rows.filter((u) => u.id !== meId).map((u) => u.id)) : new Set())} />
      </td>
      {sortLink("user_login", "Username", "column-username column-primary")}
      {!hidden.has("name") && <th scope="col" className="manage-column column-name">Name</th>}
      {!hidden.has("email") && sortLink("user_email", "Email", "column-email")}
      {!hidden.has("role") && <th scope="col" className="manage-column column-role">Role</th>}
      {!hidden.has("posts") && <th scope="col" className="manage-column column-posts num">Posts</th>}
    </tr>
  );

  const tablenav = (which: "top" | "bottom") => (
    <div className={`tablenav ${which}`}>
      <div className="alignleft actions bulkactions">
        <select aria-label="Select bulk action" value={bulk} onChange={(e) => setBulk(e.target.value)}>
          <option value="-1">Bulk actions</option>
          {can(me, "delete_users") && <option value="delete">Delete</option>}
        </select>{" "}
        <button type="button" className="button action" onClick={applyBulk}>Apply</button>
      </div>
      {can(me, "promote_users") && <ChangeRole id={`new_role_${which}`} roles={roles} onChange={(r) => void changeRole(r)} />}
      <Pagination total={total} perPage={perPage} page={paged} where={which} setPage={(p) => update({ paged: p > 1 ? String(p) : null }, true)} />
      <br className="clear" />
    </div>
  );

  return (
    <div className="wrap">
      <ScreenOptions togglesTitle="Columns" toggles={COLUMNS} value={so.value} perPage error={so.error}
        onToggle={(h) => void so.save({ hidden: h })} onApply={(v) => void so.save({ perPage: v.perPage })} />
      <h1 className="wp-heading-inline">Users</h1>
      {can(me, "create_users") && <> <Link to="/users/new" className="page-title-action">Add User</Link></>}
      {s && <span className="subtitle">Search results for: <strong>{s}</strong></span>}
      <hr className="wp-header-end" />

      {notices.map((n, i) => <Notice key={i} kind={n.kind} onDismiss={() => setNotices(notices.filter((_, j) => j !== i))}>{n.text}</Notice>)}

      <RoleViews counts={[...counts].sort((a, b) => roles.findIndex((r) => r.id === a.role) - roles.findIndex((r) => r.id === b.role))} all={all} current={role} onPick={(k) => update({ role: k || null })} />

      <form className="search-box" onSubmit={(e: FormEvent) => { e.preventDefault(); update({ s: search.trim() || null }); }}>
        <label className="screen-reader-text" htmlFor="user-search-input">Search Users:</label>
        <input type="search" id="user-search-input" value={search} onChange={(e) => setSearch(e.target.value)} />{" "}
        <button type="submit" className="button">Search Users</button>
      </form>

      {tablenav("top")}
      <table className="wp-list-table widefat fixed striped table-view-list users">
        <caption className="screen-reader-text">Table ordered by {orderby === "user_email" ? "Email" : "Username"}. {order === "asc" ? "Ascending" : "Descending"}.</caption>
        <thead>{header}</thead>
        <tbody id="the-list">
          {page.error ? <tr className="no-items"><td colSpan={colSpan} role="alert">{page.error}</td></tr>
            : !page.settled && rows.length === 0 ? <tr className="no-items"><td colSpan={colSpan}>Loading…</td></tr>
            : rows.length === 0 ? <tr className="no-items"><td colSpan={colSpan}>No users found.</td></tr>
            : rows.map((u) => (
              <UserRow key={u.id} u={u} isSelf={u.id === meId} checked={selected.has(u.id)} hidden={hidden} siteUrl={siteUrl}
                onCheck={(on) => { const n = new Set(selected); if (on) n.add(u.id); else n.delete(u.id); setSelected(n); }}
                onDelete={() => navigate(`/users/delete?ids=${u.id}`)} />
            ))}
        </tbody>
        <tfoot>{header}</tfoot>
      </table>
      {tablenav("bottom")}
    </div>
  );
});
