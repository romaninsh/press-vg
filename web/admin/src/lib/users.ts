// Small user helpers shared by the Users screens and the gallery (chunk 05).

/** Initials for the avatar (no Gravatar: Answers). */
export function initials(name: string | null | undefined): string {
  const parts = (name ?? "").replace(/&amp;/g, "&").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? "" : "";
  return (first + last).toUpperCase();
}

/** "Display name publicly as": WordPress's list, without duplicates, current first when it is none of them. */
export function displayChoices(v: { nickname: string; login: string; first: string; last: string; current: string }): string[] {
  const out: string[] = [];
  const add = (s: string) => { const t = s.trim(); if (t && !out.includes(t)) out.push(t); };
  add(v.nickname);
  add(v.login);
  add(v.first);
  add(v.last);
  if (v.first.trim() && v.last.trim()) {
    add(`${v.first.trim()} ${v.last.trim()}`);
    add(`${v.last.trim()} ${v.first.trim()}`);
  }
  const cur = v.current.trim();
  if (cur && !out.includes(cur)) out.unshift(cur);
  return out;
}

/** WordPress's user search column choice (class-wp-user-query.php prepare_query). */
export function userSearchWhere(q: string): Record<string, unknown> {
  const s = q.trim();
  if (!s) return {};
  if (s.includes("@")) return { user_email: { like: s } };
  if (/^https?:\/\//i.test(s)) return { user_url: { like: s } };
  return { haystack: { like: s } };
}

/** Entities in names (WordPress stores `Tom &amp; Jerry`) shown as text. */
export function decodeEntities(s: string | null | undefined): string {
  // DOMParser documents run no scripts and load nothing; only the text is kept.
  return new DOMParser().parseFromString(s ?? "", "text/html").documentElement.textContent ?? "";
}
