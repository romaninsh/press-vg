// Categories and Tags screens (edit-tags.php): add form on the left, the list on the right.
import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router";
import { observer, useCollection } from "@vantage-ui/client/react";
import { useDb } from "../db";
import { refresh, runAction } from "../lib/run";
import { useSettings } from "../lib/settings";
import { treeOrder } from "../lib/wp";
import { Notice, type NoticeData } from "../components/Notice";
import { ScreenOptions } from "../components/ScreenOptions";
import { useScreenOptions } from "../hooks/useScreenOptions";
import { AddTermForm, TAX_WORDS, TermTable, type Taxonomy, type TermRow } from "../components/Terms";
import { Pagination } from "../components/Pagination";

const CONFIRM = "You are about to permanently delete these items from your site.\nThis action cannot be undone.\n 'Cancel' to stop, 'OK' to delete.";

export const TermsScreen = observer(({ taxonomy }: { taxonomy: Taxonomy }) => {
  const db = useDb();
  const w = TAX_WORDS[taxonomy];
  const settings = useSettings();
  const so = useScreenOptions(taxonomy === "category" ? "edit-category" : "edit-post_tag");
  const [params, setParams] = useSearchParams();
  const s = params.get("s") ?? "";
  const orderby = params.get("orderby") ?? "";
  const order: "asc" | "desc" = params.get("order") === "desc" ? "desc" : "asc";
  const paged = Math.max(1, Number(params.get("paged") ?? "1") || 1);
  const perPage = so.value.perPage || 20;

  const coll = (taxonomy === "category" ? db.categories : db.tags) as unknown as typeof db.categories;
  // The whole taxonomy is read once (categories are a tree, so paging happens on the tree).
  const { items, error, loadState } = useCollection(coll.where({}));
  const site = useCollection(db.site.where({})).items[0];

  const [search, setSearch] = useState(s);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulk, setBulk] = useState({ top: "-1", bottom: "-1" });
  const [notice, setNotice] = useState<NoticeData | null>(null);
  const [quick, setQuick] = useState<string | null>(null);
  useEffect(() => setSearch(s), [s]);

  const all = items as unknown as TermRow[];
  const needle = s.toLowerCase();
  let rows: { term: TermRow; depth: number }[];
  if (taxonomy === "category" && !s && !orderby) {
    rows = treeOrder(all, (t) => t.parent_id ?? 0).map(({ item, depth }) => ({ term: item, depth }));
  } else {
    const list = all.filter((t) => !needle || (t.name ?? "").toLowerCase().includes(needle) || (t.slug ?? "").includes(needle) || (t.description ?? "").toLowerCase().includes(needle));
    const key = (orderby || "name") as keyof TermRow;
    list.sort((a, b) => {
      const x = a[key] ?? "", y = b[key] ?? "";
      const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
      return order === "desc" ? -c : c;
    });
    rows = list.map((t) => ({ term: t, depth: 0 }));
  }
  const total = rows.length;
  const pageRows = rows.slice((paged - 1) * perPage, paged * perPage);

  const update = (changes: Record<string, string | null>, keepPage = false) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) { if (v === null || v === "") next.delete(k); else next.set(k, v); }
    if (!keepPage) next.delete("paged");
    setParams(next);
  };

  async function del(ids: string[], plural: boolean) {
    if (ids.length === 0) return;
    if (!window.confirm(CONFIRM)) return;
    const r = await runAction<{ deleted: number }>(db, "term_delete", { ids: ids.join(",") });
    if (!r.ok) { setNotice({ kind: "error", text: r.message }); return; }
    await refresh(db);
    setSelected(new Set());
    setNotice({ kind: "success", text: plural ? `${w.many} deleted.` : `${w.one} deleted.` });
  }

  const defaultTermId = taxonomy === "category" ? site?.default_category ?? null : null;
  const viewUrl = (t: TermRow) => settings.siteUrl
    ? `${settings.siteUrl}${taxonomy === "category" ? `/?cat=${t.term_id}` : `/?tag=${t.slug}`}` : null;

  const tablenav = (which: "top" | "bottom") => (
    <div className={`tablenav ${which}`}>
      <div className="alignleft actions bulkactions">
        <select aria-label="Select bulk action" value={bulk[which]} onChange={(e) => setBulk({ ...bulk, [which]: e.target.value })}>
          <option value="-1">Bulk actions</option>
          <option value="delete">Delete</option>
        </select>{" "}
        <button type="button" className="button action" onClick={() => {
          if (bulk[which] !== "delete") return;
          if (selected.size === 0) { setNotice({ kind: "error", text: "Please select at least one item to perform this action on." }); return; }
          void del([...selected], true);
        }}>Apply</button>
      </div>
      <Pagination total={loadState === "loading" && total === 0 ? null : total} perPage={perPage} page={paged} where={which}
        setPage={(n) => update({ paged: n > 1 ? String(n) : null }, true)} />
      <br className="clear" />
    </div>
  );

  return (
    <div className="wrap nosubsub">
      <ScreenOptions togglesTitle="Columns" toggles={[{ id: "description", label: "Description" }, { id: "slug", label: "Slug" }, { id: "posts", label: "Count" }]}
        value={so.value} perPage error={so.error}
        onToggle={(hidden) => void so.save({ hidden })} onApply={(v) => void so.save({ perPage: v.perPage })} />
      <h1 className="wp-heading-inline">{w.many}</h1>
      {s && <span className="subtitle">Search results for: <strong>{s}</strong></span>}
      <hr className="wp-header-end" />
      {notice && <Notice kind={notice.kind} onDismiss={() => setNotice(null)}>{notice.text}</Notice>}

      <form className="search-form wp-clearfix" onSubmit={(e: FormEvent) => { e.preventDefault(); update({ s: search.trim() || null }); }}>
        <p className="search-box">
          <label className="screen-reader-text" htmlFor="tag-search-input">Search {w.many}:</label>
          <input type="search" id="tag-search-input" value={search} onChange={(e) => setSearch(e.target.value)} />{" "}
          <button type="submit" className="button">Search {w.many}</button>
        </p>
      </form>

      <div id="col-container" className="wp-clearfix">
        <div id="col-left">
          <div className="col-wrap">
            <AddTermForm taxonomy={taxonomy} parents={all} onSubmit={async (v) => {
              const r = await runAction(db, "term_add", {
                taxonomy, name: v.name, ...(v.slug ? { slug: v.slug } : {}),
                ...(taxonomy === "category" && v.parent_id ? { parent_id: v.parent_id } : {}),
                ...(v.description ? { description: v.description } : {}),
              });
              if (!r.ok) { setNotice({ kind: "error", text: `${w.one} not added. ${r.message}` }); return r.message; }
              await refresh(db);
              setNotice({ kind: "success", text: `${w.one} added.` });
              return null;
            }} />
          </div>
        </div>
        <div id="col-right">
          <div className="col-wrap">
            {tablenav("top")}
            <TermTable taxonomy={taxonomy} rows={pageRows} hidden={so.value.hidden} defaultTermId={defaultTermId}
              selected={selected} onSelect={setSelected} quickEditId={quick} onQuickEdit={setQuick}
              onQuickSave={async (t, name, slug) => {
                const r = await runAction(db, "term_update", { id: Number(t.id), name, slug });
                if (!r.ok) return r.message;
                await refresh(db);
                setQuick(null);
                setNotice({ kind: "success", text: `${w.one} updated.` });
                return null;
              }}
              onDelete={(t) => void del([t.id], false)}
              sort={orderby ? { by: orderby, order } : null}
              onSort={(by) => update({ orderby: by, order: orderby === by && order === "asc" ? "desc" : "asc" })}
              viewUrl={viewUrl} loading={loadState === "loading"} error={error ?? null} />
            {tablenav("bottom")}
            {taxonomy === "category" && (
              <div className="form-wrap edit-term-notes">
                <p>Deleting a category does not delete the posts in that category. Instead, posts that were only assigned to the deleted category are set to the default category <strong>{all.find((c) => Number(c.id) === defaultTermId)?.name ?? "Uncategorized"}</strong>. The default category cannot be deleted.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});
