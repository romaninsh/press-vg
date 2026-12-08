// Where the Dashboard's boxes go (chunk 10, notes/screen-options.md): the stored
// meta-box-order_dashboard (with ids we don't show kept in place), defaults when nothing is
// stored, and the column/position a Move up / Move down / drop sends to dashboard_box_move.

export const COLUMNS = ["normal", "side", "column3", "column4"] as const;
export type Column = (typeof COLUMNS)[number];

/** Our boxes and their default column (wp_add_dashboard_widget). */
export const BOXES = [
  { id: "dashboard_right_now", label: "At a Glance", column: "normal" as Column },
  { id: "dashboard_activity", label: "Activity", column: "normal" as Column },
  { id: "dashboard_quick_press", label: "Quick Draft", column: "side" as Column },
];
export const KNOWN = new Set(BOXES.map((b) => b.id));

export interface DashboardPrefs {
  hidden: string; closed: string; normal: string; side: string; column3: string; column4: string; welcome: number;
}

export type Order = Record<Column, string[]>;

const list = (s: string | null | undefined) => (s ?? "").split(",").filter(Boolean);

/** The full stored order (every id, ours or not), or WordPress's default places. */
export function storedOrder(p: DashboardPrefs | null, isAdmin: boolean): Order {
  const stored = p && COLUMNS.some((c) => p[c]);
  if (stored) return { normal: list(p.normal), side: list(p.side), column3: list(p.column3), column4: list(p.column4) };
  return {
    normal: [...(isAdmin ? ["dashboard_site_health"] : []), "dashboard_right_now", "dashboard_activity"],
    side: ["dashboard_quick_press", "dashboard_primary"],
    column3: [],
    column4: [],
  };
}

/** Our boxes per column, in order; known boxes missing from the order go to their default column. */
export function placedBoxes(order: Order): Order {
  const out: Order = { normal: [], side: [], column3: [], column4: [] };
  const seen = new Set<string>();
  for (const c of COLUMNS) for (const id of order[c]) if (KNOWN.has(id) && !seen.has(id)) { out[c].push(id); seen.add(id); }
  for (const b of BOXES) if (!seen.has(b.id)) out[b.column].push(b.id);
  return out;
}

export interface MoveTarget { column: Column; position: number }

function columnOf(order: Order, box: string): Column | null {
  return COLUMNS.find((c) => order[c].includes(box)) ?? null;
}

/**
 * Move up / down among the boxes on screen (`visible`, our shown boxes per column), as a
 * column and a position in the full stored list. Up from the top: end of the previous column;
 * down from the bottom: start of the next. null when there is nowhere to go.
 */
export function moveTarget(order: Order, visible: Order, box: string, dir: "up" | "down"): MoveTarget | null {
  const col = columnOf(visible, box);
  if (!col) return null;
  const full = order[col].includes(box) ? order[col] : [...order[col], box];
  const vis = visible[col];
  const vi = vis.indexOf(box);
  const ci = COLUMNS.indexOf(col);
  if (dir === "up") {
    if (vi > 0) return { column: col, position: full.indexOf(vis[vi - 1]!) };
    const prev = COLUMNS[ci - 1];
    if (!prev) return null;
    return { column: prev, position: order[prev].filter((x) => x !== box).length };
  }
  if (vi < vis.length - 1) {
    const without = full.filter((x) => x !== box);
    return { column: col, position: without.indexOf(vis[vi + 1]!) + 1 };
  }
  const next = COLUMNS[ci + 1];
  if (!next) return null;
  return { column: next, position: 0 };
}

/** Dropped on `before` (a box in `column`), or at the end of `column` when before is null. */
export function dropTarget(order: Order, box: string, column: Column, before: string | null): MoveTarget {
  const without = order[column].filter((x) => x !== box);
  if (before === null || before === box) return { column, position: before === box ? Math.max(0, order[column].indexOf(box)) : without.length };
  const i = without.indexOf(before);
  return { column, position: i < 0 ? without.length : i };
}
