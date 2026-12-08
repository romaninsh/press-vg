// Dates as WordPress words them: "2 mins ago" (human_time_diff), the Dashboard's
// "Today, 4:46 pm" / "Dec 12th" (wp_dashboard_recent_posts), and the site's local "now".
// Site time comes from the site's offset (admin_site.offset_minutes), never the browser's zone.
import { phpDate } from "./wp";

const MIN = 60, HOUR = 3600, DAY = 86400, WEEK = 7 * DAY, MONTH = 30 * DAY, YEAR = 365 * DAY;

/** "2026-12-08 02:53:25" (UTC text) -> epoch ms. */
export function gmtMs(gmt: string | null | undefined): number | null {
  if (!gmt || gmt.startsWith("0000-00-00")) return null;
  const t = Date.parse(`${gmt.replace(" ", "T")}Z`);
  return Number.isNaN(t) ? null : t;
}

/** human_time_diff(from, to): "45 secs", "1 min", "3 hours", "2 weeks". */
export function humanTimeDiff(fromMs: number, toMs: number = Date.now()): string {
  const diff = Math.abs(toMs - fromMs) / 1000;
  const unit = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  if (diff < MIN) return unit(Math.max(1, Math.floor(diff)), "sec", "secs");
  if (diff < HOUR) return unit(Math.max(1, Math.round(diff / MIN)), "min", "mins");
  if (diff < DAY) return unit(Math.max(1, Math.round(diff / HOUR)), "hour", "hours");
  if (diff < WEEK) return unit(Math.max(1, Math.round(diff / DAY)), "day", "days");
  if (diff < MONTH) return unit(Math.max(1, Math.round(diff / WEEK)), "week", "weeks");
  if (diff < YEAR) return unit(Math.max(1, Math.round(diff / MONTH)), "month", "months");
  return unit(Math.max(1, Math.round(diff / YEAR)), "year", "years");
}

/** "2 mins ago" from a GMT text date; "" when there is none. */
export function timeAgo(gmt: string | null | undefined, nowMs: number = Date.now()): string {
  const t = gmtMs(gmt);
  return t === null ? "" : `${humanTimeDiff(t, nowMs)} ago`;
}

/** The site's local wall time now, as "YYYY-MM-DD HH:MM:SS". */
export function siteNow(offsetMinutes: number | null | undefined, nowMs: number = Date.now()): string {
  const d = new Date(nowMs + (offsetMinutes ?? 0) * 60_000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}`;
}

function addDay(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** The Activity widget's date: "Today, 4:46 pm", "Tomorrow, 9:00 am", "Dec 12th, 4:46 pm", "Mar 5th 2027, 9:30 am". */
export function dashboardDate(postDate: string | null | undefined, now: string, timeFormat = "g:i a"): string {
  if (!postDate) return "";
  const day = postDate.slice(0, 10), today = now.slice(0, 10);
  const time = phpDate(timeFormat, postDate);
  if (day === today) return `Today, ${time}`;
  if (day === addDay(today)) return `Tomorrow, ${time}`;
  const fmt = postDate.slice(0, 4) !== now.slice(0, 4) ? "M jS Y" : "M jS";
  return `${phpDate(fmt, postDate)}, ${time}`;
}

/** wp_trim_words(text, n): the first n words then "…" when cut (tags already stripped). */
export function trimWords(text: string | null | undefined, n: number): string {
  const words = (text ?? "").replace(/<[^>]*>/g, " ").split(/\s+/).filter(Boolean);
  return words.length > n ? `${words.slice(0, n).join(" ")}…` : words.join(" ");
}
