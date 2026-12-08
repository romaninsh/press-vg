// Add User (/users/new), Edit User (/users/:id) and Profile (/profile) on one form component.
// Specs: agents/chunks/05-users/notes/add-user.md, edit-user-and-profile.md, sessions.md.
import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router";
import { observer, useCollection, useRecord } from "@vantage-ui/client/react";
import { useDb } from "../db";
import { can, saveMe, type Me } from "../auth";
import { refresh, runAction } from "../lib/run";
import { Notice, type NoticeData } from "../components/Notice";
import { EMPTY_USER, SessionsRow, UserFormView, type RoleOption, type UserFormValue } from "../components/Users";
import { CannotAccess } from "./CannotAccess";

const useRoles = (): RoleOption[] => {
  const db = useDb();
  return useCollection(db.roles.where({}).sort("position", "asc")).items.map((r) => ({ id: r.id, name: r.name }));
};

export const UserNew = observer(({ me }: { me: Me }) => {
  const db = useDb();
  const navigate = useNavigate();
  const roles = useRoles();
  const settings = useCollection(db.settings.where({})).items[0];
  const [v, setV] = useState<UserFormValue>({ ...EMPTY_USER, role: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!v.role && (settings?.default_role || roles.length)) setV((x) => ({ ...x, role: settings?.default_role || "subscriber" })); }, [settings, roles.length, v.role]);
  if (!can(me, "create_users")) return <CannotAccess />;

  async function submit() {
    setBusy(true);
    setError(null);
    const r = await runAction<{ id: number }>(db, "user_create", {
      user_login: v.user_login, email: v.email, first_name: v.first_name, last_name: v.last_name, url: v.url,
      role: can(me, "promote_users") ? v.role : "",
    });
    setBusy(false);
    if (!r.ok) { setError(r.message); return; }
    await refresh(db);
    navigate("/users", { state: { notices: [{ kind: "success", text: <>New user created. <Link to={`/users/${r.value.id}`}>Edit user</Link></> }] } });
  }

  return (
    <div className="wrap">
      <h1 id="add-new-user">Add User</h1>
      {error && <Notice kind="error"><strong>Error:</strong> {error.replace(/^Error:\s*/, "")}</Notice>}
      <p>Create a brand new user and add them to this site.</p>
      <UserFormView mode="new" value={v} onChange={setV} roles={roles} canPromote={can(me, "promote_users")} onSubmit={() => void submit()} busy={busy} />
    </div>
  );
});

interface UserRecord {
  user_login: string | null; user_email: string | null; user_url: string | null; display_name: string | null;
  first_name: string | null; last_name: string | null; nickname: string | null; description: string | null;
  role: string | null; show_admin_bar_front: string | null;
}

const toForm = (u: UserRecord): UserFormValue => ({
  user_login: u.user_login ?? "", email: u.user_email ?? "", first_name: u.first_name ?? "", last_name: u.last_name ?? "",
  nickname: u.nickname ?? "", display_name: u.display_name ?? "", url: u.user_url ?? "", description: u.description ?? "",
  show_admin_bar_front: (u.show_admin_bar_front ?? "true") !== "false", role: u.role ?? "",
});

/** Edit User (someone else) or Profile (self). */
export const UserEdit = observer(({ me, self }: { me: Me; self?: boolean }) => {
  const db = useDb();
  const navigate = useNavigate();
  const params = useParams();
  const [search] = useSearchParams();
  const id = self ? String(me.userId) : params.id ?? "";
  const roles = useRoles();
  const { value, status, error: loadError } = useRecord(db.users.ref(id));
  const [v, setV] = useState<UserFormValue | null>(null);
  const [notices, setNotices] = useState<NoticeData[]>([]);
  const [busy, setBusy] = useState(false);
  const fromList = search.get("wp_http_referer") === "users";

  useEffect(() => { if (value && !v) setV(toForm(value as unknown as UserRecord)); }, [value, v]);
  useEffect(() => { setV(null); setNotices([]); }, [id]);

  // WordPress links your own row to Profile.
  if (!self && id === String(me.userId)) return <Navigate to="/profile" replace />;
  if (!self && !can(me, "edit_users")) return <CannotAccess />;
  if (status === "missing") return <div className="wrap"><Notice kind="error">Invalid user ID.</Notice></div>;
  if (loadError) return <div className="wrap"><Notice kind="error">{String(loadError)}</Notice></div>;
  if (!v) return <div className="wrap"><p>Loading…</p></div>;
  const form = v;
  const original = value as unknown as UserRecord;

  async function submit() {
    setBusy(true);
    const args: Record<string, unknown> = {
      id: Number(id), first_name: form.first_name, last_name: form.last_name, nickname: form.nickname,
      display_name: form.display_name, email: form.email, url: form.url, description: form.description,
      show_admin_bar_front: form.show_admin_bar_front,
    };
    if (!self && can(me, "promote_users") && form.role !== (original.role ?? "")) args.role = form.role;
    const r = await runAction<{ role_changed: boolean }>(db, "user_update", args);
    setBusy(false);
    if (!r.ok) { setNotices([{ kind: "error", text: <><strong>Error:</strong> {r.message.replace(/^Error:\s*/, "")}</> }]); return; }
    await refresh(db);
    setV(null);
    if (self) {
      setNotices([{ kind: "success", text: "Profile updated." }]);
      saveMe({ ...me, displayName: form.display_name || form.user_login });
    } else {
      setNotices([{ kind: "success", text: <>User updated. {fromList && <Link to="/users">← Go to Users</Link>}</> }]);
    }
  }

  async function logOut() {
    setBusy(true);
    const r = await runAction<{ token: string; message: string }>(db, "user_sessions_end", { id: Number(id) });
    setBusy(false);
    if (!r.ok) { setNotices([{ kind: "error", text: "Could not log out user sessions. Please try again." }]); return; }
    if (self && r.value.token) {
      // our session was ended with the others; keep working with the new one
      saveMe({ ...me, token: r.value.token });
      await refresh(db);
    }
    setNotices([{ kind: "success", text: r.value.message }]);
  }

  return (
    <div className="wrap" id="profile-page">
      <h1 className="wp-heading-inline">{self ? "Profile" : `Edit User ${form.user_login}`}</h1>
      {!self && can(me, "create_users") && <> <Link to="/users/new" className="page-title-action">Add User</Link></>}
      <hr className="wp-header-end" />
      {notices.map((n, i) => <Notice key={i} kind={n.kind} onDismiss={() => setNotices(notices.filter((_, j) => j !== i))}>{n.text}</Notice>)}
      <UserFormView mode={self ? "profile" : "edit"} value={form} onChange={setV} roles={roles} canPromote={can(me, "promote_users")}
        onSubmit={() => void submit()} busy={busy}
        extra={<SessionsRow self={!!self} name={original.display_name ?? ""} onLogOut={() => void logOut()} busy={busy} />} />
      {!self && <p><button type="button" className="linkbutton" onClick={() => navigate("/users")}>← Back to Users</button></p>}
    </div>
  );
});
