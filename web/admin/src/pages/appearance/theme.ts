// Facts about the one theme our public site renders (checked against Twenty Twenty-Five's
// style.css when the theme is updated). Spec: agents/chunks/11-appearance/notes/themes-screen.md.
export const THEME = {
  stylesheet: "twentytwentyfive",
  name: "Twenty Twenty-Five",
  version: "1.5",
  author: "the WordPress team",
  description: "A simple, adaptable theme for blogs, portfolios and magazines, with eight colour and font styles.",
};

export interface StyleVariationRow {
  id: string; slug: string | null; title: string | null; sort: number | null; colors: string | null;
  heading_font: string | null; body_font: string | null; content: string | null;
}

const isEmpty = (v: unknown) =>
  v == null || (Array.isArray(v) && v.length === 0) || (typeof v === "object" && !Array.isArray(v) && Object.keys(v as object).length === 0);

/** Deep equality with key order ignored; [] and {} count as the same empty value. */
export function sameJson(a: unknown, b: unknown): boolean {
  if (isEmpty(a) && isEmpty(b)) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => sameJson(x, b[i]));
  if (a && b && typeof a === "object" && typeof b === "object" && !Array.isArray(a) && !Array.isArray(b)) {
    const ka = Object.keys(a as object), kb = Object.keys(b as object);
    return ka.length === kb.length && ka.every((k) => k in (b as object) && sameJson((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
  }
  return a === b;
}

const parse = (s: string | null | undefined): Record<string, unknown> | null => {
  try { const v = JSON.parse(s ?? ""); return v && typeof v === "object" ? v as Record<string, unknown> : null; } catch { return null; }
};

/** The slug of the style the stored user styles are, "default", or "custom" (none matches). */
export function activeStyle(stored: string | null | undefined, variations: StyleVariationRow[]): string {
  const s = parse(stored);
  if (!s || (isEmpty(s.styles) && isEmpty(s.settings))) return "default";
  for (const v of variations) {
    const c = parse(v.content);
    if (c && sameJson(s.styles, c.styles) && sameJson(s.settings, c.settings)) return v.slug ?? v.id;
  }
  return "custom";
}

/** base, contrast, accent-1 … accent-6 (a value may be a color-mix(…) with commas inside). */
export const swatches = (colors: string | null | undefined) =>
  ((colors ?? "").match(/[^,(]+(?:\([^)]*\))?/g) ?? []).map((c) => c.trim()).filter(Boolean);
