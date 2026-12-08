// The site's look from the user's global styles post (chunk 11 contract, style-variations.md):
// the stored palette, the body and heading font families and the text/background colours become
// CSS custom properties over tokens.css (whose values are Twenty Twenty-Five's Default). Reading
// the stored styles directly covers the eight variations and styles customised in WordPress's
// Site Editor alike.
import { VARIATIONS } from "../styles/variations";

const PALETTE = ["base", "contrast", "accent-1", "accent-2", "accent-3", "accent-4", "accent-5", "accent-6"];

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === "object" && !Array.isArray(v) ? v as Json : {});
const at = (v: unknown, ...path: string[]): unknown => path.reduce<unknown>((o, k) => obj(o)[k], v);

/** "var(--wp--preset--x--slug)" or "var:preset|x|slug" -> slug */
function presetSlug(value: unknown, kind: string): string | null {
  if (typeof value !== "string") return null;
  const m = value.match(new RegExp(`^var\\(--wp--preset--${kind}--([a-z0-9-]+)\\)$`)) ?? value.match(new RegExp(`^var:preset\\|${kind}\\|([a-z0-9-]+)$`));
  return m ? m[1]! : null;
}

const slugOf = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Font families known from the generated variation data, by slug. */
function knownFamilies(): Record<string, string> {
  const out: Record<string, string> = { manrope: '"Manrope", system-ui, sans-serif', "fira-code": '"Fira Code", ui-monospace, monospace' };
  for (const v of Object.values(VARIATIONS)) {
    for (const f of [v.body, v.heading]) if (f && f.family) out[slugOf(f.name)] ??= f.family;
  }
  return out;
}

export function lookVars(postContent: string | null | undefined): Record<string, string> {
  let data: Json = {};
  try { data = obj(JSON.parse(postContent ?? "")); } catch { return {}; }
  const vars: Record<string, string> = {};
  const palette = at(data, "settings", "color", "palette", "theme");
  if (Array.isArray(palette)) {
    for (const p of palette) {
      const slug = String(obj(p).slug ?? ""), color = String(obj(p).color ?? "");
      if (PALETTE.includes(slug) && color) vars[`--${slug}`] = color;
    }
  }
  const families = knownFamilies();
  const stored = at(data, "settings", "typography", "fontFamilies", "theme");
  if (Array.isArray(stored)) {
    for (const f of stored) {
      const slug = String(obj(f).slug ?? ""), family = String(obj(f).fontFamily ?? "");
      if (slug && family) families[slug] = family;
    }
  }
  const body = presetSlug(at(data, "styles", "typography", "fontFamily"), "font-family");
  const heading = presetSlug(at(data, "styles", "elements", "heading", "typography", "fontFamily"), "font-family");
  if (body && families[body]) vars["--font-body"] = families[body]!;
  if (heading && families[heading]) vars["--font-heading"] = families[heading]!;
  const text = presetSlug(at(data, "styles", "color", "text"), "color");
  const bg = presetSlug(at(data, "styles", "color", "background"), "color");
  if (text && PALETTE.includes(text)) vars["--text"] = `var(--${text})`;
  if (bg && PALETTE.includes(bg)) vars["--bg"] = `var(--${bg})`;
  return vars;
}

const SET = new Set<string>();

/** Puts the variables on <html>, removing the ones a previous style set. */
export function applyLook(vars: Record<string, string>) {
  const style = document.documentElement.style;
  for (const k of SET) if (!(k in vars)) style.removeProperty(k);
  SET.clear();
  for (const [k, v] of Object.entries(vars)) { style.setProperty(k, v); SET.add(k); }
}
