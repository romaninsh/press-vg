// Appearance > Menus (/menus, /menus/:id): pick, create, rename, edit and delete the site's
// menus (wp_navigation posts), and see which one the site header shows.
// Specs: agents/chunks/09-menus/notes/menus-screen.md, navigation-markup.md.
import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { observer, useCollection, useWindow } from "@vantage-ui/client/react";
import { useDb } from "../db";
import { can, type Me } from "../auth";
import { refresh, runAction } from "../lib/run";
import { decodeEntities } from "../lib/users";
import { newUid, parseMenu, toItems, type MenuNode } from "../lib/navmenu";
import { Notice, type NoticeData } from "../components/Notice";
import { Accordion, CustomLinkForm, ItemPicker, MenuItemsEditor, targetKey, type PickOption, type TargetWarnings } from "../components/MenuEditor";
import { CannotAccess } from "./CannotAccess";

type Row = { id: string; post_title: string | null; post_status: string | null; post_content: string | null; in_header: number | null };

const STATUS_WARN: Record<string, string> = {
  draft: "Draft", pending: "Pending", private: "Private", future: "Scheduled", trash: "In the Trash", "auto-draft": "Draft",
};

/** The first free default name: Navigation, Navigation 2, … */
export function nextMenuName(titles: string[]): string {
  if (!titles.includes("Navigation")) return "Navigation";
  let n = 2;
  while (titles.includes(`Navigation ${n}`)) n++;
  return `Navigation ${n}`;
}

const title = (s: string | null | undefined) => decodeEntities(s ?? "") || "(no title)";

/** Picker data for pages or posts (published only). */
function usePostOptions(kind: "pages" | "posts", search: string) {
  const db = useDb();
  // posts and pages share the columns read here
  const coll = (kind === "pages" ? db.pages : db.posts) as unknown as typeof db.pages;
  const base = { post_status: "publish" };
  const recent = useWindow(coll.where(base).sort("post_date", "desc"), 0, 10).items;
  const all = useWindow(coll.where(base).sort(kind === "pages" ? "tree_key" : "post_title", "asc"), 0, 100).items;
  const found = useWindow(coll.where(search.trim() ? { ...base, post_title: { like: search.trim() } } : { ...base, ID: -1 }), 0, 20).items;
  const opt = (r: unknown): PickOption => {
    const x = r as { id: string; post_title?: string | null; depth?: number | null };
    return { id: Number(x.id), title: title(x.post_title), depth: kind === "pages" ? x.depth ?? 0 : 0 };
  };
  return { recent: recent.filter(Boolean).map(opt), all: all.filter(Boolean).map(opt), results: found.filter(Boolean).map((r) => ({ ...opt(r), depth: 0 })) };
}

const TermPicker = observer(({ taxonomy, onAdd }: { taxonomy: "category" | "tag"; onAdd: (o: PickOption[]) => void }) => {
  const db = useDb();
  const [q, setQ] = useState("");
  const coll = (taxonomy === "category" ? db.categories.where({}).sort("path", "asc") : db.tags.where({}).sort("name", "asc")) as unknown as ReturnType<typeof db.categories.where>;
  const items = useCollection(coll).items as unknown as
    { term_id: number | null; name: string | null; depth?: number | null; posts: number | null }[];
  const all = items.map((t) => ({ id: Number(t.term_id), title: decodeEntities(t.name ?? ""), depth: t.depth ?? 0, posts: t.posts ?? 0 }));
  const used = [...all].sort((a, b) => b.posts - a.posts).slice(0, 10).map((o) => ({ ...o, depth: 0 }));
  const results = q.trim() ? all.filter((o) => o.title.toLowerCase().includes(q.trim().toLowerCase())).map((o) => ({ ...o, depth: 0 })) : [];
  return <ItemPicker id={taxonomy} recentLabel="Most Used" recent={used} all={all} results={results} search={q} onSearch={setQ} onAdd={(p) => onAdd(p)} />;
});

const PostPicker = observer(({ kind, onAdd }: { kind: "pages" | "posts"; onAdd: (o: PickOption[], allPages: boolean) => void }) => {
  const [q, setQ] = useState("");
  const d = usePostOptions(kind, q);
  return <ItemPicker id={kind} recent={d.recent} all={d.all} results={d.results} search={q} onSearch={setQ} onAdd={onAdd}
    extra={kind === "pages" ? "All pages (list of every published page)" : undefined} />;
});

/** Target status of the links (posts, pages) and terms that are gone: the warning tags. */
function useWarnings(list: MenuNode[]) {
  const db = useDb();
  const ids = (t: string) => list.filter((n) => n.kind === "link" && n.type === t && n.id).map((n) => n.id!);
  const pageIds = ids("page"), postIds = ids("post");
  const pages = useCollection(db.pages.where({ ID: { in: pageIds.length ? pageIds : [-1] } })).items as unknown as { id: string; post_status: string | null; post_title: string | null }[];
  const posts = useCollection(db.posts.where({ ID: { in: postIds.length ? postIds : [-1] } })).items as unknown as { id: string; post_status: string | null; post_title: string | null }[];
  const cats = useCollection(db.categories.where({})).items as unknown as { term_id: number | null; name: string | null }[];
  const tags = useCollection(db.tags.where({})).items as unknown as { term_id: number | null; name: string | null }[];
  return useMemo(() => {
    const warnings: TargetWarnings = {};
    const originals: Record<string, string> = {};
    const check = (type: string, wanted: number[], rows: { id: string; post_status: string | null; post_title: string | null }[]) => {
      for (const id of wanted) {
        const r = rows.find((x) => Number(x.id) === id);
        const key = targetKey({ type, id });
        if (!r) { warnings[key] = "Deleted"; continue; }
        originals[key] = title(r.post_title);
        if (r.post_status !== "publish") warnings[key] = STATUS_WARN[r.post_status ?? ""] ?? r.post_status ?? "";
      }
    };
    check("page", pageIds, pages);
    check("post", postIds, posts);
    for (const [type, rows] of [["category", cats], ["tag", tags]] as const) {
      for (const id of ids(type)) {
        const t = rows.find((x) => Number(x.term_id) === id);
        if (!t) warnings[targetKey({ type, id })] = "Deleted";
        else originals[targetKey({ type, id })] = decodeEntities(t.name ?? "");
      }
    }
    return { warnings, originals };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, pages, posts, cats, tags]);
}

const HeaderLine = ({ menus, current }: { menus: Row[]; current?: Row }) => {
  const header = menus.find((m) => m.in_header === 1);
  if (!header) return <p className="menu-header-note">Your site’s header lists all published pages.</p>;
  if (current && current.id === header.id) return <p className="menu-header-note">This menu appears in your site’s header.</p>;
  return <p className="menu-header-note">Your site’s header shows “{title(header.post_title)}”. The newest published menu is the one the header shows.</p>;
};

export const Menus = observer(({ me }: { me: Me }) => {
  const db = useDb();
  const params = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const menuColl = useCollection(db.navigations.where({}).sort("post_title", "asc"));
  const menus = menuColl.items as unknown as Row[];
  const loaded = menuColl.loadState !== "loading" || menus.length > 0;
  const [notice, setNotice] = useState<NoticeData | null>((location.state as { notice?: NoticeData } | null)?.notice ?? null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [pick, setPick] = useState("");
  const [busy, setBusy] = useState(false);

  const fallbackId = menus.find((m) => m.in_header === 1)?.id ?? menus[0]?.id;
  const currentId = params.id ?? (creating ? undefined : fallbackId);
  const current = menus.find((m) => m.id === currentId);

  // the editable copy of the current menu
  const [list, setList] = useState<MenuNode[]>([]);
  const [name, setName] = useState("");
  const [dirty, setDirty] = useState(false);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  useEffect(() => {
    if (current && loadedFor !== current.id) {
      setList(parseMenu(current.post_content));
      setName(decodeEntities(current.post_title ?? ""));
      setDirty(false);
      setLoadedFor(current.id);
      setPick(current.id);
    }
  }, [current, loadedFor]);
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const { warnings, originals } = useWarnings(list);
  const allPages = useWindow(db.pages.where({ post_status: "publish" }).sort("tree_key", "asc"), 0, 200).items as unknown as
    { id: string; post_title: string | null; depth: number | null }[];

  if (!can(me, "edit_theme_options")) return <CannotAccess />;

  const change = (l: MenuNode[]) => { setList(l); setDirty(true); };
  const add = (nodes: MenuNode[]) => change([...list, ...nodes]);
  const linkNode = (type: string, o: PickOption): MenuNode => ({ uid: newUid(), depth: 0, kind: "link", type, id: o.id, label: o.title, labelIsHtml: false, url: "", newTab: false });
  const pageListNode = (): MenuNode => ({ uid: newUid(), depth: 0, kind: "raw", blockName: "page-list", markup: "<!-- wp:page-list /-->" });

  function expandPages(i: number) {
    const base = list[i]!.depth;
    const links = allPages.filter(Boolean).map((p) => ({ ...linkNode("page", { id: Number(p.id), title: title(p.post_title) }), depth: base + (p.depth ?? 0) }));
    change([...list.slice(0, i), ...links, ...list.slice(i + 1)]);
  }

  async function save() {
    if (!current) return;
    setBusy(true);
    const r = await runAction<{ id: number; content: string }>(db, "navigation_save", { id: Number(current.id), items: JSON.stringify(toItems(list)), title: name });
    setBusy(false);
    if (!r.ok) { setNotice({ kind: "error", text: r.message }); return; }
    setList(parseMenu(r.value.content));
    setDirty(false);
    setNotice({ kind: "success", text: <><strong>{name || title(current.post_title)}</strong> has been updated. Menu saved.</> });
    await refresh(db);
  }

  async function create() {
    setBusy(true);
    const r = await runAction<{ id: number }>(db, "navigation_create", { title: newName });
    setBusy(false);
    if (!r.ok) { setNotice({ kind: "error", text: r.message }); return; }
    await refresh(db);
    setCreating(false);
    setLoadedFor(null);
    navigate(`/menus/${r.value.id}`, { state: { notice: { kind: "success", text: "Menu created. Your site’s header now shows this menu." } } });
  }

  async function remove() {
    if (!current) return;
    if (!window.confirm("You are about to permanently delete this menu.\n'Cancel' to stop, 'OK' to delete.")) return;
    setBusy(true);
    const r = await runAction(db, "navigation_delete", { id: Number(current.id) });
    setBusy(false);
    if (!r.ok) { setNotice({ kind: "error", text: r.message }); return; }
    setDirty(false);
    await refresh(db);
    navigate("/menus", { state: { notice: { kind: "success", text: "Menu deleted." } } });
  }

  function startCreate() {
    if (dirty && !window.confirm("The changes you made will be lost if you navigate away from this page.")) return;
    setCreating(true);
    setNewName(nextMenuName(menus.map((m) => decodeEntities(m.post_title ?? ""))));
    setNotice(null);
    if (params.id) navigate("/menus");
  }

  const showCreate = creating || (loaded && menus.length === 0);

  return (
    <div className="wrap nav-menus-php">
      <h1 className="wp-heading-inline">Menus</h1>
      <hr className="wp-header-end" />
      {notice && <Notice kind={notice.kind} onDismiss={() => setNotice(null)}>{notice.text}</Notice>}

      <div className="manage-menus">
        {menus.length > 0 && (
          <form onSubmit={(e) => {
            e.preventDefault();
            if (!pick || pick === currentId) return;
            if (dirty && !window.confirm("The changes you made will be lost if you navigate away from this page.")) return;
            setCreating(false);
            navigate(`/menus/${pick}`);
          }}>
            <label htmlFor="select-menu-to-edit" className="selected-menu">Select a menu to edit:</label>{" "}
            <select id="select-menu-to-edit" value={pick} onChange={(e) => setPick(e.target.value)}>
              {menus.map((m) => (
                <option key={m.id} value={m.id}>{title(m.post_title)}{m.post_status === "draft" ? " (Draft)" : ""}{m.in_header === 1 ? " (Header)" : ""}</option>
              ))}
            </select>{" "}
            <button type="submit" className="button">Select</button>{" "}
            <span className="add-new-menu-action">or <button type="button" className="button-link" onClick={startCreate}>create a new menu</button>.</span>
          </form>
        )}
        <HeaderLine menus={menus} current={showCreate ? undefined : current} />
      </div>

      {showCreate ? (
        <div id="menu-management" className="menu-create">
          <h2>Create a new menu</h2>
          <form onSubmit={(e) => { e.preventDefault(); void create(); }}>
            <label htmlFor="menu-name" className="menu-name-label">Menu Name</label>{" "}
            <input id="menu-name" className="menu-name regular-text" value={newName} onChange={(e) => setNewName(e.target.value)} />{" "}
            <button type="submit" className="button button-primary" disabled={busy}>Create Menu</button>
            {menus.length > 0 && <> <button type="button" className="button-link" onClick={() => setCreating(false)}>Cancel</button></>}
          </form>
          <p className="description">The newest published menu is the one your site’s header shows, so the header will show this menu.
            {menus.length === 0 && " It starts with “All pages”, the list your header shows today."}</p>
        </div>
      ) : !current ? (
        <p>{loaded ? <>Menu not found. <Link to="/menus">Back to Menus</Link></> : "Loading…"}</p>
      ) : (
        <div id="nav-menus-frame" className="wp-clearfix">
          <div id="menu-settings-column" className="metabox-holder">
            <h2>Add menu items</h2>
            <Accordion sections={[
              { id: "pages", title: "Pages", body: <PostPicker kind="pages" onAdd={(o, all) => add([...(all ? [pageListNode()] : []), ...o.map((x) => linkNode("page", x))])} /> },
              { id: "posts", title: "Posts", body: <PostPicker kind="posts" onAdd={(o) => add(o.map((x) => linkNode("post", x)))} /> },
              { id: "custom", title: "Custom Links", body: <CustomLinkForm onAdd={(url, text) => add([{ uid: newUid(), depth: 0, kind: "link", type: "custom", label: text, labelIsHtml: false, url, newTab: false }])} /> },
              { id: "categories", title: "Categories", body: <TermPicker taxonomy="category" onAdd={(o) => add(o.map((x) => linkNode("category", x)))} /> },
              { id: "tags", title: "Tags", body: <TermPicker taxonomy="tag" onAdd={(o) => add(o.map((x) => linkNode("tag", x)))} /> },
            ]} />
          </div>
          <div id="menu-management-liquid">
            <div id="menu-management">
              <form id="update-nav-menu" onSubmit={(e) => { e.preventDefault(); void save(); }}>
                <div className="menu-edit">
                  <div id="nav-menu-header">
                    <div className="major-publishing-actions">
                      <label className="menu-name-label" htmlFor="menu-name-edit">Menu Name</label>{" "}
                      <input id="menu-name-edit" className="menu-name regular-text menu-item-textbox" value={name}
                        onChange={(e) => { setName(e.target.value); setDirty(true); }} />
                      <div className="publishing-action">
                        <button type="submit" className="button button-primary button-large menu-save" disabled={busy}>Save Menu</button>
                      </div>
                    </div>
                  </div>
                  <div id="post-body">
                    <div id="post-body-content">
                      <h3>Menu Structure</h3>
                      <p className="drag-instructions">Drag the items into the order you prefer; drag one to the right to make it a sub item. Click the arrow on the right of an item to reveal its settings.</p>
                      <MenuItemsEditor list={list} onChange={change} warnings={warnings} originals={originals} onExpandPages={expandPages}
                        emptyText={<p>This menu is empty: your site’s header lists all published pages until you add items from the column on the left.</p>} />
                    </div>
                  </div>
                  <div id="nav-menu-footer">
                    <div className="major-publishing-actions">
                      <span className="delete-action">
                        <button type="button" className="submitdelete deletion menu-delete button-link" onClick={() => void remove()} disabled={busy}>Delete Menu</button>
                      </span>
                      <div className="publishing-action">
                        <button type="submit" className="button button-primary button-large menu-save" disabled={busy}>Save Menu</button>
                      </div>
                    </div>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
