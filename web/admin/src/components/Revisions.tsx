// Revisions (chunk 08): the editor's Revisions box list, the Publish box line, and the
// Compare Revisions view (slider, From/To cards, Removed/Added split diff). Presentational:
// pages/Revisions.tsx and pages/PostEdit.tsx feed them rows of the `revisions` entity.
import type { ReactNode } from "react";
import { Link } from "react-router";
import { diffLines, diffWordsWithSpace } from "diff";
import { Avatar } from "./Users";
import { phpDate } from "../lib/wp";
import { timeAgo } from "../lib/wpdate";
import { normalizeWs } from "../lib/normalize";

export interface RevisionItem {
  id: string;
  post_author: number | null;
  author_name: string | null;
  post_title: string | null;
  post_content: string | null;
  post_excerpt: string | null;
  post_date: string | null;
  post_modified: string | null;
  post_modified_gmt: string | null;
  is_autosave: number | null;
  is_current: number | null;
}

/** Newest first, as wp_get_post_revisions (post_date DESC, ID DESC). */
export function newestFirst<T extends { id: string; post_date?: string | null }>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) => (b.post_date ?? "").localeCompare(a.post_date ?? "") || Number(b.id) - Number(a.id));
}

/** "Revisions: 3 Browse" in the Publish box (shown only for more than one revision). */
export function RevisionsLine({ count, latestId }: { count: number; latestId: string }) {
  return (
    <div className="misc-pub-section misc-pub-revisions">
      <span className="misc-icon" aria-hidden>↺</span> Revisions: <b>{count}</b>{" "}
      <Link className="hide-if-no-js" to={`/revisions/${latestId}`}>
        <span aria-hidden>Browse</span> <span className="screen-reader-text">Browse revisions</span>
      </Link>
    </div>
  );
}

/** The Revisions box: one line per revision, newest first. */
export function RevisionsBoxList({ items, nowMs }: { items: readonly RevisionItem[]; nowMs?: number }) {
  return (
    <ul className="post-revisions hide-if-no-js">
      {newestFirst(items).map((r) => (
        <li key={r.id} className={r.is_autosave ? "autosave" : "revision"}>
          <Avatar name={r.author_name || "?"} size={24} />{" "}
          {r.author_name || "(deleted user)"}, {timeAgo(r.post_modified_gmt, nowMs)}{" "}
          (<Link to={`/revisions/${r.id}`}>{phpDate("F j, Y @ H:i:s", r.post_modified)}</Link>)
          {r.is_autosave ? " [Autosave]" : ""}
        </li>
      ))}
    </ul>
  );
}

// --------------------------------------------------------------- the split diff

type Cell = { text: ReactNode; kind: "context" | "deleted" | "added" | "empty" };
type Row = [Cell, Cell];

function linesOf(v: string): string[] {
  const out = v.split("\n");
  if (out.length && out[out.length - 1] === "") out.pop();
  return out;
}

/** Word-level marks for a changed line pair. */
function wordMarks(from: string, to: string): [ReactNode, ReactNode] {
  const parts = diffWordsWithSpace(from, to);
  const left: ReactNode[] = [], right: ReactNode[] = [];
  parts.forEach((p, i) => {
    if (p.removed) left.push(<del key={i}>{p.value}</del>);
    else if (p.added) right.push(<ins key={i}>{p.value}</ins>);
    else { left.push(p.value); right.push(p.value); }
  });
  return [left, right];
}

/** Rows of a two-column "Removed | Added" table (wp_text_diff's split view). */
export function splitDiff(fromText: string, toText: string): Row[] {
  const a = normalizeWs(fromText), b = normalizeWs(toText);
  const parts = diffLines(a === "" ? "" : `${a}\n`, b === "" ? "" : `${b}\n`);
  const rows: Row[] = [];
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i]!;
    if (!p.added && !p.removed) {
      for (const l of linesOf(p.value)) rows.push([{ text: l, kind: "context" }, { text: l, kind: "context" }]);
      continue;
    }
    const removed = p.removed ? linesOf(p.value) : [];
    let added: string[] = p.added ? linesOf(p.value) : [];
    if (p.removed && parts[i + 1]?.added) { added = linesOf(parts[i + 1]!.value); i++; }
    const n = Math.max(removed.length, added.length);
    for (let k = 0; k < n; k++) {
      const l = removed[k], r = added[k];
      if (l !== undefined && r !== undefined) {
        const [lm, rm] = wordMarks(l, r);
        rows.push([{ text: lm, kind: "deleted" }, { text: rm, kind: "added" }]);
      } else if (l !== undefined) rows.push([{ text: l, kind: "deleted" }, { text: "", kind: "empty" }]);
      else rows.push([{ text: "", kind: "empty" }, { text: r!, kind: "added" }]);
    }
  }
  return rows;
}

function DiffTable({ rows }: { rows: Row[] }) {
  return (
    <table className="diff is-split-view">
      <thead><tr><th>Removed</th><th>Added</th></tr></thead>
      <tbody>
        {rows.map(([l, r], i) => (
          <tr key={i}>
            <td className={`diff-${l.kind}line`}>{l.text}</td>
            <td className={`diff-${r.kind}line`}>{r.text}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export interface DiffSides { post_title: string; post_content: string; post_excerpt: string }

/** One section per field that differs; Title always (wp_get_revision_ui_diff). */
export function RevisionDiff({ from, to }: { from: DiffSides | null; to: DiffSides }) {
  const f = from ?? { post_title: "", post_content: "", post_excerpt: "" };
  const fields: [keyof DiffSides, string][] = [["post_title", "Title"], ["post_content", "Content"], ["post_excerpt", "Excerpt"]];
  return (
    <div className="revisions-diff">
      {fields.map(([k, label]) => {
        const same = normalizeWs(f[k]) === normalizeWs(to[k]);
        if (same && k !== "post_title") return null;
        const rows = same
          ? [[{ text: f[k] || "(no title)", kind: "context" }, { text: to[k] || "(no title)", kind: "context" }] as Row]
          : splitDiff(f[k], to[k]);
        return (
          <div className="diff-section" key={k}>
            <h3>{label}</h3>
            <DiffTable rows={rows} />
          </div>
        );
      })}
    </div>
  );
}

// --------------------------------------------------------------- slider and cards

export interface CompareEntry extends RevisionItem { /** the post itself appended as current (one revision only) */ isPost?: boolean }

function byLine(r: CompareEntry): string {
  return r.is_current || r.isPost ? "Current Revision by" : r.is_autosave ? "Autosave by" : "Revision by";
}

export function RevisionCard({ label, r, nowMs, action }: { label: "From:" | "To:"; r: CompareEntry | null; nowMs?: number; action?: ReactNode }) {
  return (
    <div className={`diff-meta diff-meta-${label === "From:" ? "from" : "to"}`}>
      <div className="diff-title">
        <strong>{label}</strong>{" "}
        {r ? (
          <>
            <Avatar name={r.author_name || "?"} size={32} />{" "}
            <span className="byline">{byLine(r)} <span className="author-name">{r.author_name || "(deleted user)"}</span></span>
            <span className="time-ago">{timeAgo(r.post_modified_gmt, nowMs)}</span>{" "}
            <span className="date">({phpDate("j M Y @ H:i", r.post_modified)})</span>
          </>
        ) : <span className="byline">—</span>}
      </div>
      {action}
    </div>
  );
}

export interface CompareViewProps {
  entries: readonly CompareEntry[];   // oldest first
  fromIndex: number;                  // -1 = nothing (the first revision)
  toIndex: number;
  compareTwo: boolean;
  onCompareTwo: (on: boolean) => void;
  onChange: (from: number, to: number) => void;
  restore: { label: string; disabled: boolean; title?: string; busy?: boolean; onClick: () => void };
  nowMs?: number;
}

export function CompareView(p: CompareViewProps) {
  const { entries, fromIndex, toIndex } = p;
  const to = entries[toIndex] ?? null;
  const from = fromIndex >= 0 ? entries[fromIndex] ?? null : null;
  const last = entries.length - 1;
  const sides = (r: CompareEntry | null): DiffSides | null => r && { post_title: r.post_title ?? "", post_content: r.post_content ?? "", post_excerpt: r.post_excerpt ?? "" };
  const tip = (r: CompareEntry) => `${r.author_name || "(deleted user)"}, ${timeAgo(r.post_modified_gmt, p.nowMs)} (${phpDate("M j, Y @ H:i", r.post_modified)})${r.is_autosave ? " [Autosave]" : ""}`;
  const pct = (i: number) => (last <= 0 ? 100 : (i / last) * 100);
  const diff = to && <RevisionDiff from={sides(from)} to={sides(to)!} />;

  return (
    <div className="revisions">
      <div className="revisions-control-frame">
        <div className="revisions-controls">
          <div className="revision-toggle-compare-mode">
            <label><input type="checkbox" className="compare-two-revisions" checked={p.compareTwo}
              onChange={(e) => p.onCompareTwo(e.target.checked)} /> Compare any two revisions</label>
          </div>
          {!p.compareTwo && (
            <div className="revisions-buttons">
              <button type="button" className="revisions-previous button" disabled={toIndex <= 0}
                onClick={() => toIndex > 0 && p.onChange(toIndex - 2, toIndex - 1)}>Previous</button>
              <button type="button" className="revisions-next button" disabled={toIndex >= last}
                onClick={() => toIndex < last && p.onChange(toIndex, toIndex + 1)}>Next</button>
            </div>
          )}
          <div className={`wp-slider ${p.compareTwo ? "two-handles" : ""}`}>
            <div className="wp-slider-track" />
            {entries.map((r, i) => (
              <span key={r.id} className="revisions-tick" style={{ left: `${pct(i)}%` }} title={tip(r)} />
            ))}
            {p.compareTwo && (
              <input type="range" aria-label="Compare from" className="wp-slider-handle from-handle" min={0} max={last} step={1}
                value={Math.max(0, fromIndex)}
                onChange={(e) => { const v = Number(e.target.value); if (v < toIndex) p.onChange(v, toIndex); }} />
            )}
            <input type="range" aria-label={p.compareTwo ? "Compare to" : "Revision"} className="wp-slider-handle to-handle" min={0} max={last} step={1}
              value={toIndex}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (p.compareTwo) { if (v > fromIndex) p.onChange(fromIndex, v); } else p.onChange(v - 1, v);
              }} />
          </div>
        </div>
        <div className="revisions-meta">
          <RevisionCard label="From:" r={from} nowMs={p.nowMs} />
          <RevisionCard label="To:" r={to} nowMs={p.nowMs} action={
            <button type="button" className="button button-primary restore-revision" disabled={p.restore.disabled || p.restore.busy}
              title={p.restore.title} onClick={p.restore.onClick}>{p.restore.label}</button>
          } />
        </div>
      </div>
      {diff}
    </div>
  );
}
