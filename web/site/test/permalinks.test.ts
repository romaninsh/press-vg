import { describe, expect, it } from "vitest";
import { linkTo, pagedLink, innerPageLink, resolve, type LinkContext, type PermalinkSettings } from "../src/lib/permalinks";

const base: PermalinkSettings = { permalink_structure: "", category_base: "", tag_base: "", show_on_front: "posts", page_on_front: 0, page_for_posts: 0, default_category: 1 };
const terms = [
  { id: 1, slug: "uncategorized", parent: 0, taxonomy: "category" },
  { id: 4, slug: "travel", parent: 0, taxonomy: "category" },
  { id: 9, slug: "europe", parent: 4, taxonomy: "category" },
  { id: 11, slug: "photos", parent: 0, taxonomy: "post_tag" },
];
const pages = [{ id: 34, post_name: "about", post_parent: 0 }, { id: 35, post_name: "history", post_parent: 34 }];
const post = { id: 10, post_name: "a-weekend-in-lisbon", post_date: "2026-12-06 15:14:09", author_nicename: "tom", categories: [{ id: 9, slug: "europe", parent: 4 }, { id: 4, slug: "travel", parent: 0 }] };
const ctx = (structure: string, extra: Partial<PermalinkSettings> = {}): LinkContext => ({ settings: { ...base, permalink_structure: structure, ...extra }, terms, pages });

describe("linkTo", () => {
  it("plain links", () => {
    const c = ctx("");
    expect(linkTo({ kind: "post", post }, c)).toBe("/?p=10");
    expect(linkTo({ kind: "page", id: 35 }, c)).toBe("/?page_id=35");
    expect(linkTo({ kind: "category", id: 9 }, c)).toBe("/?cat=9");
    expect(linkTo({ kind: "tag", slug: "photos" }, c)).toBe("/?tag=photos");
    expect(linkTo({ kind: "author", id: 3, nicename: "tom" }, c)).toBe("/?author=3");
    expect(linkTo({ kind: "month", year: "2026", month: "11" }, c)).toBe("/?m=202611");
    expect(linkTo({ kind: "search", term: "lisbon trams" }, c)).toBe("/?s=lisbon+trams");
    expect(pagedLink("/", 2, c)).toBe("/?paged=2");
    expect(pagedLink("/?cat=4", 3, c)).toBe("/?cat=4&paged=3");
    expect(innerPageLink("/?p=10", 2, c)).toBe("/?p=10&page=2");
  });
  it("day and name", () => {
    const c = ctx("/%year%/%monthnum%/%day%/%postname%/");
    expect(linkTo({ kind: "post", post }, c)).toBe("/2026/12/06/a-weekend-in-lisbon/");
    expect(linkTo({ kind: "page", id: 35 }, c)).toBe("/about/history/");
    expect(linkTo({ kind: "category", id: 9 }, c)).toBe("/category/travel/europe/");
    expect(linkTo({ kind: "tag", slug: "photos" }, c)).toBe("/tag/photos/");
    expect(linkTo({ kind: "author", id: 3, nicename: "tom" }, c)).toBe("/author/tom/");
    expect(linkTo({ kind: "day", year: "2026", month: "12", day: "06" }, c)).toBe("/2026/12/06/");
    expect(linkTo({ kind: "search", term: "lisbon" }, c)).toBe("/search/lisbon/");
    expect(pagedLink("/", 2, c)).toBe("/page/2/");
    expect(innerPageLink("/2026/12/06/a-weekend-in-lisbon/", 2, c)).toBe("/2026/12/06/a-weekend-in-lisbon/2/");
  });
  it("numeric uses the front and date/", () => {
    const c = ctx("/archives/%post_id%");
    expect(linkTo({ kind: "post", post }, c)).toBe("/archives/10");
    expect(linkTo({ kind: "category", id: 4 }, c)).toBe("/archives/category/travel");
    expect(linkTo({ kind: "year", year: "2026" }, c)).toBe("/archives/date/2026");
    expect(linkTo({ kind: "page", id: 34 }, c)).toBe("/about");
  });
  it("custom with category, bases, static front page", () => {
    const c = ctx("/%category%/%postname%/", { category_base: "/topics", tag_base: "label", show_on_front: "page", page_on_front: 34 });
    expect(linkTo({ kind: "post", post }, c)).toBe("/travel/a-weekend-in-lisbon/");
    expect(linkTo({ kind: "category", id: 9 }, c)).toBe("/topics/travel/europe/");
    expect(linkTo({ kind: "tag", slug: "photos" }, c)).toBe("/label/photos/");
    expect(linkTo({ kind: "page", id: 34 }, c)).toBe("/");
    const d = ctx("/blog/%year%/%post_id%-%postname%");
    expect(linkTo({ kind: "post", post }, d)).toBe("/blog/2026/10-a-weekend-in-lisbon");
    expect(linkTo({ kind: "author", id: 3, nicename: "tom" }, d)).toBe("/blog/author/tom");
  });
});

describe("resolve", () => {
  const r = (path: string, search: string, s: string, extra: Partial<PermalinkSettings> = {}) =>
    resolve(path, search, { ...base, permalink_structure: s, ...extra }, pages).route;
  it("query strings under every structure", () => {
    expect(r("/", "?p=10", "")).toEqual({ kind: "single", id: 10, page: 1 });
    expect(r("/", "?page_id=34&page=2", "")).toMatchObject({ kind: "page", id: 34, page: 2 });
    expect(r("/", "?cat=4&paged=2", "/%postname%/")).toEqual({ kind: "category", id: 4, paged: 2 });
    expect(r("/", "?m=202611", "")).toMatchObject({ kind: "date", year: "2026", month: "11" });
    expect(r("/", "?s=lisbon", "")).toMatchObject({ kind: "search", term: "lisbon" });
    expect(r("/", "?attachment_id=40", "")).toEqual({ kind: "attachment", id: 40 });
    expect(r("/", "", "")).toEqual({ kind: "home", paged: 1 });
    expect(r("/nope", "", "")).toEqual({ kind: "notfound" });
  });
  it("day and name paths", () => {
    const s = "/%year%/%monthnum%/%day%/%postname%/";
    expect(r("/2026/12/06/a-weekend-in-lisbon/", "", s)).toMatchObject({ kind: "single", name: "a-weekend-in-lisbon", year: "2026", monthnum: "12", day: "06", page: 1 });
    expect(r("/2026/12/06/a-weekend-in-lisbon/2/", "", s)).toMatchObject({ kind: "single", page: 2 });
    expect(r("/2026/12/", "", s)).toMatchObject({ kind: "date", year: "2026", month: "12" });
    expect(r("/category/travel/europe/page/2/", "", s)).toEqual({ kind: "category", path: "travel/europe", paged: 2 });
    expect(r("/tag/photos/", "", s)).toMatchObject({ kind: "tag", slug: "photos" });
    expect(r("/author/tom/", "", s)).toMatchObject({ kind: "author", nicename: "tom" });
    expect(r("/search/lisbon+trams/", "", s)).toMatchObject({ kind: "search", term: "lisbon trams" });
    expect(r("/about/history/", "", s)).toMatchObject({ kind: "page", id: 35 });
    expect(r("/page/3/", "", s)).toEqual({ kind: "home", paged: 3 });
  });
  it("post name: pages first, then posts", () => {
    expect(r("/about/", "", "/%postname%/")).toMatchObject({ kind: "page", id: 34 });
    expect(r("/a-weekend-in-lisbon/", "", "/%postname%/")).toMatchObject({ kind: "single", name: "a-weekend-in-lisbon" });
    expect(r("/a/b/c/", "", "/%postname%/")).toEqual({ kind: "notfound" });
  });
  it("numeric", () => {
    expect(r("/archives/10", "", "/archives/%post_id%")).toMatchObject({ kind: "single", id: 10 });
    expect(r("/archives/date/2026/11", "", "/archives/%post_id%")).toMatchObject({ kind: "date", year: "2026", month: "11" });
    expect(r("/archives/category/travel", "", "/archives/%post_id%")).toMatchObject({ kind: "category", path: "travel" });
    expect(r("/about", "", "/archives/%post_id%")).toMatchObject({ kind: "page", id: 34 });
  });
  it("custom structures", () => {
    expect(r("/travel/europe/a-weekend-in-lisbon/", "", "/%category%/%postname%/")).toMatchObject({ kind: "single", name: "a-weekend-in-lisbon" });
    expect(r("/blog/2026/10-a-weekend-in-lisbon", "", "/blog/%year%/%post_id%-%postname%")).toMatchObject({ kind: "single", id: 10, year: "2026" });
  });
});
