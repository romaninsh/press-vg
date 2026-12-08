// Block markup (`<!-- wp:name {attrs} -->…<!-- /wp:name -->`): a small parser for the
// navigation post (09-menus notes/header-contract.md) and for stripping block delimiters from
// post content (content-rendering.md).

export interface Block {
  name: string;           // "navigation-link", "core/…" names lose the `core/` prefix
  attrs: Record<string, unknown>;
  inner: Block[];
  html: string;           // the markup between the delimiters, inner blocks included
}

const TOKEN = /<!--\s+(\/)?wp:([a-z][a-z0-9_-]*(?:\/[a-z][a-z0-9_-]*)?)\s+((?:\{(?:[^}]+|\}+(?=\})|(?!\}\s+\/?-->)[\s\S])*?\}\s+)?)(\/)?-->/g;

/** parse_blocks, keeping only blocks (free HTML between them is dropped at the top level). */
export function parseBlocks(markup: string): Block[] {
  const root: Block = { name: "", attrs: {}, inner: [], html: "" };
  const stack: { block: Block; start: number }[] = [{ block: root, start: 0 }];
  TOKEN.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = TOKEN.exec(markup))) {
    const closing = !!m[1];
    const name = (m[2] ?? "").replace(/^core\//, "");
    const selfClosing = !!m[4];
    let attrs: Record<string, unknown> = {};
    const raw = (m[3] ?? "").trim();
    if (raw) { try { attrs = JSON.parse(raw) as Record<string, unknown>; } catch { attrs = {}; } }
    if (closing) {
      // close up to the matching opener
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i]!.block.name === name) {
          const top = stack[i]!;
          top.block.html = markup.slice(top.start, m.index);
          stack.length = i;
          break;
        }
      }
      continue;
    }
    const b: Block = { name, attrs, inner: [], html: "" };
    stack[stack.length - 1]!.block.inner.push(b);
    if (!selfClosing) stack.push({ block: b, start: m.index + m[0].length });
  }
  return root.inner;
}

/** Content without block delimiters (do_blocks for the blocks we don't render ourselves). */
export function stripBlockDelimiters(html: string): string {
  return html.replace(/<!--\s+\/?wp:[\s\S]*?-->/g, (c) => (/^<!--\s+\/?wp:[a-z]/.test(c) ? "" : c));
}

export const hasBlocks = (html: string) => /<!--\s+wp:[a-z]/.test(html);

export type NavItem =
  | { type: "link"; label: string; url: string; kind?: string; id?: number; linkType?: string; newTab?: boolean; rel?: string; title?: string; description?: string; children: NavItem[] }
  | { type: "page-list" }
  | { type: "home-link"; label: string }
  | { type: "search"; label: string; buttonText: string };

const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));

function toItem(b: Block): NavItem | null {
  const a = b.attrs;
  if (b.name === "navigation-link" || b.name === "navigation-submenu") {
    const label = str(a.label);
    const url = str(a.url);
    const children = b.inner.map(toItem).filter((x): x is NavItem => x !== null);
    if (!label && !url && children.length === 0) return null;   // empty blocks are filtered out
    return {
      type: "link", label, url, kind: str(a.kind) || undefined, id: typeof a.id === "number" ? a.id : a.id ? Number(a.id) : undefined,
      linkType: str(a.type) || undefined, newTab: a.opensInNewTab === true, rel: str(a.rel) || undefined,
      title: str(a.title) || undefined, description: str(a.description) || undefined, children,
    };
  }
  if (b.name === "page-list") return { type: "page-list" };
  if (b.name === "home-link") return { type: "home-link", label: str(a.label) || "Home" };
  if (b.name === "search") return { type: "search", label: str(a.label) || "Search", buttonText: str(a.buttonText) || "Search" };
  return null;
}

/** The navigation post's items; an empty list means "use the page list" (the fallback). */
export function parseNavigation(markup: string | null | undefined): NavItem[] {
  const blocks = parseBlocks(markup ?? "");
  const flat: Block[] = [];
  for (const b of blocks) {
    if (b.name === "navigation") flat.push(...b.inner);   // a wrapping navigation block
    else flat.push(b);
  }
  return flat.map(toItem).filter((x): x is NavItem => x !== null);
}
