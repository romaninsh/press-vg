// The "Screen Options" tab at the top right of a screen and its panel. Presentational:
// useScreenOptions (hooks/useScreenOptions.ts) loads and saves the values.
import { useEffect, useState } from "react";

export interface ScreenOptionsValue { perPage: number; hidden: string[]; mode: string; layout: number }

export interface ScreenOptionsProps {
  /** Checkboxes (columns or boxes): id as WordPress names it, and the label. */
  toggles: { id: string; label: string }[];
  togglesTitle: "Columns" | "Screen elements";
  value: ScreenOptionsValue;
  /** Show the per-page field (lists). */
  perPage?: boolean;
  /** Show View mode (Posts list). */
  viewMode?: boolean;
  /** Show Layout (editor). */
  layout?: boolean;
  error?: string | null;
  /** Checkbox changes save at once, as in WordPress. */
  onToggle: (hidden: string[]) => void;
  /** Apply: per page and view mode. */
  onApply: (v: { perPage?: number; mode?: string }) => void;
  onLayout?: (layout: number) => void;
  /** A line under the legend (the Dashboard's "Some screen elements can be shown or hidden…"). */
  intro?: string;
  /** Open at first (the gallery). */
  defaultOpen?: boolean;
}

export function ScreenOptions(props: ScreenOptionsProps) {
  const { toggles, togglesTitle, value, error } = props;
  const [open, setOpen] = useState(Boolean(props.defaultOpen));
  const [perPage, setPerPage] = useState(String(value.perPage || 20));
  const [mode, setMode] = useState(value.mode || "list");
  useEffect(() => { setPerPage(String(value.perPage || 20)); setMode(value.mode || "list"); }, [value.perPage, value.mode]);

  const toggle = (id: string, on: boolean) => {
    const set = new Set(value.hidden);
    if (on) set.delete(id); else set.add(id);
    props.onToggle([...set]);
  };

  return (
    <div className="screen-meta">
      {open && (
        <div className="screen-options-wrap" id="screen-options-wrap">
          <form onSubmit={(e) => {
            e.preventDefault();
            props.onApply({ perPage: props.perPage ? Number(perPage) : undefined, mode: props.viewMode ? mode : undefined });
          }}>
            <fieldset className="metabox-prefs">
              <legend>{togglesTitle}</legend>
              {props.intro && <p>{props.intro}</p>}
              {toggles.map((t) => (
                <label key={t.id}>
                  <input type="checkbox" checked={!value.hidden.includes(t.id)} onChange={(e) => toggle(t.id, e.target.checked)} /> {t.label}
                </label>
              ))}
            </fieldset>
            {props.layout && (
              <fieldset className="columns-prefs">
                <legend>Layout</legend>
                {[1, 2].map((n) => (
                  <label key={n}>
                    <input type="radio" name="screen_columns" checked={value.layout === n} onChange={() => props.onLayout?.(n)} /> {n} {n === 1 ? "column" : "columns"}
                  </label>
                ))}
              </fieldset>
            )}
            {props.perPage && (
              <fieldset className="screen-options">
                <legend>Pagination</legend>
                <label htmlFor="per-page">Number of items per page:</label>{" "}
                <input id="per-page" type="number" className="screen-per-page" min={1} max={999} step={1} value={perPage}
                  onChange={(e) => setPerPage(e.target.value)} />
              </fieldset>
            )}
            {props.viewMode && (
              <fieldset className="metabox-prefs view-mode">
                <legend>View mode</legend>
                <label><input type="radio" name="mode" checked={mode === "list"} onChange={() => setMode("list")} /> Compact view</label>
                <label><input type="radio" name="mode" checked={mode === "excerpt"} onChange={() => setMode("excerpt")} /> Extended view</label>
              </fieldset>
            )}
            {(props.perPage || props.viewMode) && (
              <p className="submit"><button type="submit" className="button button-primary">Apply</button></p>
            )}
            {error && <p className="screen-options-error" role="alert">{error}</p>}
          </form>
        </div>
      )}
      <div className="screen-meta-links">
        <button type="button" className={`show-settings ${open ? "screen-meta-active" : ""}`} aria-expanded={open}
          onClick={() => setOpen(!open)}>
          Screen Options <span aria-hidden>{open ? "▲" : "▼"}</span>
        </button>
      </div>
    </div>
  );
}
