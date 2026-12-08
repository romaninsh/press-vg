// WordPress's normalize_whitespace (and our wp::normalize_ws): trim, line breaks unified,
// runs of spaces and tabs as one space. Used to tell whether two versions of a post differ.
export function normalizeWs(s: string | null | undefined): string {
  return (s ?? "").trim().replace(/\r\n?/g, "\n").replace(/\n+/g, "\n").replace(/[ \t]+/g, " ");
}

export interface PostFields { post_title?: string | null; post_content?: string | null; post_excerpt?: string | null }

/** Do title, content or excerpt differ (normalized)? */
export function fieldsDiffer(a: PostFields, b: PostFields): boolean {
  return (["post_title", "post_content", "post_excerpt"] as const).some((k) => normalizeWs(a[k]) !== normalizeWs(b[k]));
}
