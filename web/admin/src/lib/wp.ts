// Small WordPress-shaped helpers shared by the screens: dates as WordPress text, terms, trees,
// permalinks, excerpts. No data access here.

export const ZERO_DATE = "0000-00-00 00:00:00";

export interface Term { id: number; name: string }

/** The JSON list `[{id, name}]` the API sends for a post's categories or tags, sorted by name. */
export function parseTerms(json: string | null | undefined): Term[] {
  if (!json) return [];
  try {
    const list = JSON.parse(json) as Term[];
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}

/** ",1,3," -> [1, 3] */
export function parseIdList(s: string | null | undefined): number[] {
  if (!s) return [];
  return s.split(",").filter(Boolean).map(Number).filter((n) => !Number.isNaN(n));
}

export interface DateParts { year: string; month: string; day: string; hour: string; minute: string; second: string }

/** "2026-12-06 15:14:00" -> parts; null for empty or the zero date. */
export function dateParts(s: string | null | undefined): DateParts | null {
  if (!s || s.startsWith("0000-00-00")) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(s);
  if (!m) return null;
  return { year: m[1]!, month: m[2]!, day: m[3]!, hour: m[4]!, minute: m[5]!, second: m[6] ?? "00" };
}

export function partsToText(p: DateParts): string {
  const pad = (v: string, n = 2) => v.padStart(n, "0");
  return `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)} ${pad(p.hour)}:${pad(p.minute)}:${pad(p.second || "00")}`;
}

/** Is it a real calendar date? (WordPress's wp_checkdate) */
export function validParts(p: DateParts): boolean {
  const y = Number(p.year), mo = Number(p.month), d = Number(p.day), h = Number(p.hour), mi = Number(p.minute);
  if (![y, mo, d, h, mi].every(Number.isFinite)) return false;
  if (mo < 1 || mo > 12 || d < 1 || h < 0 || h > 23 || mi < 0 || mi > 59) return false;
  return d <= new Date(Date.UTC(y, mo, 0)).getUTCDate();
}

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** PHP date() for the format characters WordPress settings use. */
export function phpDate(format: string, s: string | null | undefined): string {
  const p = dateParts(s);
  if (!p) return "";
  const y = Number(p.year), mo = Number(p.month), d = Number(p.day), h = Number(p.hour);
  const dow = new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
  let out = "";
  for (let i = 0; i < format.length; i++) {
    const c = format[i];
    if (c === "\\" && i + 1 < format.length) { out += format[++i]; continue; }
    switch (c) {
      case "d": out += p.day; break;
      case "j": out += String(d); break;
      case "D": out += DAYS[dow]!.slice(0, 3); break;
      case "l": out += DAYS[dow]!; break;
      case "S": out += d % 10 === 1 && d !== 11 ? "st" : d % 10 === 2 && d !== 12 ? "nd" : d % 10 === 3 && d !== 13 ? "rd" : "th"; break;
      case "F": out += MONTHS[mo - 1]!; break;
      case "M": out += MONTHS[mo - 1]!.slice(0, 3); break;
      case "m": out += p.month; break;
      case "n": out += String(mo); break;
      case "Y": out += p.year; break;
      case "y": out += p.year.slice(2); break;
      case "a": out += h < 12 ? "am" : "pm"; break;
      case "A": out += h < 12 ? "AM" : "PM"; break;
      case "g": out += String(h % 12 === 0 ? 12 : h % 12); break;
      case "h": out += String(h % 12 === 0 ? 12 : h % 12).padStart(2, "0"); break;
      case "G": out += String(h); break;
      case "H": out += p.hour; break;
      case "i": out += p.minute; break;
      case "s": out += p.second; break;
      default: out += c;
    }
  }
  return out;
}

/** The list's date cell: "2026/12/06 at 3:14 pm". */
export function listDate(s: string | null | undefined): string {
  return phpDate("Y/m/d \\a\\t g:i a", s);
}

/** Display dates in the publish box: "Mar 5, 2027 at 09:30". */
export function boxDate(s: string | null | undefined): string {
  return phpDate("M j, Y \\a\\t H:i", s);
}

export function stripTags(html: string): string {
  return html.replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#0?39;/g, "'");
}

/** the_excerpt(): 55 words + "…" when cut. */
export function excerpt(text: string | null | undefined, words = 55): string {
  const all = stripTags(text ?? "").split(/\s+/).filter(Boolean);
  return all.length > words ? `${all.slice(0, words).join(" ")}…` : all.join(" ");
}

export function wordCount(html: string): number {
  return stripTags(html).split(/\s+/).filter(Boolean).length;
}

/** WordPress's sanitize_title for a slug preview (the server makes the real one). */
export function slugPreview(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/<[^>]*>/g, "").replace(/&[a-z0-9#]+;/g, "").replace(/[./]/g, "-")
    .replace(/[^a-z0-9 _-]/g, "").trim().replace(/\s+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
}

export interface TreeNode<T> { item: T; depth: number }

/** Items with a parent id (0 at the top) in tree order: each parent, then its children, by name. */
export function treeOrder<T extends { id: string | number; name?: string | null }>(
  items: readonly T[], parentOf: (t: T) => number,
): TreeNode<T>[] {
  const byParent = new Map<number, T[]>();
  const ids = new Set(items.map((i) => Number(i.id)));
  for (const it of items) {
    let p = parentOf(it) ?? 0;
    if (!ids.has(p)) p = 0;
    byParent.set(p, [...(byParent.get(p) ?? []), it]);
  }
  for (const list of byParent.values()) list.sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""));
  const out: TreeNode<T>[] = [];
  const seen = new Set<number>();
  const walk = (parent: number, depth: number) => {
    for (const it of byParent.get(parent) ?? []) {
      const id = Number(it.id);
      if (seen.has(id)) continue;
      seen.add(id);
      out.push({ item: it, depth });
      walk(id, depth + 1);
    }
  };
  walk(0, 0);
  return out;
}

/** The path of a post under the permalink structure; plain: "/?p=<id>". */
export function permalinkPath(structure: string, post: { id: number | string; post_name?: string | null; post_date?: string | null; author?: string; category?: string }, slugOverride?: string): string {
  if (!structure) return `/?p=${post.id}`;
  const p = dateParts(post.post_date) ?? { year: "0000", month: "00", day: "00", hour: "00", minute: "00", second: "00" };
  return structure
    .replace("%year%", p.year).replace("%monthnum%", p.month).replace("%day%", p.day)
    .replace("%hour%", p.hour).replace("%minute%", p.minute).replace("%second%", p.second)
    .replace("%post_id%", String(post.id))
    .replace("%postname%", slugOverride ?? post.post_name ?? "")
    .replace("%category%", post.category ?? "uncategorized")
    .replace("%author%", post.author ?? "");
}

// ---------------------------------------------------------------- pages (chunk 02)

/** A page as the Parent dropdowns use it (the `pages` entity, ordered by tree_key). */
export interface PageOption { id: string; post_title: string | null; depth: number | null; tree_key: string | null }

/** The Parent dropdown's choices: tree order, the edited page and its sub-pages left out. */
export function parentChoices(pages: readonly PageOption[], editedId?: string | null): { id: string; label: string }[] {
  const edited = editedId ? pages.find((p) => p.id === editedId) : undefined;
  const key = edited?.tree_key ?? null;
  return pages
    .filter((p) => p.id !== editedId && !(key && (p.tree_key ?? "").startsWith(`${key}/`)))
    .map((p) => ({ id: p.id, label: `${"   ".repeat(p.depth ?? 0)}${p.post_title || `#${p.id} (no title)`}` }));
}

/** The page labels after the title: Front Page, Posts Page, Privacy Policy Page. */
export function pageStateLabels(state: string | null | undefined): string[] {
  const s = (state ?? "").split(",");
  const out: string[] = [];
  if (s.includes("front")) out.push("Front Page");
  if (s.includes("posts")) out.push("Posts Page");
  if (s.includes("privacy")) out.push("Privacy Policy Page");
  return out;
}

export interface PageTemplate { slug: string; label: string }

/** The theme's templates until the page_templates action answers (the same list). */
export const DEFAULT_TEMPLATES: PageTemplate[] = [
  { slug: "default", label: "Default template" },
  { slug: "page-no-title", label: "Page No Title" },
];

/** "http://www.example.com/a" -> "example.com/a", cut to 49 characters (column_author). */
export function shortUrl(url: string | null | undefined): string {
  const u = (url ?? "").replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "");
  return u.length > 50 ? `${u.slice(0, 49)}…` : u;
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}
