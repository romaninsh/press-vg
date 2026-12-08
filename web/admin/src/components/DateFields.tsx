// WordPress's date and time fields: month select (01-Jan), day, year, "at" hour : minute.
import { MONTHS, type DateParts } from "../lib/wp";

export function DateFields({ value, onChange, idPrefix = "" }: { value: DateParts; onChange: (p: DateParts) => void; idPrefix?: string }) {
  const set = (k: keyof DateParts, v: string) => onChange({ ...value, [k]: v.replace(/\D/g, "") });
  return (
    <div className="timestamp-wrap">
      <label>
        <span className="screen-reader-text">Month</span>
        <select id={`${idPrefix}mm`} value={value.month} onChange={(e) => onChange({ ...value, month: e.target.value })}>
          {MONTHS.map((m, i) => {
            const v = String(i + 1).padStart(2, "0");
            return <option key={v} value={v}>{v}-{m.slice(0, 3)}</option>;
          })}
        </select>
      </label>{" "}
      <label><span className="screen-reader-text">Day</span>
        <input type="text" className="date-2" maxLength={2} size={2} value={value.day} onChange={(e) => set("day", e.target.value)} /></label>,{" "}
      <label><span className="screen-reader-text">Year</span>
        <input type="text" className="date-4" maxLength={4} size={4} value={value.year} onChange={(e) => set("year", e.target.value)} /></label>{" "}
      at{" "}
      <label><span className="screen-reader-text">Hour</span>
        <input type="text" className="date-2" maxLength={2} size={2} value={value.hour} onChange={(e) => set("hour", e.target.value)} /></label>:
      <label><span className="screen-reader-text">Minute</span>
        <input type="text" className="date-2" maxLength={2} size={2} value={value.minute} onChange={(e) => set("minute", e.target.value)} /></label>
    </div>
  );
}
