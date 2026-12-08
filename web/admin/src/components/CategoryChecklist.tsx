// The category tree as checkboxes (editor's Categories box, Quick Edit, Bulk Edit).
// Bulk Edit passes `indeterminate`: categories some of the chosen posts have.
import { useEffect, useRef } from "react";
import { treeOrder } from "../lib/wp";

export interface CategoryItem { id: string | number; name: string | null; parent_id: number | null; posts?: number | null }

function Box({ checked, indeterminate, onChange, label }: { checked: boolean; indeterminate: boolean; onChange: (on: boolean) => void; label: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (ref.current) ref.current.indeterminate = indeterminate && !checked; }, [indeterminate, checked]);
  return (
    <label className="selectit" title={indeterminate && !checked ? "Some selected posts have this category" : undefined}>
      <input ref={ref} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {label}
    </label>
  );
}

export function CategoryChecklist({ items, checked, indeterminate, onChange, className }: {
  items: readonly CategoryItem[];
  checked: Set<number>;
  indeterminate?: Set<number>;
  onChange: (id: number, on: boolean) => void;
  className?: string;
}) {
  const rows = treeOrder(items, (c) => c.parent_id ?? 0);
  if (rows.length === 0) return <p className="howto">No categories.</p>;
  // Nested lists, as WordPress renders them.
  return (
    <ul className={`categorychecklist ${className ?? ""}`}>
      {rows.map(({ item, depth }) => {
        const id = Number(item.id);
        return (
          <li key={id} style={{ marginLeft: depth * 18 }}>
            <Box checked={checked.has(id)} indeterminate={Boolean(indeterminate?.has(id))}
              onChange={(on) => onChange(id, on)} label={item.name ?? ""} />
          </li>
        );
      })}
    </ul>
  );
}
