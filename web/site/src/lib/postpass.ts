// Password-protected posts without a cookie (chunk 07 notes/password-protected.md, A2): the
// last correct password is kept for 10 days and tried on every protected post, as WordPress's
// single wp-postpass cookie does. The unlocked content stays in memory only.

const KEY = "postpass";
const DAYS = 10;

export function storedPassword(): string | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as { pw: string; until: number };
    if (!v || typeof v.pw !== "string" || Date.now() > v.until) { localStorage.removeItem(KEY); return null; }
    return v.pw;
  } catch { return null; }
}

export function storePassword(pw: string) {
  try { localStorage.setItem(KEY, JSON.stringify({ pw, until: Date.now() + DAYS * 86400000 })); } catch { /* ignore */ }
}

export interface Unlocked {
  content: string;
  excerpt: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  comments: Record<string, any>[];
}

/** Unlocked posts of this page view, by id (kept while the tab lives). */
const cache = new Map<number, { password: string; data: Unlocked }>();
export const unlockedCache = cache;
