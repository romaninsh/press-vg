// Plain shapes the components take (so the gallery can show them with sample data), and the
// mapping from the API's records.
import type { PermalinkSettings, TermLite } from "./permalinks";

export interface SiteSettings extends PermalinkSettings {
  blogname: string;
  blogdescription: string;
  home: string;
  siteurl: string;
  posts_per_page: number;
  date_format: string;
  time_format: string;
  comment_registration: boolean;
  require_name_email: boolean;
  thread_comments: boolean;
  thread_comments_depth: number;
  comment_order: string;
  show_comments_cookies_opt_in: boolean;
  show_avatars: boolean;
  page_comments: boolean;
  comments_per_page: number;
  default_comments_page: string;
}

export const DEFAULT_SETTINGS: SiteSettings = {
  blogname: "", blogdescription: "", home: "", siteurl: "", show_on_front: "posts", page_on_front: 0, page_for_posts: 0,
  posts_per_page: 10, permalink_structure: "", category_base: "", tag_base: "", date_format: "F j, Y", time_format: "g:i a",
  comment_registration: false, require_name_email: true, thread_comments: true, thread_comments_depth: 5, comment_order: "asc",
  show_comments_cookies_opt_in: true, show_avatars: true, page_comments: false, comments_per_page: 50,
  default_comments_page: "newest", default_category: 1,
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;
const s = (v: unknown, d = "") => (v == null ? d : String(v));
const n = (v: unknown, d = 0) => (v == null || v === "" || Number.isNaN(Number(v)) ? d : Number(v));
const b = (v: unknown) => v === 1 || v === "1" || v === true;

export function toSettings(r: Row | undefined): SiteSettings {
  if (!r) return DEFAULT_SETTINGS;
  return {
    blogname: s(r.blogname), blogdescription: s(r.blogdescription), home: s(r.home), siteurl: s(r.siteurl),
    show_on_front: s(r.show_on_front, "posts"), page_on_front: n(r.page_on_front), page_for_posts: n(r.page_for_posts),
    posts_per_page: Math.max(1, n(r.posts_per_page, 10)), permalink_structure: s(r.permalink_structure),
    category_base: s(r.category_base), tag_base: s(r.tag_base), date_format: s(r.date_format, "F j, Y"),
    time_format: s(r.time_format, "g:i a"), comment_registration: b(r.comment_registration),
    require_name_email: b(r.require_name_email), thread_comments: b(r.thread_comments),
    thread_comments_depth: n(r.thread_comments_depth, 5), comment_order: s(r.comment_order, "asc"),
    show_comments_cookies_opt_in: b(r.show_comments_cookies_opt_in), show_avatars: b(r.show_avatars),
    page_comments: b(r.page_comments), comments_per_page: n(r.comments_per_page, 50),
    default_comments_page: s(r.default_comments_page, "newest"), default_category: n(r.default_category, 1),
  };
}

export interface PostView {
  id: number;
  type: "post" | "page";
  title: string;
  name: string;
  date: string;
  authorId: number;
  authorName: string;
  authorNicename: string;
  content: string;
  excerpt: string;
  protected: boolean;
  commentsOpen: boolean;
  commentCount: number;
  sticky: boolean;
  thumbnailId: number | null;
  categories: TermLite[];
  tags: TermLite[];
  parent: number;
  menuOrder?: number;
}

function terms(json: unknown, taxonomy: string): TermLite[] {
  if (!json) return [];
  try {
    const arr = JSON.parse(String(json)) as { id: number; name: string; slug: string; parent?: number }[];
    return arr.map((t) => ({ id: Number(t.id), name: t.name, slug: t.slug, parent: Number(t.parent ?? 0), taxonomy }));
  } catch { return []; }
}

export function toPost(r: Row): PostView {
  return {
    id: Number(r.id), type: "post", title: s(r.post_title), name: s(r.post_name), date: s(r.post_date),
    authorId: n(r.post_author), authorName: s(r.author_name), authorNicename: s(r.author_nicename),
    content: s(r.content), excerpt: s(r.excerpt), protected: b(r.protected), commentsOpen: b(r.comments_open),
    commentCount: n(r.comment_count), sticky: b(r.sticky), thumbnailId: r.thumbnail_id ? Number(r.thumbnail_id) : null,
    categories: terms(r.categories, "category"), tags: terms(r.tags, "post_tag"), parent: 0,
  };
}

export function toPage(r: Row): PostView {
  return {
    id: Number(r.id), type: "page", title: s(r.post_title), name: s(r.post_name), date: s(r.post_date),
    authorId: n(r.post_author), authorName: s(r.author_name), authorNicename: "", content: s(r.content), excerpt: "",
    protected: b(r.protected), commentsOpen: b(r.comments_open), commentCount: n(r.comment_count), sticky: false,
    thumbnailId: r.thumbnail_id ? Number(r.thumbnail_id) : null, categories: [], tags: [], parent: n(r.post_parent),
    menuOrder: n(r.menu_order),
  };
}

/** A search result: a post or a page. */
export function toResult(r: Row): PostView {
  const type = r.post_type === "page" ? "page" : "post";
  return {
    id: Number(r.id), type, title: s(r.post_title), name: s(r.post_name), date: s(r.post_date),
    authorId: n(r.post_author), authorName: s(r.author_name), authorNicename: "", content: s(r.content), excerpt: "",
    protected: b(r.protected), commentsOpen: false, commentCount: 0, sticky: false,
    thumbnailId: r.thumbnail_id ? Number(r.thumbnail_id) : null, categories: [], tags: [], parent: n(r.post_parent),
  };
}

export interface CommentView {
  id: number;
  postId: number;
  parent: number;
  author: string;
  authorUrl: string;
  date: string;
  content: string;
  type: string;
  byPostAuthor: boolean;
  held?: boolean;
}

export function toComment(r: Row): CommentView {
  return {
    id: Number(r.id ?? r.comment_ID), postId: n(r.comment_post_ID), parent: n(r.comment_parent), author: s(r.comment_author),
    authorUrl: s(r.comment_author_url), date: s(r.comment_date), content: s(r.comment_content), type: s(r.comment_type, "comment"),
    byPostAuthor: b(r.by_post_author),
  };
}

/** "Protected: " (get_the_title). */
export const displayTitle = (p: { title: string; protected: boolean }) => (p.protected ? `Protected: ${p.title}` : p.title);
