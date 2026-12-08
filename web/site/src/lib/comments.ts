// Comments in the page (chunk 07 notes/comments.md): threading, "remember me", and the
// visitor's own held comments (kept in localStorage instead of WordPress's cookies and
// moderation-hash URL).
import type { CommentView } from "./view";

export interface ThreadNode { comment: CommentView; depth: number; children: ThreadNode[] }

/**
 * Nests comments by parent, up to `maxDepth` levels (deeper replies are shown at the last
 * level, as Walker_Comment does). `threaded` off: a flat list. Order: as given (the server
 * sends them by date), newest first when `order` is "desc".
 */
export function thread(comments: CommentView[], threaded: boolean, maxDepth: number, order = "asc"): ThreadNode[] {
  const list = order === "desc" ? [...comments].reverse() : comments;
  if (!threaded) return list.map((c) => ({ comment: c, depth: 1, children: [] }));
  const ids = new Set(list.map((c) => c.id));
  const kids = new Map<number, CommentView[]>();
  for (const c of list) {
    const p = c.parent && ids.has(c.parent) && c.parent !== c.id ? c.parent : 0;
    if (!kids.has(p)) kids.set(p, []);
    kids.get(p)!.push(c);
  }
  const max = Math.max(1, maxDepth);
  const seen = new Set<number>();
  const build = (parent: number, depth: number): ThreadNode[] => {
    const out: ThreadNode[] = [];
    for (const c of kids.get(parent) ?? []) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      const node: ThreadNode = { comment: c, depth, children: [] };
      out.push(node);
      // at the deepest level, replies follow as siblings (Walker::display_element)
      if (depth < max) node.children = build(c.id, depth + 1);
      else out.push(...build(c.id, depth));
    }
    return out;
  };
  return build(0, 1);
}

/** "4 responses to “Title”" / "One response to “Title”". */
export function responsesTitle(count: number, title: string): string {
  return count === 1 ? `One response to “${title}”` : `${count} responses to “${title}”`;
}

// ---------------------------------------------------------------- remembered commenter

export interface Commenter { author: string; email: string; url: string }

const KEYS = { author: "comment_author", email: "comment_author_email", url: "comment_author_url" } as const;

export function loadCommenter(): Commenter | null {
  try {
    const author = localStorage.getItem(KEYS.author);
    if (author === null) return null;
    return { author, email: localStorage.getItem(KEYS.email) ?? "", url: localStorage.getItem(KEYS.url) ?? "" };
  } catch { return null; }
}

/** wp_set_comment_cookies: kept when the box is ticked, cleared when not. */
export function saveCommenter(c: Commenter | null) {
  try {
    if (c) {
      localStorage.setItem(KEYS.author, c.author);
      localStorage.setItem(KEYS.email, c.email);
      localStorage.setItem(KEYS.url, c.url);
    } else {
      for (const k of Object.values(KEYS)) localStorage.removeItem(k);
    }
  } catch { /* storage off: nothing remembered */ }
}

// ---------------------------------------------------------------- the visitor's held comments

const HELD = "held_comments";
const HELD_DAYS = 30;

interface HeldEntry { c: CommentView; at: number }

function readHeld(): HeldEntry[] {
  try {
    const raw = JSON.parse(localStorage.getItem(HELD) ?? "[]") as HeldEntry[];
    const fresh = raw.filter((h) => Date.now() - h.at < HELD_DAYS * 86400000);
    return fresh;
  } catch { return []; }
}

export function heldFor(postId: number): CommentView[] {
  return readHeld().filter((h) => h.c.postId === postId).map((h) => ({ ...h.c, held: true }));
}

export function addHeld(c: CommentView) {
  try {
    const all = readHeld().filter((h) => h.c.id !== c.id);
    all.push({ c, at: Date.now() });
    localStorage.setItem(HELD, JSON.stringify(all));
  } catch { /* ignore */ }
}

/** Drops held entries the server now returns (approved). */
export function forgetHeld(ids: number[]) {
  if (!ids.length) return;
  try {
    const all = readHeld();
    const next = all.filter((h) => !ids.includes(h.c.id));
    if (next.length !== all.length) localStorage.setItem(HELD, JSON.stringify(next));
  } catch { /* ignore */ }
}
