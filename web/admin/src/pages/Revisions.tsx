// Compare Revisions (chunk 08, notes/compare-screen.md): /revisions/:id and
// /revisions/:id?from=<id>. The diff is made in the browser from rows the page already has.
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { observer, useCollection, useRecord } from "@vantage-ui/client/react";
import { useDb } from "../db";
import { refresh, runAction } from "../lib/run";
import { Notice } from "../components/Notice";
import { CompareView, type CompareEntry, type RevisionItem } from "../components/Revisions";
import type { Me } from "../auth";

const BASE: Record<string, string> = { post: "/posts", page: "/pages" };

export const Revisions = observer(({ me }: { me: Me }) => {
  const db = useDb();
  const navigate = useNavigate();
  const { id = "" } = useParams();
  const [params] = useSearchParams();
  const fromParam = params.get("from");
  const [compareTwo, setCompareTwo] = useState(Boolean(fromParam));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => { document.title = "Revisions"; }, []);
  useEffect(() => { const t = setInterval(() => setNowMs(Date.now()), 30_000); return () => clearInterval(t); }, []);

  const revRef = useMemo(() => db.revisions.ref(id), [db, id]);
  const { value: rev, status } = useRecord(revRef);
  const parentId = rev?.post_parent ?? -1;
  const all = useCollection(db.revisions.where({ post_parent: parentId })).items as unknown as RevisionItem[];
  const postRef = useMemo(() => db.post_edit.ref(String(parentId)), [db, parentId]);
  const { value: post } = useRecord(postRef);
  const lock = useCollection(db.post_locks.where({ ID: parentId })).items[0];

  if (status === "missing" || status === "error") {
    return <div className="wrap"><div className="wp-die-message">Sorry, you are not allowed to access this page.</div></div>;
  }
  if (!rev || all.length === 0) return <div className="wrap"><h1>Compare Revisions</h1><p>Loading…</p></div>;

  const entries: CompareEntry[] = [...all].sort((a, b) => (a.post_date ?? "").localeCompare(b.post_date ?? "") || Number(a.id) - Number(b.id));
  if (entries.length === 1 && post) {
    entries.push({
      id: `post-${parentId}`, isPost: true, post_author: post.post_author ?? null, author_name: post.last_editor || null,
      post_title: post.post_title ?? "", post_content: post.post_content ?? "", post_excerpt: post.post_excerpt ?? "",
      post_date: post.post_modified ?? "", post_modified: post.post_modified ?? "", post_modified_gmt: post.post_modified_gmt ?? "",
      is_autosave: 0, is_current: 1,
    });
  }
  const toIndex = Math.max(0, entries.findIndex((e) => e.id === id));
  const fromFound = fromParam ? entries.findIndex((e) => e.id === fromParam) : -1;
  const fromIndex = compareTwo && fromFound >= 0 && fromFound < toIndex ? fromFound : toIndex - 1;
  const to = entries[toIndex]!;
  const type = rev.parent_type ?? "post";
  const base = BASE[type] ?? "/posts";
  const editUrl = `${base}/${parentId}/edit`;
  const lockedByOther = lock && lock.lock_user !== me.userId ? lock.lock_name ?? "Someone" : null;

  const go = (from: number, toI: number, two = compareTwo) => {
    const target = entries[toI];
    if (!target || target.isPost) return;
    const f = entries[from];
    navigate(`/revisions/${target.id}${two && f && !f.isPost ? `?from=${f.id}` : ""}`, { replace: true });
  };

  async function restore() {
    setBusy(true);
    setError(null);
    const r = await runAction<{ post_id: number; post_type: string; restored_from: string }>(db, "revision_restore", { revision_id: Number(to.id) });
    setBusy(false);
    if (!r.ok) { setError(r.message); return; }
    await refresh(db);
    navigate(`${BASE[r.value.post_type] ?? "/posts"}/${r.value.post_id}/edit`, { state: { restoredFrom: r.value.restored_from } });
  }

  return (
    <div className="wrap revisions-wrap">
      <h1 className="long-header">
        Compare Revisions of “<Link to={editUrl}>{rev.parent_title || "(no title)"}</Link>”
      </h1>
      <Link to={editUrl} className="revisions-back">← Go to editor</Link>
      {error && <Notice kind="error" onDismiss={() => setError(null)}>{error}</Notice>}
      <CompareView entries={entries} fromIndex={fromIndex} toIndex={toIndex} compareTwo={compareTwo} nowMs={nowMs}
        onCompareTwo={(on) => { setCompareTwo(on); go(Math.max(0, toIndex - 1), toIndex, on); }}
        onChange={(f, t) => go(f, t)}
        restore={{
          label: to.is_autosave ? "Restore This Autosave" : "Restore This Revision",
          disabled: Boolean(to.is_current) || Boolean(to.isPost) || Boolean(lockedByOther),
          title: lockedByOther ? `${lockedByOther} is currently editing this ${type === "page" ? "page" : "post"}.` : undefined,
          busy, onClick: () => void restore(),
        }} />
    </div>
  );
});
