// /gallery sections for chunks 05 (Users) and 06 (Settings): every component with sample data
// in each state. Nothing here talks to the API.
import { useState, type ReactNode } from "react";
import { Avatar, ChangeRole, DeleteUsersView, EMPTY_USER, RoleViews, SessionsRow, UserFormView, UserRow, type DeleteChoice, type UserFormValue, type UserItem } from "../components/Users";
import { Checkbox, FormatRadios, FormTable, PermalinkChoices, SettingRow, SettingsForm, TimezoneSelect } from "../components/SettingsForm";
import { menuFor } from "../shell/Shell";
import type { Me } from "../auth";

const ROLES = [
  { id: "administrator", name: "Administrator" }, { id: "editor", name: "Editor" }, { id: "author", name: "Author" },
  { id: "contributor", name: "Contributor" }, { id: "subscriber", name: "Subscriber" },
];
const U = (u: Partial<UserItem> & { id: string }): UserItem => ({ user_login: "", user_email: "", display_name: "", name: "", role_name: "", posts: 0, has_content: 0, ...u });
const USERS: UserItem[] = [
  U({ id: "1", user_login: "demo", user_email: "demo@example.com", display_name: "demo", role_name: "Administrator", posts: 8, has_content: 1 }),
  U({ id: "2", user_login: "maria", user_email: "maria@example.com", display_name: "Maria Lopez", name: "Maria Lopez", role_name: "Editor", posts: 4, has_content: 1 }),
  U({ id: "3", user_login: "tom", user_email: "tom@example.com", display_name: "Tom Becker", name: "Tom Becker", role_name: "Author", posts: 4, has_content: 1 }),
  U({ id: "7", user_login: "a_very_long_username_that_goes_on_and_on", user_email: "someone.with.a.long.address@subdomain.example.com", display_name: "Tom &amp; Jerry", name: "Tom &amp; Jerry", role_name: "", posts: 0 }),
  U({ id: "6", user_login: "sam", user_email: "sam@example.com", display_name: "Sam Reader", name: "Sam Reader", role_name: "Subscriber" }),
];
const COUNTS = [
  { role: "administrator", role_name: "Administrator", users: 1 }, { role: "editor", role_name: "Editor", users: 1 },
  { role: "author", role_name: "Author", users: 2 }, { role: "subscriber", role_name: "Subscriber", users: 1 },
  { role: "none", role_name: "No role", users: 1 },
];
const ZONES = ["Africa/Abidjan", "America/New_York", "America/Argentina/Buenos_Aires", "Asia/Kolkata", "Europe/Berlin", "Europe/London", "Pacific/Auckland"];
const capsOf = (role: string): string[] => ({
  administrator: ["*"],
  editor: ["read", "edit_posts", "edit_others_posts", "edit_pages", "upload_files", "manage_categories", "moderate_comments"],
  author: ["read", "edit_posts", "upload_files"],
  contributor: ["read", "edit_posts"],
  subscriber: ["read"],
}[role] ?? []);

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section className="gallery-section" id={id}><h2>{title}</h2><div className="gallery-cases">{children}</div></section>;
}
function Case({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return <div className={`gallery-case ${wide ? "wide" : ""}`}><h3>{label}</h3>{children}</div>;
}

function UserTable({ rows, empty, loading }: { rows: UserItem[]; empty?: boolean; loading?: boolean }) {
  const [sel, setSel] = useState<Set<string>>(new Set());
  return (
    <table className="wp-list-table widefat fixed striped table-view-list users">
      <thead><tr><td className="check-column" /><th>Username</th><th>Name</th><th>Email</th><th>Role</th><th className="num">Posts</th></tr></thead>
      <tbody>
        {loading ? <tr className="no-items"><td colSpan={6}>Loading…</td></tr>
          : empty ? <tr className="no-items"><td colSpan={6}>No users found.</td></tr>
          : rows.map((u) => <UserRow key={u.id} u={u} isSelf={u.id === "1"} checked={sel.has(u.id)} hidden={new Set()} siteUrl=""
            onCheck={(on) => { const n = new Set(sel); if (on) n.add(u.id); else n.delete(u.id); setSel(n); }} onDelete={() => undefined} />)}
      </tbody>
    </table>
  );
}

function FormCase({ mode, initial }: { mode: "new" | "edit" | "profile"; initial: UserFormValue }) {
  const [v, setV] = useState(initial);
  const [last, setLast] = useState("");
  return (
    <>
      <UserFormView mode={mode} value={v} onChange={setV} roles={ROLES} canPromote onSubmit={() => setLast(JSON.stringify(v))}
        extra={mode !== "new" ? <SessionsRow self={mode === "profile"} name={v.display_name} onLogOut={() => setLast("log out")} /> : null} />
      {last && <pre className="gallery-out">{last}</pre>}
    </>
  );
}

function DeleteCase() {
  const [choices, setChoices] = useState<Record<string, DeleteChoice>>({});
  const pick = (ids: string[]) => USERS.filter((u) => ids.includes(u.id));
  return <DeleteUsersView users={pick(["1", "3", "6"])} others={pick(["2", "7"])} meId="1" choices={choices}
    onChoice={(id, c) => setChoices({ ...choices, [id]: c })} onConfirm={() => undefined} />;
}

function GeneralCase() {
  const [tz, setTz] = useState("Europe/Berlin");
  const [df, setDf] = useState("F j, Y");
  const [tf, setTf] = useState("H:i");
  const [reg, setReg] = useState(false);
  const [saved, setSaved] = useState(false);
  return (
    <SettingsForm title="General Settings" notice={saved ? { kind: "success", text: "Settings saved." } : null} onDismiss={() => setSaved(false)} onSubmit={() => setSaved(true)}>
      <FormTable>
        <SettingRow label="Site Title" htmlFor="g_blogname"><input id="g_blogname" className="regular-text" defaultValue="demo" /></SettingRow>
        <SettingRow label="Membership"><Checkbox id="g_reg" checked={reg} onChange={setReg}>Anyone can register</Checkbox></SettingRow>
        <SettingRow label="Timezone" htmlFor="g_tz" description="Choose either a city in the same timezone as you or a UTC (Coordinated Universal Time) time offset.">
          <TimezoneSelect id="g_tz" zones={ZONES} value={tz} onChange={setTz} />
        </SettingRow>
        <SettingRow label="Date Format"><FormatRadios name="Date Format" presets={["F j, Y", "Y-m-d", "m/d/Y", "d/m/Y", "d.m.Y"]} value={df} onChange={setDf} now="2026-12-08 14:05:09" /></SettingRow>
        <SettingRow label="Time Format"><FormatRadios name="Time Format" presets={["g:i a", "g:i A", "H:i"]} value={tf} onChange={setTf} now="2026-12-08 14:05:09" /></SettingRow>
      </FormTable>
    </SettingsForm>
  );
}

function PermalinkCase() {
  const [sel, setSel] = useState("/%postname%/");
  const [custom, setCustom] = useState("/%postname%/");
  return <PermalinkChoices home="http://localhost:8080" today="2026-12-08" selection={sel} custom={custom} onChange={(s, c) => { setSel(s); setCustom(c); }} />;
}

function MenuCase({ role }: { role: string }) {
  const me: Me = { token: "", userId: 1, displayName: role, role, caps: capsOf(role) };
  return <ul>{menuFor(me).map((m, i) => m === "sep" ? <li key={i}>—</li> : <li key={m.to}>{m.label}{m.sub?.length ? `: ${m.sub.map((s) => s.label).join(", ")}` : ""}</li>)}</ul>;
}

export function GalleryUsersSettings() {
  return (
    <>
      <Section id="users-list" title="Users list (chunk 05)">
        <Case label="Avatars"><Avatar name="Maria Lopez" /> <Avatar name="sam" /> <Avatar name="Tom &amp; Jerry" size={96} /></Case>
        <Case label="Role views (with No role)" wide><RoleViews counts={COUNTS} all={6} current="author" onPick={() => undefined} /></Case>
        <Case label="Rows: own row, long text, no role" wide><UserTable rows={USERS} /></Case>
        <Case label="Empty"><UserTable rows={[]} empty /></Case>
        <Case label="Loading"><UserTable rows={[]} loading /></Case>
        <Case label="Change role to…"><ChangeRole id="g_new_role" roles={ROLES} onChange={() => undefined} /></Case>
      </Section>
      <Section id="user-form" title="Add User / Edit User / Profile">
        <Case label="Add User" wide><FormCase mode="new" initial={{ ...EMPTY_USER, role: "subscriber" }} /></Case>
        <Case label="Edit User (role, Log Out Everywhere)" wide><FormCase mode="edit" initial={{ ...EMPTY_USER, user_login: "tom", email: "tom@example.com", first_name: "Tom", last_name: "Becker", nickname: "tom", display_name: "Tom Becker", role: "author" }} /></Case>
        <Case label="Profile (display name not in the list)" wide><FormCase mode="profile" initial={{ ...EMPTY_USER, user_login: "sam", email: "sam@example.com", nickname: "sam", display_name: "Sammy the Reader" }} /></Case>
      </Section>
      <Section id="delete-users" title="Delete Users">
        <Case label="Self, content, no content" wide><DeleteCase /></Case>
      </Section>
      <Section id="menus-per-role" title="Admin menu per role">
        {["administrator", "editor", "author", "contributor", "subscriber"].map((r) => <Case key={r} label={r}><MenuCase role={r} /></Case>)}
      </Section>
      <Section id="settings" title="Settings forms (chunk 06)">
        <Case label="General (saved notice)" wide><GeneralCase /></Case>
        <Case label="Refused save" wide>
          <SettingsForm title="General Settings" notice={{ kind: "error", text: "The email address entered did not appear to be a valid email address. Please enter a valid email address." }} onSubmit={() => undefined}>
            <FormTable><SettingRow label="Administration Email Address" htmlFor="g_mail"><input id="g_mail" className="regular-text" defaultValue="owner@nowhere" /></SettingRow></FormTable>
          </SettingsForm>
        </Case>
        <Case label="Permalinks" wide><PermalinkCase /></Case>
      </Section>
    </>
  );
}
