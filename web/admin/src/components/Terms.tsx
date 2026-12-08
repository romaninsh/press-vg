// Categories and Tags: the add form, the list table with Quick Edit, and the edit form.
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { treeOrder } from "../lib/wp";

export type Taxonomy = "category" | "post_tag";

export interface TermRow {
  id: string;
  term_id: number | null;
  name: string | null;
  slug: string | null;
  description: string | null;
  posts: number | null;
  parent_id?: number | null;
}

export const TAX_WORDS: Record<Taxonomy, { one: string; many: string; base: string; lower: string; lowerMany: string }> = {
  category: { one: "Category", many: "Categories", base: "/categories", lower: "category", lowerMany: "categories" },
  post_tag: { one: "Tag", many: "Tags", base: "/tags", lower: "tag", lowerMany: "tags" },
};

export interface TermValues { name: string; slug: string; parent_id: number; description: string }

export function ParentSelect({ id, items, value, onChange, exclude }: {
  id: string; items: TermRow[]; value: number; onChange: (v: number) => void; exclude?: number;
}) {
  // A term can't move under itself or one of its descendants: leave those out.
  const blocked = new Set<number>();
  if (exclude) {
    blocked.add(exclude);
    let grew = true;
    while (grew) {
      grew = false;
      for (const t of items) {
        const id = Number(t.id);
        if (!blocked.has(id) && t.parent_id && blocked.has(t.parent_id)) { blocked.add(id); grew = true; }
      }
    }
  }
  return (
    <select id={id} className="postform" value={value} onChange={(e) => onChange(Number(e.target.value))}>
      <option value={0}>None</option>
      {treeOrder(items, (t) => t.parent_id ?? 0).filter(({ item }) => !blocked.has(Number(item.id))).map(({ item, depth }) => (
        <option key={item.id} value={Number(item.id)}>{"   ".repeat(depth)}{item.name}</option>
      ))}
    </select>
  );
}

export function AddTermForm({ taxonomy, parents, onSubmit }: {
  taxonomy: Taxonomy; parents: TermRow[]; onSubmit: (v: TermValues) => Promise<string | null>;
}) {
  const w = TAX_WORDS[taxonomy];
  const empty: TermValues = { name: "", slug: "", parent_id: 0, description: "" };
  const [v, setV] = useState(empty);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const err = await onSubmit(v);
    setBusy(false);
    setError(err);
    if (!err) setV(empty);
  }

  return (
    <div className="form-wrap">
      <h2>Add {w.one}</h2>
      {error && <div className="notice notice-error"><p role="alert">{error}</p></div>}
      <form id="addtag" className="validate" onSubmit={submit}>
        <div className="form-field form-required term-name-wrap">
          <label htmlFor="tag-name">Name</label>
          <input id="tag-name" type="text" size={40} value={v.name} aria-required onChange={(e) => setV({ ...v, name: e.target.value })} />
          <p>The name is how it appears on your site.</p>
        </div>
        <div className="form-field term-slug-wrap">
          <label htmlFor="tag-slug">Slug</label>
          <input id="tag-slug" type="text" size={40} value={v.slug} onChange={(e) => setV({ ...v, slug: e.target.value })} />
          <p>The “slug” is the URL-friendly version of the name. It is usually all lowercase and contains only letters, numbers, and hyphens.</p>
        </div>
        {taxonomy === "category" && (
          <div className="form-field term-parent-wrap">
            <label htmlFor="parent">Parent Category</label>
            <ParentSelect id="parent" items={parents} value={v.parent_id} onChange={(p) => setV({ ...v, parent_id: p })} />
            <p>Categories, unlike tags, can have a hierarchy. You might have a Jazz category, and under that have children categories for Bebop and Big Band. Totally optional.</p>
          </div>
        )}
        <div className="form-field term-description-wrap">
          <label htmlFor="tag-description">Description</label>
          <textarea id="tag-description" rows={5} cols={40} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
          <p>The description is not prominent by default; however, some themes may show it.</p>
        </div>
        <p className="submit">
          <button type="submit" className="button button-primary" disabled={busy}>Add {w.one}</button>
          {busy && <span className="spinner is-active" />}
        </p>
      </form>
    </div>
  );
}

export function TermQuickEdit({ taxonomy, term, colSpan, onCancel, onSubmit }: {
  taxonomy: Taxonomy; term: TermRow; colSpan: number; onCancel: () => void;
  onSubmit: (name: string, slug: string) => Promise<string | null>;
}) {
  const [name, setName] = useState(term.name ?? "");
  const [slug, setSlug] = useState(term.slug ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <tr className="inline-edit-row quick-edit-row">
      <td colSpan={colSpan} className="colspanchange">
        <div className="inline-edit-wrapper">
          <fieldset>
            <legend className="inline-edit-legend">Quick Edit</legend>
            <div className="inline-edit-col">
              <label><span className="title">Name</span><span className="input-text-wrap"><input type="text" value={name} onChange={(e) => setName(e.target.value)} /></span></label>
              <label><span className="title">Slug</span><span className="input-text-wrap"><input type="text" value={slug} onChange={(e) => setSlug(e.target.value)} /></span></label>
            </div>
          </fieldset>
          <div className="inline-edit-save submit">
            <button type="button" className="button button-primary save" disabled={busy} onClick={async () => {
              setBusy(true);
              const err = await onSubmit(name, slug);
              setBusy(false);
              setError(err);
            }}>Update {TAX_WORDS[taxonomy].one}</button>{" "}
            <button type="button" className="button cancel" onClick={onCancel}>Cancel</button>
            {busy && <span className="spinner is-active" />}
            {error && <div className="notice notice-error notice-alt inline"><p className="error" role="alert">{error}</p></div>}
          </div>
        </div>
      </td>
    </tr>
  );
}

export interface TermTableProps {
  taxonomy: Taxonomy;
  rows: { term: TermRow; depth: number }[];
  hidden: string[];
  defaultTermId: number | null;   // term_taxonomy id of the default category
  selected: Set<string>;
  onSelect: (next: Set<string>) => void;
  quickEditId: string | null;
  onQuickEdit: (id: string | null) => void;
  onQuickSave: (term: TermRow, name: string, slug: string) => Promise<string | null>;
  onDelete: (term: TermRow) => void;
  sort: { by: string; order: "asc" | "desc" } | null;
  onSort: (by: string) => void;
  viewUrl: (term: TermRow) => string | null;
  loading?: boolean;
  error?: string | null;
}

export function TermTable(p: TermTableProps) {
  const w = TAX_WORDS[p.taxonomy];
  const cols = [
    { id: "description", label: "Description" },
    { id: "slug", label: "Slug" },
    { id: "posts", label: "Count" },
  ].filter((c) => !p.hidden.includes(c.id));
  const colSpan = 2 + cols.length;
  const selectable = p.rows.filter(({ term }) => Number(term.id) !== p.defaultTermId);
  const allChecked = selectable.length > 0 && selectable.every(({ term }) => p.selected.has(term.id));

  const th = (id: string, label: string) => {
    const active = p.sort?.by === id;
    return (
      <th key={id} scope="col" className={`manage-column column-${id} ${active ? `sorted ${p.sort!.order}` : "sortable"}`}
        aria-sort={active ? (p.sort!.order === "asc" ? "ascending" : "descending") : undefined}>
        <button type="button" className="sort-link" onClick={() => p.onSort(id)}>
          <span>{label}</span>
          <span className="sorting-indicators" aria-hidden>
            <span className={`sorting-indicator asc ${active && p.sort!.order === "asc" ? "on" : ""}`}>▲</span>
            <span className={`sorting-indicator desc ${active && p.sort!.order === "desc" ? "on" : ""}`}>▼</span>
          </span>
        </button>
      </th>
    );
  };
  const header = (
    <tr>
      <td className="manage-column column-cb check-column">
        <input type="checkbox" aria-label="Select All" checked={allChecked}
          onChange={(e) => p.onSelect(e.target.checked ? new Set(selectable.map(({ term }) => term.id)) : new Set())} />
      </td>
      {th("name", "Name")}
      {cols.map((c) => th(c.id, c.label))}
    </tr>
  );

  return (
    <table className="wp-list-table widefat fixed striped table-view-list tags">
      <thead>{header}</thead>
      <tbody id="the-list">
        {p.error ? <tr className="no-items"><td colSpan={colSpan} role="alert">{p.error}</td></tr>
          : p.loading && p.rows.length === 0 ? <tr className="no-items"><td colSpan={colSpan}>Loading…</td></tr>
          : p.rows.length === 0 ? <tr className="no-items"><td colSpan={colSpan}>No {w.lowerMany} found.</td></tr>
          : p.rows.map(({ term, depth }) => {
            if (p.quickEditId === term.id) {
              return <TermQuickEdit key={term.id} taxonomy={p.taxonomy} term={term} colSpan={colSpan}
                onCancel={() => p.onQuickEdit(null)} onSubmit={(n, s) => p.onQuickSave(term, n, s)} />;
            }
            const isDefault = Number(term.id) === p.defaultTermId;
            const view = p.viewUrl(term);
            const countTo = p.taxonomy === "category" ? `/posts?cat=${term.id}` : `/posts?tag=${term.id}`;
            return (
              <tr key={term.id} id={`tag-${term.term_id}`} className={p.selected.has(term.id) ? "is-checked" : ""}>
                <th scope="row" className="check-column">
                  {!isDefault && <input type="checkbox" aria-label={`Select ${term.name}`} checked={p.selected.has(term.id)}
                    onChange={(e) => { const n = new Set(p.selected); if (e.target.checked) n.add(term.id); else n.delete(term.id); p.onSelect(n); }} />}
                </th>
                <td className="name column-name has-row-actions column-primary">
                  <strong>{"— ".repeat(depth)}<Link className="row-title" to={`${w.base}/${term.id}/edit`}>{term.name}</Link></strong>
                  <div className="row-actions">
                    <span className="edit"><Link to={`${w.base}/${term.id}/edit`}>Edit</Link> | </span>
                    <span className="inline hide-if-no-js"><button type="button" className="linkbutton" onClick={() => p.onQuickEdit(term.id)}>Quick&nbsp;Edit</button>{!isDefault || view ? " | " : ""}</span>
                    {!isDefault && <span className="delete"><button type="button" className="linkbutton submitdelete" onClick={() => p.onDelete(term)}>Delete</button>{view ? " | " : ""}</span>}
                    {view ? <span className="view"><a href={view} target="_blank" rel="noreferrer">View</a></span>
                      : <span className="view"><span className="linkbutton is-placeholder" title="The public site is not set up yet">View</span></span>}
                  </div>
                </td>
                {cols.map((c) => c.id === "description" ? (
                  <td key={c.id} className="description column-description">{term.description ? term.description : <span aria-hidden>—</span>}</td>
                ) : c.id === "slug" ? (
                  <td key={c.id} className="slug column-slug">{term.slug}</td>
                ) : (
                  <td key={c.id} className="posts column-posts"><Link to={countTo}>{term.posts ?? 0}</Link></td>
                ))}
              </tr>
            );
          })}
      </tbody>
      <tfoot>{header}</tfoot>
    </table>
  );
}

export function EditTermForm({ taxonomy, term, parents, isDefault, onSubmit, onDelete }: {
  taxonomy: Taxonomy; term: TermRow; parents: TermRow[]; isDefault: boolean;
  onSubmit: (v: TermValues) => Promise<string | null>; onDelete: () => void;
}) {
  const w = TAX_WORDS[taxonomy];
  const [v, setV] = useState<TermValues>({
    name: term.name ?? "", slug: term.slug ?? "", parent_id: term.parent_id ?? 0, description: term.description ?? "",
  });
  const [busy, setBusy] = useState(false);
  return (
    <form id="edittag" className="validate" onSubmit={async (e) => { e.preventDefault(); setBusy(true); await onSubmit(v); setBusy(false); }}>
      <table className="form-table" role="presentation">
        <tbody>
          <tr className="form-field form-required term-name-wrap">
            <th scope="row"><label htmlFor="name">Name</label></th>
            <td><input id="name" type="text" size={40} value={v.name} aria-required onChange={(e) => setV({ ...v, name: e.target.value })} />
              <p className="description">The name is how it appears on your site.</p></td>
          </tr>
          <tr className="form-field term-slug-wrap">
            <th scope="row"><label htmlFor="slug">Slug</label></th>
            <td><input id="slug" type="text" size={40} value={v.slug} onChange={(e) => setV({ ...v, slug: e.target.value })} />
              <p className="description">The “slug” is the URL-friendly version of the name. It is usually all lowercase and contains only letters, numbers, and hyphens.</p></td>
          </tr>
          {taxonomy === "category" && (
            <tr className="form-field term-parent-wrap">
              <th scope="row"><label htmlFor="parent">Parent Category</label></th>
              <td><ParentSelect id="parent" items={parents} value={v.parent_id} exclude={Number(term.id)} onChange={(x) => setV({ ...v, parent_id: x })} />
                <p className="description">Categories, unlike tags, can have a hierarchy. You might have a Jazz category, and under that have children categories for Bebop and Big Band. Totally optional.</p></td>
            </tr>
          )}
          <tr className="form-field term-description-wrap">
            <th scope="row"><label htmlFor="description">Description</label></th>
            <td><textarea id="description" rows={5} cols={50} className="large-text" value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
              <p className="description">The description is not prominent by default; however, some themes may show it.</p></td>
          </tr>
        </tbody>
      </table>
      <div className="edit-tag-actions">
        <button type="submit" className="button button-primary" disabled={busy}>Update</button>
        {!isDefault && <span id="delete-link"> <button type="button" className="linkbutton delete submitdelete" onClick={onDelete}>Delete</button></span>}
        {busy && <span className="spinner is-active" />}
      </div>
      <p className="screen-reader-text">{w.one}</p>
    </form>
  );
}
