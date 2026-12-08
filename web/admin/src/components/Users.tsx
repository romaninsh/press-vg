// Users components (chunk 05): avatar, list row, role views, "Change role to…", the user form
// (Add User / Edit User / Profile) and the Delete Users list. Presentational: the pages
// (pages/User*.tsx) read the API and run the actions. Specs: agents/chunks/05-users/notes/*.md.
import { useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router";
import { decodeEntities, displayChoices, initials } from "../lib/users";

export interface UserItem {
  id: string;
  user_login: string | null;
  user_email: string | null;
  user_url?: string | null;
  display_name: string | null;
  name?: string | null;
  role?: string | null;
  role_name?: string | null;
  posts?: number | null;
  has_content?: number | null;
}

export interface RoleOption { id: string; name: string | null }

export function Avatar({ name, size = 32 }: { name: string | null | undefined; size?: number }) {
  return (
    <span className="avatar avatar-initials" aria-hidden style={{ width: size, height: size, lineHeight: `${size}px`, fontSize: Math.round(size * 0.4) }}>
      {initials(decodeEntities(name))}
    </span>
  );
}

export function UserRow({ u, isSelf, checked, onCheck, onDelete, hidden, siteUrl }: {
  u: UserItem; isSelf: boolean; checked: boolean; onCheck: (on: boolean) => void; onDelete: () => void;
  hidden: Set<string>; siteUrl: string;
}) {
  const editTo = isSelf ? "/profile" : `/users/${u.id}`;
  const name = decodeEntities(u.name) || "—";
  return (
    <tr>
      <th scope="row" className="check-column">
        {!isSelf && <input type="checkbox" aria-label={`Select ${u.user_login}`} checked={checked} onChange={(e) => onCheck(e.target.checked)} />}
      </th>
      <td className="username column-username column-primary">
        <Avatar name={u.display_name} />{" "}
        <strong><Link to={editTo}>{u.user_login}</Link></strong>
        <div className="row-actions">
          <span className="edit"><Link to={editTo}>Edit</Link></span>
          {!isSelf && <> | <span className="delete"><button type="button" className="linkbutton submitdelete" onClick={onDelete}>Delete</button></span></>}
          {" | "}<span className="view">{siteUrl
            ? <a href={`${siteUrl}/?author=${u.id}`} aria-label={`View posts by ${u.display_name}`}>View</a>
            : <span className="disabled" title="The public site isn't set up yet">View</span>}</span>
        </div>
      </td>
      {!hidden.has("name") && <td className="name column-name">{name}</td>}
      {!hidden.has("email") && <td className="email column-email"><a href={`mailto:${u.user_email}`}>{u.user_email}</a></td>}
      {!hidden.has("role") && <td className="role column-role">{u.role_name || "None"}</td>}
      {!hidden.has("posts") && (
        <td className="posts column-posts num">
          {(u.posts ?? 0) > 0
            ? <Link to={`/posts?author=${u.id}`} className="edit"><span aria-hidden>{u.posts}</span><span className="screen-reader-text">{u.posts} posts by this author</span></Link>
            : 0}
        </td>
      )}
    </tr>
  );
}

export function RoleViews({ counts, all, current, onPick }: {
  counts: { role: string; role_name: string | null; users: number | null }[]; all: number | null; current: string;
  onPick: (role: string) => void;
}) {
  const items: { key: string; label: string; n: number | null }[] = [{ key: "", label: "All", n: all }];
  for (const c of counts) if (c.role !== "none" && (c.users ?? 0) > 0) items.push({ key: c.role, label: c.role_name ?? c.role, n: c.users });
  const none = counts.find((c) => c.role === "none");
  if (none && (none.users ?? 0) > 0) items.push({ key: "none", label: "No role", n: none.users });
  return (
    <ul className="subsubsub">
      {items.map((v, i) => (
        <li key={v.key || "all"}>
          {i > 0 && " | "}
          <button type="button" className={`linkbutton ${current === v.key ? "current" : ""}`} aria-current={current === v.key ? "page" : undefined}
            onClick={() => onPick(v.key)}>
            {v.label} <span className="count">({v.n ?? "…"})</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** "Change role to…" + Change (users.php). Roles in WordPress's order, lowest first. */
export function ChangeRole({ roles, onChange, id = "new_role" }: { roles: RoleOption[]; onChange: (role: string) => void; id?: string }) {
  const [v, setV] = useState("");
  return (
    <div className="alignleft actions">
      <label className="screen-reader-text" htmlFor={id}>Change role to…</label>
      <select id={id} value={v} onChange={(e) => setV(e.target.value)}>
        <option value="">Change role to…</option>
        {[...roles].reverse().map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        <option value="none">— No role for this site —</option>
      </select>{" "}
      <button type="button" className="button" onClick={() => { if (v) onChange(v); }}>Change</button>
    </div>
  );
}

export interface UserFormValue {
  user_login: string;
  email: string;
  first_name: string;
  last_name: string;
  nickname: string;
  display_name: string;
  url: string;
  description: string;
  show_admin_bar_front: boolean;
  role: string;
}

export const EMPTY_USER: UserFormValue = {
  user_login: "", email: "", first_name: "", last_name: "", nickname: "", display_name: "", url: "",
  description: "", show_admin_bar_front: true, role: "",
};

function Row({ label, htmlFor, children, required }: { label: string; htmlFor?: string; children: ReactNode; required?: boolean }) {
  return (
    <tr className="form-field">
      <th scope="row"><label htmlFor={htmlFor}>{label}{required && <span className="description"> (required)</span>}</label></th>
      <td>{children}</td>
    </tr>
  );
}

/**
 * The user form. mode "new" = Add User; "edit" = Edit User (someone else); "profile" = your own.
 * Password fields aren't here (postponed: FEEDBACK.md).
 */
export function UserFormView({ mode, value, onChange, roles, canPromote, onSubmit, busy, extra }: {
  mode: "new" | "edit" | "profile"; value: UserFormValue; onChange: (v: UserFormValue) => void;
  roles: RoleOption[]; canPromote: boolean; onSubmit: () => void; busy?: boolean; extra?: ReactNode;
}) {
  const set = (k: keyof UserFormValue) => (e: { target: { value: string } }) => onChange({ ...value, [k]: e.target.value });
  const choices = displayChoices({ nickname: value.nickname, login: value.user_login, first: value.first_name, last: value.last_name, current: value.display_name });
  const submit = (e: FormEvent) => { e.preventDefault(); onSubmit(); };
  const roleSelect = (
    <select id="role" value={value.role} onChange={set("role")}>
      {[...roles].reverse().map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
      {mode !== "new" && <option value="">— No role for this site —</option>}
    </select>
  );

  if (mode === "new") {
    return (
      <form className="validate" onSubmit={submit} noValidate>
        <table className="form-table" role="presentation"><tbody>
          <Row label="Username" htmlFor="user_login" required><input id="user_login" className="regular-text" autoComplete="off" value={value.user_login} onChange={set("user_login")} /></Row>
          <Row label="Email" htmlFor="email" required><input id="email" type="email" className="regular-text" value={value.email} onChange={set("email")} /></Row>
          <Row label="First Name" htmlFor="first_name"><input id="first_name" className="regular-text" value={value.first_name} onChange={set("first_name")} /></Row>
          <Row label="Last Name" htmlFor="last_name"><input id="last_name" className="regular-text" value={value.last_name} onChange={set("last_name")} /></Row>
          <Row label="Website" htmlFor="url"><input id="url" type="url" className="regular-text code" value={value.url} onChange={set("url")} /></Row>
          <Row label="Password"><p className="description">Passwords are set later; until then this user signs in with the shared demo password.</p></Row>
          {canPromote && <Row label="Role" htmlFor="role">{roleSelect}</Row>}
        </tbody></table>
        <p className="submit"><button type="submit" className="button button-primary" disabled={busy}>Add User</button></p>
      </form>
    );
  }

  return (
    <form onSubmit={submit} noValidate>
      <h2>Personal Options</h2>
      <table className="form-table" role="presentation"><tbody>
        <Row label="Toolbar">
          <label htmlFor="admin_bar_front">
            <input id="admin_bar_front" type="checkbox" checked={value.show_admin_bar_front}
              onChange={(e) => onChange({ ...value, show_admin_bar_front: e.target.checked })} /> Show Toolbar when viewing site
          </label>
        </Row>
      </tbody></table>

      <h2>Name</h2>
      <table className="form-table" role="presentation"><tbody>
        <Row label="Username" htmlFor="user_login"><input id="user_login" className="regular-text" value={value.user_login} disabled /> <span className="description">Usernames cannot be changed.</span></Row>
        {mode === "edit" && canPromote && <Row label="Role" htmlFor="role">{roleSelect}</Row>}
        <Row label="First Name" htmlFor="first_name"><input id="first_name" className="regular-text" value={value.first_name} onChange={set("first_name")} /></Row>
        <Row label="Last Name" htmlFor="last_name"><input id="last_name" className="regular-text" value={value.last_name} onChange={set("last_name")} /></Row>
        <Row label="Nickname" htmlFor="nickname" required><input id="nickname" className="regular-text" value={value.nickname} onChange={set("nickname")} /></Row>
        <Row label="Display name publicly as" htmlFor="display_name">
          <select id="display_name" value={value.display_name} onChange={set("display_name")}>
            {choices.map((c) => <option key={c} value={c}>{decodeEntities(c)}</option>)}
          </select>
        </Row>
      </tbody></table>

      <h2>Contact Info</h2>
      <table className="form-table" role="presentation"><tbody>
        <Row label="Email" htmlFor="email" required><input id="email" type="email" className="regular-text ltr" value={value.email} onChange={set("email")} /></Row>
        <Row label="Website" htmlFor="url"><input id="url" type="url" className="regular-text code" value={value.url} onChange={set("url")} /></Row>
      </tbody></table>

      <h2>{mode === "profile" ? "About Yourself" : "About the user"}</h2>
      <table className="form-table" role="presentation"><tbody>
        <Row label="Biographical Info" htmlFor="description">
          <textarea id="description" rows={5} cols={30} value={value.description} onChange={set("description")} />
          <p className="description">Share a little biographical information to fill out your profile. This may be shown publicly.</p>
        </Row>
        <Row label="Profile Picture"><Avatar name={value.display_name || value.user_login} size={96} /></Row>
      </tbody></table>

      {extra}

      <p className="submit"><button type="submit" className="button button-primary" disabled={busy}>{mode === "profile" ? "Update Profile" : "Update User"}</button></p>
    </form>
  );
}

/** Account Management > Sessions (sessions.md). */
export function SessionsRow({ self, name, onLogOut, busy }: { self: boolean; name: string; onLogOut: () => void; busy?: boolean }) {
  return (
    <>
      <h2>Account Management</h2>
      <table className="form-table" role="presentation"><tbody>
        <tr className="user-sessions-wrap">
          <th scope="row">Sessions</th>
          <td>
            <button type="button" className="button" onClick={onLogOut} disabled={busy}>{self ? "Log Out Everywhere Else" : "Log Out Everywhere"}</button>
            <p className="description">{self
              ? "Did you lose your phone or leave your account logged in at a public computer? You can log out everywhere else, and stay logged in here."
              : `Log ${decodeEntities(name)} out of all locations.`}</p>
          </td>
        </tr>
      </tbody></table>
    </>
  );
}

export interface DeleteChoice { content: "" | "delete" | "reassign"; reassign_to: string }

/** The Delete Users confirm list (users.php?action=delete). */
export function DeleteUsersView({ users, others, meId, choices, onChoice, onConfirm, busy }: {
  users: UserItem[]; others: UserItem[]; meId: string; choices: Record<string, DeleteChoice>;
  onChoice: (id: string, c: DeleteChoice) => void; onConfirm: () => void; busy?: boolean;
}) {
  const valid = users.filter((u) => u.id !== meId);
  return (
    <form onSubmit={(e) => { e.preventDefault(); onConfirm(); }}>
      <p>{users.length === 1 ? "You have specified this user for deletion:" : "You have specified these users for deletion:"}</p>
      <ul>
        {users.map((u) => {
          if (u.id === meId) return <li key={u.id}>ID #{u.id}: {u.user_login} <strong>The current user will not be deleted.</strong></li>;
          if (!u.has_content) return <li key={u.id}>{u.user_login} (ID #{u.id}): This user does not have any content.</li>;
          const c = choices[u.id] ?? { content: "", reassign_to: "" };
          return (
            <li key={u.id}>
              <fieldset>
                <legend>{u.user_login} (ID #{u.id}): What should be done with the content owned by this user?</legend>
                <ul style={{ listStyle: "none" }}>
                  <li><label><input type="radio" name={`delete_option_${u.id}`} checked={c.content === "delete"}
                    onChange={() => onChoice(u.id, { ...c, content: "delete" })} /> Delete all content.</label></li>
                  <li><label><input type="radio" name={`delete_option_${u.id}`} checked={c.content === "reassign"}
                    onChange={() => onChoice(u.id, { ...c, content: "reassign" })} /> Attribute all content to another user.</label>{" "}
                    <select aria-label="Select a user" value={c.reassign_to}
                      onChange={(e) => onChoice(u.id, { content: "reassign", reassign_to: e.target.value })}>
                      <option value="">Select a user</option>
                      {others.map((o) => <option key={o.id} value={o.id}>{decodeEntities(o.display_name)} ({o.user_login})</option>)}
                    </select>
                  </li>
                </ul>
                <p className="description">Posts and pages go to the Trash; other content is deleted.</p>
              </fieldset>
            </li>
          );
        })}
      </ul>
      {valid.length > 0
        ? <p className="submit"><button type="submit" className="button button-primary" disabled={busy}>Confirm Deletion</button></p>
        : <p>There are no valid users selected for deletion.</p>}
    </form>
  );
}
