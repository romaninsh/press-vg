import { useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { observer, useCollection, useCount } from "@vantage-ui/client/react";
import { useDb } from "../db";
import { PendingCount } from "../components/CommentBubble";
import { can, saveMe, type Me } from "../auth";

interface MenuItem {
  label: string;
  to: string;
  icon: string;
  /** The capability WordPress's menu.php asks for (layout only: the API decides). */
  cap: string;
  sub?: { label: string; to: string; cap?: string }[];
  /** Paths that open this menu besides `to`. */
  paths?: string[];
}

// Icons are plain Unicode glyphs: no WordPress dashicons.
const MENU: (MenuItem | "sep")[] = [
  { label: "Dashboard", to: "/dashboard", icon: "⌂", cap: "read" },
  "sep",
  {
    label: "Posts", to: "/posts", icon: "✎", cap: "edit_posts", paths: ["/categories", "/tags", "/revisions"],
    sub: [
      { label: "All Posts", to: "/posts" },
      { label: "Add New Post", to: "/posts/new" },
      { label: "Categories", to: "/categories", cap: "manage_categories" },
      { label: "Tags", to: "/tags", cap: "manage_categories" },
    ],
  },
  {
    label: "Media", to: "/media", icon: "▣", cap: "upload_files",
    sub: [
      { label: "Library", to: "/media" },
      { label: "Add Media File", to: "/media/new" },
    ],
  },
  {
    label: "Pages", to: "/pages", icon: "▤", cap: "edit_pages",
    sub: [
      { label: "All Pages", to: "/pages" },
      { label: "Add Page", to: "/pages/new" },
    ],
  },
  { label: "Comments", to: "/comments", icon: "✉", cap: "edit_posts" },
  "sep",
  {
    label: "Appearance", to: "/appearance/themes", icon: "◐", cap: "edit_theme_options", paths: ["/appearance", "/menus"],
    sub: [
      { label: "Themes", to: "/appearance/themes" },
      { label: "Styles", to: "/appearance/styles" },
      { label: "Menus", to: "/menus" },
      { label: "Site identity", to: "/appearance/identity", cap: "manage_options" },
    ],
  },
  {
    label: "Users", to: "/users", icon: "☺", cap: "list_users", paths: ["/profile"],
    sub: [
      { label: "All Users", to: "/users" },
      { label: "Add User", to: "/users/new", cap: "create_users" },
      { label: "Profile", to: "/profile" },
    ],
  },
  // Without list_users WordPress shows Profile as a top-level menu instead of Users.
  { label: "Profile", to: "/profile", icon: "☺", cap: "!list_users" },
  { label: "Tools", to: "/tools", icon: "⚒", cap: "edit_posts" },
  {
    label: "Settings", to: "/settings/general", icon: "⚙", cap: "manage_options", paths: ["/settings"],
    sub: [
      { label: "General", to: "/settings/general" },
      { label: "Writing", to: "/settings/writing" },
      { label: "Reading", to: "/settings/reading" },
      { label: "Discussion", to: "/settings/discussion" },
      { label: "Media", to: "/settings/media" },
      { label: "Permalinks", to: "/settings/permalinks" },
      { label: "Privacy", to: "/settings/privacy" },
    ],
  },
];

const allowed = (me: Me, cap: string | undefined) =>
  !cap || (cap.startsWith("!") ? !can(me, cap.slice(1)) : can(me, cap));

/** The admin menu for this person: items and sub-items they have the capability for. */
export function menuFor(me: Me): (MenuItem | "sep")[] {
  const out: (MenuItem | "sep")[] = [];
  for (const item of MENU) {
    if (item === "sep") { if (out.length && out[out.length - 1] !== "sep") out.push("sep"); continue; }
    if (!allowed(me, item.cap)) continue;
    out.push({ ...item, sub: item.sub?.filter((s) => allowed(me, s.cap)) });
  }
  while (out[out.length - 1] === "sep") out.pop();
  return out;
}

/** Comments waiting for moderation (notes excluded): the menu and admin bar bubbles. */
const usePending = () => {
  const db = useDb();
  return useCount(db.comments.where({ comment_approved: "0" })).count;
};

const MenuPending = observer(() => <> <PendingCount count={usePending()} /></>);

const AdminBarComments = observer(() => {
  const n = usePending() ?? 0;
  return (
    <Link to="/comments?comment_status=moderated" title="Comments awaiting moderation">
      <span className="ab-icon" aria-hidden>✉</span> <span className="ab-label awaiting-mod pending-count" aria-hidden>{n}</span>
      <span className="screen-reader-text">{n === 1 ? "1 Comment in moderation" : `${n} Comments in moderation`}</span>
    </Link>
  );
});

const SiteName = observer(() => {
  const db = useDb();
  const { items } = useCollection(db.site.where({}));
  return <>{items[0]?.blogname || "Press"}</>;
});

export function Shell({ me, onSignedOut, children }: { me: Me; onSignedOut: () => void; children: ReactNode }) {
  const db = useDb();
  const { pathname } = useLocation();
  const [howdyOpen, setHowdyOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);

  async function logOut() {
    const run = db.run.sign_out.start();
    await run.done.catch(() => undefined);
    saveMe(null);
    onSignedOut();
    window.location.assign("/");
  }

  const menu = menuFor(me);
  const isOpen = (item: MenuItem) =>
    [item.to, ...(item.paths ?? [])].some((p) => pathname.startsWith(p));

  return (
    <div className="press">
      <div id="wpadminbar">
        <ul className="ab-left">
          <li className="ab-item ab-site">
            <Link to="/posts"><span className="ab-icon">⌂</span> <SiteName /></Link>
          </li>
          {can(me, "edit_posts") && (
            <li className="ab-item ab-comments">
              <AdminBarComments />
            </li>
          )}
          <li className={`ab-item ab-new ${newOpen ? "hover" : ""}`}
            onMouseEnter={() => setNewOpen(true)} onMouseLeave={() => setNewOpen(false)}>
            <Link to="/posts/new"><span className="ab-icon">+</span> New</Link>
            <ul className="ab-sub">
              {can(me, "edit_posts") && <li><Link to="/posts/new">Post</Link></li>}
              {can(me, "upload_files") && <li><Link to="/media/new">Media</Link></li>}
              {can(me, "edit_pages") && <li><Link to="/pages/new">Page</Link></li>}
              {can(me, "create_users") && <li><Link to="/users/new">User</Link></li>}
            </ul>
          </li>
        </ul>
        <ul className="ab-right">
          <li className={`ab-item ab-howdy ${howdyOpen ? "hover" : ""}`}
            onMouseEnter={() => setHowdyOpen(true)} onMouseLeave={() => setHowdyOpen(false)}>
            <span className="ab-label">Howdy, <span className="display-name">{me.displayName}</span></span>
            <span className="ab-avatar" aria-hidden>{(me.displayName[0] ?? "?").toUpperCase()}</span>
            <ul className="ab-sub ab-sub-right">
              <li className="ab-profile">
                <span className="ab-avatar ab-avatar-lg" aria-hidden>{(me.displayName[0] ?? "?").toUpperCase()}</span>
                <span className="display-name">{me.displayName}</span>
              </li>
              <li><Link to="/profile">Edit Profile</Link></li>
              <li><button type="button" className="ab-linkbutton" onClick={() => void logOut()}>Log Out</button></li>
            </ul>
          </li>
        </ul>
      </div>

      <div id="adminmenuwrap">
        <ul id="adminmenu">
          {menu.map((item, i) =>
            item === "sep" ? (
              <li key={`sep${i}`} className="wp-menu-separator" />
            ) : (
              <li key={item.to} className={`menu-top ${isOpen(item) ? "current" : ""}`}>
                <NavLink to={item.to} className="menu-top-link" end>
                  <span className="wp-menu-image" aria-hidden>{item.icon}</span>
                  <span className="wp-menu-name">{item.label}{item.to === "/comments" && <MenuPending />}</span>
                </NavLink>
                {item.sub && (
                  <ul className={`wp-submenu ${isOpen(item) ? "wp-submenu-open" : ""}`}>
                    {item.sub.map((s) => (
                      <li key={s.to} className={pathname === s.to ? "current" : ""}>
                        <Link to={s.to}>{s.label}</Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ),
          )}
        </ul>
      </div>

      <div id="wpcontent">
        <div id="wpbody-content">{children}</div>
      </div>
    </div>
  );
}
