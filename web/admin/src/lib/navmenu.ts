// Menus (chunk 09): the block markup of a wp_navigation post read into an editable list, and the
// list sent back as the `items` JSON navigation_save writes as WordPress's markup.
// Spec: agents/chunks/09-menus/notes/navigation-markup.md ("Parsing", "Item model").
//
// The editor keeps a flat list with depths (as the classic Menus screen does); toItems() turns
// it into the nested items. A link read from the post keeps its label and URL exactly as stored
// (label_is_html, url sent), and every attribute we don't edit as its raw JSON text.
import { decodeEntities } from "./users";

export type LinkType = "page" | "post" | "category" | "tag" | "custom" | string;

export interface MenuNode {
  uid: string;
  depth: number;
  kind: "link" | "raw";
  /** link */
  type?: LinkType;
  id?: number;
  label?: string;          // the stored attribute value (HTML) when labelIsHtml, else plain text
  labelIsHtml?: boolean;
  url?: string;            // "" for a new or retargeted item: filled on save
  newTab?: boolean;
  extra?: [string, string][];
  /** raw: the exact source of the block (inner blocks included) and its name */
  markup?: string;
  blockName?: string;
}

export interface MenuItemJson {
  kind: "link" | "raw";
  type?: string; id?: number; label?: string; label_is_html?: boolean; url?: string; new_tab?: boolean;
  extra?: [string, string][]; children?: MenuItemJson[]; markup?: string;
}

export const MAX_DEPTH = 4;   // five levels: depths 0..4

let seq = 0;
export const newUid = () => `n${Date.now().toString(36)}${(seq++).toString(36)}`;

// ---------------------------------------------------------------- attribute tokenizer

/** The pairs of a JSON object text in their order, each value as its raw JSON text. */
export function attrPairs(text: string): [string, string][] {
  const out: [string, string][] = [];
  let i = 0;
  const n = text.length;
  const ws = () => { while (i < n && /\s/.test(text[i]!)) i++; };
  const readString = (): string => {
    const start = i;
    i++; // opening quote
    while (i < n) {
      const c = text[i]!;
      if (c === "\\") { i += 2; continue; }
      i++;
      if (c === '"') break;
    }
    return text.slice(start, i);
  };
  const readValue = (): string => {
    ws();
    const start = i;
    const c = text[i];
    if (c === '"') { readString(); return text.slice(start, i); }
    if (c === "{" || c === "[") {
      let depth = 0;
      while (i < n) {
        const d = text[i]!;
        if (d === '"') { readString(); continue; }
        if (d === "{" || d === "[") depth++;
        if (d === "}" || d === "]") { depth--; if (depth === 0) { i++; break; } }
        i++;
      }
      return text.slice(start, i);
    }
    while (i < n && !/[,}\]\s]/.test(text[i]!)) i++;
    return text.slice(start, i);
  };
  ws();
  if (text[i] !== "{") return out;
  i++;
  for (;;) {
    ws();
    if (i >= n || text[i] === "}") break;
    if (text[i] !== '"') break;
    const key = JSON.parse(readString()) as string;
    ws();
    if (text[i] !== ":") break;
    i++;
    const raw = readValue();
    out.push([key, raw]);
    ws();
    if (text[i] === ",") { i++; continue; }
    break;
  }
  return out;
}

// ---------------------------------------------------------------- block grammar

const TOKEN = /<!--\s+(\/)?wp:([a-z][a-z0-9_-]*(?:\/[a-z][a-z0-9_-]*)?)\s+((?:\{(?:[^}]+|\}+(?=\})|(?!\}\s+\/?-->)[\s\S])*?\}\s+)?)(\/)?-->/g;

interface RawBlock {
  name: string;          // without "core/"
  attrsText: string;
  start: number;
  end: number;           // end of the closing delimiter (or of the self-closing one)
  inner: RawBlock[];
}

export function parseBlockTree(markup: string): RawBlock[] {
  const root: RawBlock = { name: "", attrsText: "", start: 0, end: markup.length, inner: [] };
  const stack: RawBlock[] = [root];
  TOKEN.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = TOKEN.exec(markup))) {
    const closing = !!m[1];
    const name = (m[2] ?? "").replace(/^core\//, "");
    const selfClosing = !!m[4];
    if (closing) {
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i]!.name === name) {
          stack[i]!.end = m.index + m[0].length;
          stack.length = i;
          break;
        }
      }
      continue;
    }
    const b: RawBlock = { name, attrsText: (m[3] ?? "").trim(), start: m.index, end: m.index + m[0].length, inner: [] };
    stack[stack.length - 1]!.inner.push(b);
    if (!selfClosing) stack.push(b);
  }
  // unclosed blocks run to the end
  for (let i = stack.length - 1; i > 0; i--) stack[i]!.end = markup.length;
  return root.inner;
}

const decode = (raw: string | undefined): unknown => {
  if (raw === undefined) return undefined;
  try { return JSON.parse(raw); } catch { return undefined; }
};

/** The menu's items, flat with depths. Unknown blocks (page list, search, …) become raw rows. */
export function parseMenu(markup: string | null | undefined): MenuNode[] {
  const src = markup ?? "";
  const out: MenuNode[] = [];
  const walk = (blocks: RawBlock[], depth: number) => {
    for (const b of blocks) {
      if (b.name === "navigation" && depth === 0) { walk(b.inner, 0); continue; }
      if (b.name === "navigation-link" || b.name === "navigation-submenu") {
        const pairs = attrPairs(b.attrsText);
        const get = (k: string) => pairs.find((p) => p[0] === k)?.[1];
        const known = new Set(["label", "type", "id", "url", "opensInNewTab", "kind"]);
        const kind = String(decode(get("kind")) ?? "");
        const type = String(decode(get("type")) ?? "");
        const idv = decode(get("id"));
        out.push({
          uid: newUid(), depth, kind: "link",
          type: kind === "custom" || (!type && !idv) ? "custom" : type || "page",
          id: typeof idv === "number" ? idv : idv ? Number(idv) : undefined,
          label: String(decode(get("label")) ?? ""), labelIsHtml: true,
          url: String(decode(get("url")) ?? ""),
          newTab: decode(get("opensInNewTab")) === true,
          extra: pairs.filter((p) => !known.has(p[0])),
        });
        walk(b.inner, depth + 1);
        continue;
      }
      out.push({ uid: newUid(), depth, kind: "raw", markup: src.slice(b.start, b.end), blockName: b.name });
    }
  };
  walk(parseBlockTree(src), 0);
  return normalize(out);
}

// ---------------------------------------------------------------- flat list rules

/** Depths that make a tree: the first at 0, each at most one deeper than the one above, never
 *  under a raw block, never past five levels. */
export function normalize(list: MenuNode[]): MenuNode[] {
  const out: MenuNode[] = [];
  for (const n of list) {
    const prev = out[out.length - 1];
    let max = prev ? (prev.kind === "raw" ? prev.depth : prev.depth + 1) : 0;
    max = Math.min(max, MAX_DEPTH);
    out.push(n.depth > max || n.depth < 0 ? { ...n, depth: Math.max(0, Math.min(n.depth, max)) } : n);
  }
  return out;
}

/** The index after the item's block (the item and everything under it). */
export function blockEnd(list: MenuNode[], i: number): number {
  const d = list[i]!.depth;
  let j = i + 1;
  while (j < list.length && list[j]!.depth > d) j++;
  return j;
}

/** Moves the block at `from` to before index `to` (in the original list), at `depth`. */
export function moveBlock(list: MenuNode[], from: number, to: number, depth: number): MenuNode[] {
  const end = blockEnd(list, from);
  if (to > from && to < end) return list;          // into itself
  const block = list.slice(from, end);
  const delta = depth - block[0]!.depth;
  if (block.some((b) => b.depth + delta > MAX_DEPTH)) return list;
  const moved = block.map((b) => ({ ...b, depth: b.depth + delta }));
  const rest = [...list.slice(0, from), ...list.slice(end)];
  const at = to > from ? to - block.length : to;
  return normalize([...rest.slice(0, at), ...moved, ...rest.slice(at)]);
}

export type MoveOp = "up" | "down" | "under" | "out" | "top";

/** Which keyboard moves apply to row i. */
export function moveChoices(list: MenuNode[], i: number): MoveOp[] {
  const n = list[i]!;
  const ops: MoveOp[] = [];
  const prevSibling = previousSibling(list, i);
  if (prevSibling >= 0) ops.push("up");
  if (nextSibling(list, i) >= 0) ops.push("down");
  const prev = list[i - 1];
  if (prev && prev.kind !== "raw" && prev.depth >= n.depth && prevSibling >= 0 && list[prevSibling]!.kind !== "raw"
      && list.slice(i, blockEnd(list, i)).every((b) => b.depth + 1 <= MAX_DEPTH)) ops.push("under");
  if (n.depth > 0) ops.push("out");
  if (i > 0) ops.push("top");
  return ops;
}

function previousSibling(list: MenuNode[], i: number): number {
  const d = list[i]!.depth;
  for (let j = i - 1; j >= 0; j--) {
    if (list[j]!.depth === d) return j;
    if (list[j]!.depth < d) return -1;
  }
  return -1;
}

function nextSibling(list: MenuNode[], i: number): number {
  const d = list[i]!.depth;
  const j = blockEnd(list, i);
  return j < list.length && list[j]!.depth === d ? j : -1;
}

export function applyMove(list: MenuNode[], i: number, op: MoveOp): MenuNode[] {
  const n = list[i]!;
  if (op === "up") { const p = previousSibling(list, i); return p < 0 ? list : moveBlock(list, i, p, n.depth); }
  if (op === "down") {
    const s = nextSibling(list, i);
    return s < 0 ? list : moveBlock(list, i, blockEnd(list, s), n.depth);
  }
  if (op === "under") return moveBlock(list, i, i, n.depth + 1);
  if (op === "out") {
    // after the parent's block, one level up
    let p = i - 1;
    while (p >= 0 && list[p]!.depth >= n.depth) p--;
    return p < 0 ? list : moveBlock(list, i, blockEnd(list, p), n.depth - 1);
  }
  return moveBlock(list, i, 0, 0);
}

export function removeAt(list: MenuNode[], i: number): MenuNode[] {
  // children move up a level (WordPress's Menus screen keeps them)
  const end = blockEnd(list, i);
  const kids = list.slice(i + 1, end).map((k) => ({ ...k, depth: k.depth - 1 }));
  return normalize([...list.slice(0, i), ...kids, ...list.slice(end)]);
}

// ---------------------------------------------------------------- to the action

export function toItems(list: MenuNode[]): MenuItemJson[] {
  const root: MenuItemJson[] = [];
  const stack: { depth: number; children: MenuItemJson[] }[] = [{ depth: -1, children: root }];
  for (const n of normalize(list)) {
    while (stack.length > 1 && stack[stack.length - 1]!.depth >= n.depth) stack.pop();
    const item: MenuItemJson = n.kind === "raw"
      ? { kind: "raw", markup: n.markup ?? "" }
      : {
          kind: "link", type: n.type ?? "custom", label: n.label ?? "", label_is_html: !!n.labelIsHtml,
          url: n.url ?? "", new_tab: !!n.newTab, children: [],
          ...(n.id !== undefined && n.type !== "custom" ? { id: n.id } : {}),
          ...(n.extra && n.extra.length ? { extra: n.extra } : {}),
        };
    stack[stack.length - 1]!.children.push(item);
    if (item.kind === "link") stack.push({ depth: n.depth, children: item.children! });
  }
  return root;
}

// ---------------------------------------------------------------- display

/** HTML entities decoded and tags stripped, for showing a stored label. */
export function labelText(n: MenuNode): string {
  const s = n.label ?? "";
  if (!n.labelIsHtml) return s;
  return decodeEntities(s.replace(/<[^>]*>/g, ""));
}

export const TYPE_LABELS: Record<string, string> = {
  page: "Page", post: "Post", category: "Category", tag: "Tag", custom: "Custom Link",
};

const RAW_LABELS: Record<string, string> = {
  "page-list": "All pages", search: "Search", "social-links": "Social Icons", "home-link": "Home Link",
  spacer: "Spacer", "site-title": "Site Title", "site-logo": "Site Logo", loginout: "Login/out", buttons: "Buttons", icon: "Icon",
};

export function rawLabel(n: MenuNode): string {
  const name = n.blockName ?? "";
  return RAW_LABELS[name] ?? name.replace(/^.*\//, "").replace(/-/g, " ");
}

export function typeTag(n: MenuNode): string {
  if (n.kind === "raw") return n.blockName === "page-list" ? "All pages" : `Other block: ${rawLabel(n)}`;
  return TYPE_LABELS[n.type ?? "custom"] ?? (n.type ?? "Link");
}

/** escapeHTML of a picked title (what the block editor stores as the label). */
export function escapeLabel(s: string): string {
  return s.replace(/&(?!#[0-9]+;|#x[0-9a-f]+;|[a-z][a-z0-9]*;)/gi, "&amp;").replace(/</g, "&lt;");
}
