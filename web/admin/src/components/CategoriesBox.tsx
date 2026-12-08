// The editor's Categories box: "All Categories" / "Most Used" tabs and "+ Add New Category".
import { useState } from "react";
import { CategoryChecklist, type CategoryItem } from "./CategoryChecklist";
import { treeOrder } from "../lib/wp";

export function CategoriesBox({ items, checked, onChange, onAdd }: {
  items: readonly CategoryItem[];
  checked: Set<number>;
  onChange: (next: Set<number>) => void;
  /** Adds (or finds) a category; resolves to its id, or an error message. */
  onAdd: (name: string, parentId: number) => Promise<{ id?: number; error?: string }>;
}) {
  const [tab, setTab] = useState<"all" | "pop">("all");
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [parent, setParent] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const toggle = (id: number, on: boolean) => {
    const next = new Set(checked);
    if (on) next.add(id); else next.delete(id);
    onChange(next);
  };
  const popular = [...items].sort((a, b) => (b.posts ?? 0) - (a.posts ?? 0)).slice(0, 10);

  async function add() {
    const names = name.split(",").map((s) => s.trim()).filter(Boolean);
    if (names.length === 0) return;
    setBusy(true);
    setError(null);
    const next = new Set(checked);
    for (const n of names) {
      const r = await onAdd(n, parent);
      if (r.error) { setError(r.error); break; }
      if (r.id) next.add(r.id);
    }
    onChange(next);
    setBusy(false);
    setName("");
  }

  return (
    <div id="taxonomy-category" className="categorydiv">
      <ul className="category-tabs" role="tablist">
        <li className={tab === "all" ? "tabs" : ""}><button type="button" role="tab" aria-selected={tab === "all"} className="linkbutton" onClick={() => setTab("all")}>All Categories</button></li>
        <li className={tab === "pop" ? "tabs" : ""}><button type="button" role="tab" aria-selected={tab === "pop"} className="linkbutton" onClick={() => setTab("pop")}>Most Used</button></li>
      </ul>
      <div className="tabs-panel">
        {tab === "all" ? (
          <CategoryChecklist items={items} checked={checked} onChange={toggle} />
        ) : (
          <ul className="categorychecklist">
            {popular.map((c) => (
              <li key={c.id}><label className="selectit"><input type="checkbox" checked={checked.has(Number(c.id))} onChange={(e) => toggle(Number(c.id), e.target.checked)} /> {c.name}</label></li>
            ))}
          </ul>
        )}
      </div>
      <div id="category-adder" className="wp-hidden-children">
        <button type="button" className="linkbutton taxonomy-add-new" aria-expanded={adding} onClick={() => setAdding(!adding)}>+ Add New Category</button>
        {adding && (
          <p className="category-add wp-hidden-child">
            <label className="screen-reader-text" htmlFor="newcategory">Add New Category</label>
            <input type="text" id="newcategory" className="form-required" placeholder="New Category Name" value={name}
              onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void add(); } }} />
            <label className="screen-reader-text" htmlFor="newcategory_parent">Parent Category:</label>
            <select id="newcategory_parent" value={parent} onChange={(e) => setParent(Number(e.target.value))}>
              <option value={0}>— Parent Category —</option>
              {treeOrder(items, (c) => c.parent_id ?? 0).map(({ item, depth }) => (
                <option key={item.id} value={Number(item.id)}>{"   ".repeat(depth)}{item.name}</option>
              ))}
            </select>
            <button type="button" className="button category-add-submit" disabled={busy} onClick={() => void add()}>Add New Category</button>
            {error && <span className="form-invalid-text" role="alert">{error}</span>}
          </p>
        )}
      </div>
    </div>
  );
}
