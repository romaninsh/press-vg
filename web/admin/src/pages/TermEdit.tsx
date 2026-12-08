// Edit Category / Edit Tag (term.php).
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { observer, useCollection, useRecord } from "@vantage-ui/client/react";
import { useDb } from "../db";
import { refresh, runAction } from "../lib/run";
import { Notice, type NoticeData } from "../components/Notice";
import { EditTermForm, TAX_WORDS, type Taxonomy, type TermRow } from "../components/Terms";

export const TermEdit = observer(({ taxonomy }: { taxonomy: Taxonomy }) => {
  const db = useDb();
  const w = TAX_WORDS[taxonomy];
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const coll = (taxonomy === "category" ? db.categories : db.tags) as unknown as typeof db.categories;
  const ref = useMemo(() => coll.ref(id), [coll, id]);
  const { value, status, error } = useRecord(ref);
  const parents = useCollection(db.categories.where({})).items as unknown as TermRow[];
  const site = useCollection(db.site.where({})).items[0];
  const [notice, setNotice] = useState<NoticeData | null>(null);
  const [saved, setSaved] = useState(false);
  const [version, setVersion] = useState(0);

  if (status === "error") return <div className="wrap"><Notice kind="error">{error}</Notice></div>;
  if (status === "missing") return <div className="wrap"><Notice kind="error">You attempted to edit an item that does not exist. Perhaps it was deleted?</Notice></div>;
  if (!value) return <div className="wrap"><p>Loading…</p></div>;
  const term = value as unknown as TermRow;
  const isDefault = taxonomy === "category" && Number(term.id) === site?.default_category;

  return (
    <div className="wrap">
      <h1>Edit {w.one}</h1>
      {notice && (
        <Notice kind={notice.kind} onDismiss={() => setNotice(null)}>
          {notice.text}{saved && <> <Link to={w.base}>← Go to {w.many}</Link></>}
        </Notice>
      )}
      <EditTermForm key={version} taxonomy={taxonomy} term={term} parents={parents} isDefault={isDefault}
        onSubmit={async (v) => {
          const r = await runAction(db, "term_update", {
            id: Number(term.id), name: v.name, slug: v.slug, description: v.description,
            ...(taxonomy === "category" ? { parent_id: v.parent_id } : {}),
          });
          if (!r.ok) { setSaved(false); setNotice({ kind: "error", text: `${w.one} not updated. ${r.message}` }); return r.message; }
          await refresh(db);
          setSaved(true);
          setVersion(version + 1);
          setNotice({ kind: "success", text: `${w.one} updated.` });
          return null;
        }}
        onDelete={async () => {
          if (!window.confirm("You are about to permanently delete these items from your site.\nThis action cannot be undone.\n 'Cancel' to stop, 'OK' to delete.")) return;
          const r = await runAction(db, "term_delete", { ids: String(term.id) });
          if (!r.ok) { setNotice({ kind: "error", text: r.message }); return; }
          await refresh(db);
          navigate(w.base, { state: { notice: `${w.one} deleted.` } });
        }} />
    </div>
  );
});
