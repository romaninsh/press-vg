// Appearance > Menus components (chunk 09): the menu's items as an indented list (drag and
// keyboard moves, item settings) and the "Add menu items" panel. No API calls: the page passes
// data in and takes changes out. Spec: agents/chunks/09-menus/notes/navigation-markup.md.
import { useRef, useState, type ReactNode } from "react";
import {
  applyMove, labelText, MAX_DEPTH, moveBlock, moveChoices, removeAt, typeTag, type MenuNode, type MoveOp,
} from "../lib/navmenu";

export interface PickOption { id: number; title: string; depth?: number }

const INDENT = 30;

/** "Draft", "In the Trash", "Deleted" … for a link whose target can't show on the site. */
export type TargetWarnings = Record<string, string | undefined>;
export const targetKey = (n: Pick<MenuNode, "type" | "id">) => `${n.type}:${n.id}`;

function moveLabel(op: MoveOp, list: MenuNode[], i: number): string {
  if (op === "up") return "Up one";
  if (op === "down") return "Down one";
  if (op === "top") return "To the top";
  if (op === "under") {
    let p = i - 1;
    while (p >= 0 && list[p]!.depth > list[i]!.depth) p--;
    return `Under ${p >= 0 ? labelOf(list[p]!) : "the item above"}`;
  }
  let p = i - 1;
  while (p >= 0 && list[p]!.depth >= list[i]!.depth) p--;
  return `Out from under ${p >= 0 ? labelOf(list[p]!) : "its parent"}`;
}

const labelOf = (n: MenuNode) => (n.kind === "raw" ? typeTag(n) : labelText(n) || "(no label)");

function ItemSettings({ n, i, list, original, onChange, onExpandPages }: {
  n: MenuNode; i: number; list: MenuNode[]; original?: string;
  onChange: (list: MenuNode[]) => void; onExpandPages?: (i: number) => void;
}) {
  const set = (patch: Partial<MenuNode>) => onChange(list.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const moves = moveChoices(list, i);
  return (
    <div className="menu-item-settings">
      {n.kind === "link" ? (
        <>
          <p className="field-label">
            <label htmlFor={`edit-label-${n.uid}`}>Navigation Label<br />
              <input id={`edit-label-${n.uid}`} className="widefat" value={labelText(n)}
                onChange={(e) => set({ label: e.target.value, labelIsHtml: false })} />
            </label>
          </p>
          {n.type === "custom" ? (
            <p className="field-url">
              <label htmlFor={`edit-url-${n.uid}`}>URL<br />
                <input id={`edit-url-${n.uid}`} className="widefat code" value={n.url ?? ""} onChange={(e) => set({ url: e.target.value })} />
              </label>
            </p>
          ) : (
            <p className="link-to-original">Original: {n.url ? <a href={n.url} target="_blank" rel="noreferrer">{original ?? n.url}</a> : (original ?? "—")}</p>
          )}
          <p className="field-link-target">
            <label><input type="checkbox" checked={!!n.newTab} onChange={(e) => set({ newTab: e.target.checked })} /> Open link in a new tab</label>
          </p>
          {n.extra && n.extra.length > 0 && (
            <p className="description">Also kept as set in WordPress: {n.extra.map((e) => e[0]).join(", ")}.</p>
          )}
        </>
      ) : (
        <p className="description">
          {n.blockName === "page-list"
            ? "Lists every published page, nested as the pages are."
            : "This block is shown on the site as WordPress set it up; it can be moved or removed here, not edited."}
          {n.blockName === "page-list" && onExpandPages && (
            <> <button type="button" className="button button-small" onClick={() => onExpandPages(i)}>Edit as links</button></>
          )}
        </p>
      )}
      <fieldset className="field-move">
        <span className="field-move-visual-label" aria-hidden>Move </span>
        {moves.map((op) => (
          <button key={op} type="button" className="button-link menus-move" onClick={() => onChange(applyMove(list, i, op))}>{moveLabel(op, list, i)}</button>
        ))}
      </fieldset>
      <div className="menu-item-actions">
        <button type="button" className="button-link item-delete submitdelete deletion" onClick={() => onChange(removeAt(list, i))}>Remove</button>
      </div>
    </div>
  );
}

/** The menu structure: rows indented by depth; drag a row up, down, right (under) or left. */
export function MenuItemsEditor({ list, onChange, warnings = {}, originals = {}, onExpandPages, emptyText }: {
  list: MenuNode[]; onChange: (list: MenuNode[]) => void; warnings?: TargetWarnings; originals?: Record<string, string>;
  onExpandPages?: (i: number) => void; emptyText?: ReactNode;
}) {
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [drag, setDrag] = useState<{ from: number; to: number; depth: number } | null>(null);
  const ul = useRef<HTMLUListElement>(null);

  function target(e: React.DragEvent): { to: number; depth: number } {
    const rows = Array.from(ul.current?.querySelectorAll<HTMLElement>("li.menu-item") ?? []);
    let to = rows.length;
    for (let k = 0; k < rows.length; k++) {
      const r = rows[k]!.getBoundingClientRect();
      if (e.clientY < r.top + r.height / 2) { to = k; break; }
    }
    const left = ul.current?.getBoundingClientRect().left ?? 0;
    const want = Math.round((e.clientX - left - 20) / INDENT);
    return { to, depth: Math.max(0, Math.min(MAX_DEPTH, want)) };
  }

  if (list.length === 0) {
    return <div className="menu-empty">{emptyText ?? <p>Add menu items from the column on the left.</p>}</div>;
  }
  const toggle = (uid: string) => { const s = new Set(open); if (s.has(uid)) s.delete(uid); else s.add(uid); setOpen(s); };

  return (
    <ul className="menu menu-structure" ref={ul}
      onDragOver={(e) => { if (!drag) return; e.preventDefault(); const t = target(e); if (t.to !== drag.to || t.depth !== drag.depth) setDrag({ ...drag, ...t }); }}
      onDrop={(e) => { if (!drag) return; e.preventDefault(); onChange(moveBlock(list, drag.from, drag.to, drag.depth)); setDrag(null); }}>
      {list.map((n, i) => {
        const warn = n.kind === "link" && n.type !== "custom" ? warnings[targetKey(n)] : undefined;
        const isOpen = open.has(n.uid);
        return (
          <li key={n.uid} className={`menu-item menu-item-depth-${n.depth} ${isOpen ? "menu-item-edit-active" : ""} ${drag?.from === i ? "dragging" : ""}`}
            style={{ marginLeft: n.depth * INDENT }}>
            {drag && drag.to === i && drag.from !== i && <div className="menu-drop-line" style={{ marginLeft: (drag.depth - n.depth) * INDENT }} />}
            <div className="menu-item-bar" draggable
              onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", n.uid); setDrag({ from: i, to: i, depth: n.depth }); }}
              onDragEnd={() => setDrag(null)}>
              <span className="menu-item-handle" aria-hidden>⋮⋮</span>
              <span className="item-title">
                <span className="menu-item-title">{labelOf(n)}</span>
                {n.depth > 0 && <span className="is-submenu"> sub item</span>}
              </span>
              <span className="item-controls">
                {warn && <span className={`item-warning ${warn === "Deleted" ? "is-gone" : ""}`} title="This link is hidden on the site until its target is published.">{warn}</span>}
                <span className="item-type">{typeTag(n)}</span>
                <button type="button" className="item-edit" aria-expanded={isOpen} onClick={() => toggle(n.uid)}>
                  <span className="screen-reader-text">{isOpen ? "Close" : "Edit"} {labelOf(n)}</span>
                  <span aria-hidden>{isOpen ? "▲" : "▼"}</span>
                </button>
              </span>
            </div>
            {isOpen && <ItemSettings n={n} i={i} list={list} original={n.kind === "link" ? originals[targetKey(n)] : undefined} onChange={onChange} onExpandPages={onExpandPages} />}
          </li>
        );
      })}
      {drag && drag.to === list.length && <li className="menu-drop-line" style={{ marginLeft: drag.depth * INDENT }} />}
    </ul>
  );
}

/** One accordion section of "Add menu items": Most Recent / View All / Search, checkboxes, Add to Menu. */
export function ItemPicker({ id, recent, all, results, search, onSearch, onAdd, recentLabel = "Most Recent", extra }: {
  id: string; recent: PickOption[]; all: PickOption[]; results: PickOption[]; search: string; onSearch: (q: string) => void;
  onAdd: (picked: PickOption[], extraChecked: boolean) => void; recentLabel?: string; extra?: string;
}) {
  const [tab, setTab] = useState<"recent" | "all" | "search">("recent");
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [extraOn, setExtraOn] = useState(false);
  const shown = tab === "recent" ? recent : tab === "all" ? all : results;
  const pool = new Map([...recent, ...all, ...results].map((o) => [o.id, o]));
  const toggle = (oid: number, on: boolean) => { const s = new Set(checked); if (on) s.add(oid); else s.delete(oid); setChecked(s); };
  return (
    <div className="posttypediv" id={`posttype-${id}`}>
      <ul className="posttype-tabs add-menu-item-tabs" role="tablist">
        {(["recent", "all", "search"] as const).map((t) => (
          <li key={t} className={tab === t ? "tabs" : ""}>
            <button type="button" role="tab" aria-selected={tab === t} className="nav-tab-link" onClick={() => setTab(t)}>
              {t === "recent" ? recentLabel : t === "all" ? "View All" : "Search"}
            </button>
          </li>
        ))}
      </ul>
      <div className="tabs-panel">
        {tab === "search" && (
          <p className="quick-search-wrap">
            <label className="screen-reader-text" htmlFor={`quick-search-${id}`}>Search</label>
            <input type="search" id={`quick-search-${id}`} className="quick-search" value={search} onChange={(e) => onSearch(e.target.value)} />
          </p>
        )}
        {tab === "all" && extra && (
          <ul className="categorychecklist"><li><label><input type="checkbox" checked={extraOn} onChange={(e) => setExtraOn(e.target.checked)} /> {extra}</label></li></ul>
        )}
        {shown.length === 0 ? (
          <p className="no-items">{tab === "search" ? (search ? "No results found." : "Type to search.") : "No items."}</p>
        ) : (
          <ul className="categorychecklist">
            {shown.map((o) => (
              <li key={o.id} style={{ marginLeft: (o.depth ?? 0) * 18 }}>
                <label><input type="checkbox" checked={checked.has(o.id)} onChange={(e) => toggle(o.id, e.target.checked)} /> {o.title || "(no title)"}</label>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="button-controls">
        <span className="list-controls">
          <button type="button" className="button-link select-all" onClick={() => setChecked(new Set(shown.map((o) => o.id)))}>Select All</button>
        </span>
        <span className="add-to-menu">
          <button type="button" className="button submit-add-to-menu right" disabled={checked.size === 0 && !extraOn}
            onClick={() => { onAdd([...checked].map((c) => pool.get(c)!).filter(Boolean), extraOn); setChecked(new Set()); setExtraOn(false); }}>
            Add to Menu
          </button>
        </span>
      </p>
    </div>
  );
}

/** Custom Links: URL and Link Text. */
export function CustomLinkForm({ onAdd }: { onAdd: (url: string, text: string) => void }) {
  const [url, setUrl] = useState("https://");
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="customlinkdiv" id="customlinkdiv">
      <p id="menu-item-url-wrap">
        <label htmlFor="custom-menu-item-url">URL</label>{" "}
        <input id="custom-menu-item-url" type="text" className="code menu-item-textbox" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} />
      </p>
      <p id="menu-item-name-wrap">
        <label htmlFor="custom-menu-item-name">Link Text</label>{" "}
        <input id="custom-menu-item-name" type="text" className="regular-text menu-item-textbox" value={text} onChange={(e) => setText(e.target.value)} />
      </p>
      {error && <p className="error" role="alert">{error}</p>}
      <p className="button-controls">
        <span className="add-to-menu">
          <button type="button" className="button submit-add-to-menu right" onClick={() => {
            const u = url.trim();
            if (!u || u === "https://" || u === "http://") { setError("Enter a URL."); return; }
            if (!text.trim()) { setError("Enter the link text."); return; }
            setError(null);
            onAdd(u, text.trim());
            setUrl("https://"); setText("");
          }}>Add to Menu</button>
        </span>
      </p>
    </div>
  );
}

/** The accordion around the sections. */
export function Accordion({ sections }: { sections: { id: string; title: string; body: ReactNode }[] }) {
  const [open, setOpen] = useState(sections[0]?.id ?? "");
  return (
    <div className="accordion-container" id="side-sortables">
      <ul className="outer-border">
        {sections.map((s) => (
          <li key={s.id} className={`control-section accordion-section ${open === s.id ? "open" : ""}`}>
            <h3 className="accordion-section-title">
              <button type="button" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? "" : s.id)}>{s.title}</button>
            </h3>
            {open === s.id && <div className="accordion-section-content">{s.body}</div>}
          </li>
        ))}
      </ul>
    </div>
  );
}
