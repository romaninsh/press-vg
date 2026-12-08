// "Attach to existing content" (the library list's Attach): search posts and pages, pick one,
// Select. Chunk 03 notes/library.md.
import { useState, type FormEvent } from "react";
import { observer, useWindow } from "@vantage-ui/client/react";
import { useDb } from "../db";
import { listDate } from "../lib/wp";

export interface AttachTarget { id: string; post_title?: string | null; post_type?: string | null; post_status?: string | null; post_date?: string | null }

const STATUS: Record<string, string> = { publish: "Published", draft: "Draft", pending: "Pending", private: "Private", future: "Scheduled" };

/** The dialog's table (no data access): the gallery shows it too. */
export function AttachChoices({ rows, value, onChange, loading }: { rows: AttachTarget[]; value: string; onChange: (id: string) => void; loading?: boolean }) {
  if (loading && rows.length === 0) return <p>Loading…</p>;
  if (rows.length === 0) return <p className="no-items">No items found.</p>;
  return (
    <table className="widefat">
      <thead><tr><th className="found-radio"><span className="screen-reader-text">Select</span></th><th>Title</th><th className="no-break">Type</th><th className="no-break">Date</th><th className="no-break">Status</th></tr></thead>
      <tbody>
        {rows.map((p, i) => (
          <tr key={p.id} className={`found-posts ${i % 2 ? "" : "alternate"}`}>
            <td className="found-radio"><input type="radio" id={`found-${p.id}`} name="found_post_id" value={p.id} checked={value === p.id} onChange={() => onChange(p.id)} /></td>
            <td><label htmlFor={`found-${p.id}`}>{p.post_title || "(no title)"}</label></td>
            <td className="no-break">{p.post_type === "page" ? "Page" : "Post"}</td>
            <td className="no-break">{p.post_status === "future" || p.post_status === "publish" ? listDate(p.post_date).split(" at ")[0] : "—"}</td>
            <td className="no-break">{STATUS[p.post_status ?? ""] ?? p.post_status}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export const AttachDialog = observer(({ onClose, onSelect, busy, error }: { onClose: () => void; onSelect: (postId: number) => void; busy?: boolean; error?: string | null }) => {
  const db = useDb();
  const [draft, setDraft] = useState("");
  const [q, setQ] = useState("");
  const [value, setValue] = useState("");
  const coll = db.attach_targets.where(q ? { haystack: { like: q } } : {}).sort("post_date", "desc");
  const page = useWindow(coll, 0, 50);
  const rows = (page.items as (AttachTarget | undefined)[]).filter((r): r is AttachTarget => Boolean(r));
  return (
    <div className="media-modal-backdrop" role="presentation" onClick={onClose}>
      <div id="find-posts" className="find-box" role="dialog" aria-modal="true" aria-labelledby="find-posts-head" onClick={(e) => e.stopPropagation()}>
        <div id="find-posts-head" className="find-box-head">
          Attach to existing content
          <button type="button" id="find-posts-close" onClick={onClose} aria-label="Close media attachment panel">×</button>
        </div>
        <div className="find-box-inside">
          <form className="find-box-search" onSubmit={(e: FormEvent) => { e.preventDefault(); setQ(draft.trim()); }}>
            <label className="screen-reader-text" htmlFor="find-posts-input">Search</label>
            <input type="text" id="find-posts-input" value={draft} onChange={(e) => setDraft(e.target.value)} />{" "}
            <button type="submit" className="button">Search</button>
          </form>
          <div id="find-posts-response"><AttachChoices rows={rows} value={value} onChange={setValue} loading={!page.settled} /></div>
          {error && <p className="error" role="alert">{error}</p>}
        </div>
        <div className="find-box-buttons">
          <button type="button" className="button button-primary alignright" disabled={!value || busy} onClick={() => onSelect(Number(value))}>Select</button>
        </div>
      </div>
    </div>
  );
});
