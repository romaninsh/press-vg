// Settings components (chunk 06): the WordPress form-table every settings screen uses, the
// timezone select, the date/time format radios with preview, and the permalink choices.
// Presentational: pages/settings/*.tsx read the API and run the save actions.
// Spec: agents/chunks/06-settings/notes/settings-common.md and the screen notes.
import { useState, type FormEvent, type ReactNode } from "react";
import { Notice } from "./Notice";
import { phpDate } from "../lib/wp";

export interface SettingsNotice { kind: "success" | "error" | "warning" | "info"; text: ReactNode }

/** One settings screen: heading, notice, the form and Save Changes. */
export function SettingsForm({ title, notice, onDismiss, onSubmit, busy, children, button = "Save Changes" }: {
  title: string; notice?: SettingsNotice | null; onDismiss?: () => void; onSubmit: () => void; busy?: boolean;
  children: ReactNode; button?: string | null;
}) {
  return (
    <div className="wrap">
      <h1>{title}</h1>
      {notice && <Notice kind={notice.kind} onDismiss={onDismiss}>{notice.text}</Notice>}
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); onSubmit(); }} noValidate>
        {children}
        {button && <p className="submit"><button type="submit" className="button button-primary" disabled={busy}>{busy ? "Saving…" : button}</button></p>}
      </form>
    </div>
  );
}

export function FormTable({ children }: { children: ReactNode }) {
  return <table className="form-table" role="presentation"><tbody>{children}</tbody></table>;
}

/** A form-table row: label column, field column, description under the field. */
export function SettingRow({ label, htmlFor, children, description }: { label: ReactNode; htmlFor?: string; children: ReactNode; description?: ReactNode }) {
  return (
    <tr>
      <th scope="row">{htmlFor ? <label htmlFor={htmlFor}>{label}</label> : label}</th>
      <td>{children}{description && <p className="description">{description}</p>}</td>
    </tr>
  );
}

const CONTINENTS = ["Africa", "America", "Antarctica", "Arctic", "Asia", "Atlantic", "Australia", "Europe", "Indian", "Pacific"];

/** Manual offsets UTC-12 … UTC+14, quarter hours where they exist (wp_timezone_choice). */
export const MANUAL_OFFSETS: string[] = (() => {
  const out: number[] = [];
  for (let h = -12; h <= 14; h += 0.5) out.push(h);
  out.push(5.75, 8.75, 12.75, 13.75);
  return out.sort((a, b) => a - b).map((o) => (o >= 0 ? `UTC+${o}` : `UTC${o}`));
})();

/** The value the select shows for stored options. */
export function timezoneValue(timezoneString: string, gmtOffset: string): string {
  if (timezoneString) return timezoneString;
  const o = Number(gmtOffset || "0");
  if (!o) return "UTC";
  return o > 0 ? `UTC+${o}` : `UTC${o}`;
}

export function TimezoneSelect({ zones, value, onChange, id = "timezone_string" }: {
  zones: string[]; value: string; onChange: (v: string) => void; id?: string;
}) {
  const groups = CONTINENTS.map((c) => [c, zones.filter((z) => z.startsWith(`${c}/`))] as const).filter(([, z]) => z.length > 0);
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-describedby="timezone-description">
      {groups.map(([c, z]) => (
        <optgroup key={c} label={c}>
          {z.map((name) => <option key={name} value={name}>{name.slice(c.length + 1).replace(/_/g, " ").replace(/\//g, " - ")}</option>)}
        </optgroup>
      ))}
      <optgroup label="UTC"><option value="UTC">UTC</option></optgroup>
      <optgroup label="Manual Offsets">
        {MANUAL_OFFSETS.map((o) => <option key={o} value={o}>{o}</option>)}
      </optgroup>
    </select>
  );
}

/** Date Format / Time Format radios with Custom and a live preview. */
export function FormatRadios({ name, presets, value, onChange, now }: {
  name: string; presets: string[]; value: string; onChange: (v: string) => void; now: string;
}) {
  const isPreset = presets.includes(value);
  const [custom, setCustom] = useState(isPreset ? value : value);
  return (
    <fieldset>
      <legend className="screen-reader-text"><span>{name}</span></legend>
      {presets.map((p) => (
        <label key={p} style={{ display: "block" }}>
          <input type="radio" name={name} checked={value === p} onChange={() => { onChange(p); setCustom(p); }} />{" "}
          <span className="date-time-text format-i18n">{phpDate(p, now)}</span> <code>{p}</code>
        </label>
      ))}
      <label style={{ display: "block" }}>
        <input type="radio" name={name} checked={!isPreset} onChange={() => onChange(custom)} />{" "}
        <span className="date-time-text date-time-custom-text">Custom:</span>{" "}
        <input type="text" aria-label={`Custom ${name.toLowerCase()} format`} className="small-text" value={isPreset ? custom : value}
          onChange={(e) => { setCustom(e.target.value); onChange(e.target.value); }} />
      </label>
      <p><strong>Preview:</strong> <span className="example">{phpDate(value, now)}</span></p>
    </fieldset>
  );
}

export const PERMALINK_PRESETS: { label: string; value: string }[] = [
  { label: "Plain", value: "" },
  { label: "Day and name", value: "/%year%/%monthnum%/%day%/%postname%/" },
  { label: "Month and name", value: "/%year%/%monthnum%/%postname%/" },
  { label: "Numeric", value: "/archives/%post_id%" },
  { label: "Post name", value: "/%postname%/" },
];

export const PERMALINK_TAGS = ["%year%", "%monthnum%", "%day%", "%hour%", "%minute%", "%second%", "%post_id%", "%postname%", "%category%", "%author%"];

/** A sample URL for a structure, as options-permalink.php shows it. */
export function permalinkSample(home: string, structure: string, today: string): string {
  if (!structure) return `${home}/?p=123`;
  const [y = "2026", m = "01", d = "01"] = today.slice(0, 10).split("-");
  const path = structure
    .replace("%year%", y).replace("%monthnum%", m).replace("%day%", d)
    .replace("%hour%", "10").replace("%minute%", "30").replace("%second%", "00")
    .replace("%post_id%", "123").replace("%postname%", "sample-post")
    .replace("%category%", "uncategorized").replace("%author%", "admin");
  return `${home}${path}`;
}

/** Common Settings radios and the Custom Structure field with tag buttons. */
export function PermalinkChoices({ home, today, selection, custom, onChange }: {
  home: string; today: string; selection: string; custom: string; onChange: (selection: string, custom: string) => void;
}) {
  const toggleTag = (tag: string) => {
    const has = custom.includes(tag);
    let next = has ? custom.replace(tag, "").replace(/\/\/+/g, "/") : `${custom.replace(/\/$/, "")}/${tag}/`;
    if (!next.startsWith("/")) next = `/${next}`;
    onChange("custom", next);
  };
  return (
    <FormTable>
      {PERMALINK_PRESETS.map((p) => (
        <tr key={p.label}>
          <th scope="row"><label><input type="radio" name="selection" checked={selection === p.value} onChange={() => onChange(p.value, p.value)} /> {p.label}</label></th>
          <td><code>{permalinkSample(home, p.value, today)}</code></td>
        </tr>
      ))}
      <tr>
        <th scope="row"><label><input type="radio" name="selection" checked={selection === "custom"} onChange={() => onChange("custom", custom)} /> Custom Structure</label></th>
        <td>
          <span className="code"><code>{home}</code></span>{" "}
          <input aria-label="Custom Structure" className="regular-text code" value={custom} onChange={(e) => onChange("custom", e.target.value)} />
          <div className="available-structure-tags">
            <p>Available tags:</p>
            <ul role="list">
              {PERMALINK_TAGS.map((t) => (
                <li key={t}><button type="button" className={`button button-secondary ${custom.includes(t) ? "active" : ""}`} aria-pressed={custom.includes(t)}
                  onClick={() => toggleTag(t)}>{t}</button></li>
              ))}
            </ul>
          </div>
        </td>
      </tr>
    </FormTable>
  );
}

export function Checkbox({ id, checked, onChange, children }: { id: string; checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label htmlFor={id} style={{ display: "block" }}>
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {children}
    </label>
  );
}
