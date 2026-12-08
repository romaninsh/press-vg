import { describe, expect, it } from "vitest";
import { formatDate } from "../src/lib/date";
import { parseNavigation, stripBlockDelimiters } from "../src/lib/blocks";
import { captionShortcode, contentNeeds, localizeUploads, makeClickable, parseAtts, renderContent, shortcodeUnautop, splitPages, wpautop, wptexturize } from "../src/lib/content";
import { thread, responsesTitle } from "../src/lib/comments";
import { pageNumbers } from "../src/components/basics";
import { searchTerms } from "../src/screens/Lists";
import type { AttachmentLite } from "../src/lib/media";

describe("formatDate", () => {
  it("PHP letters", () => {
    expect(formatDate("F j, Y", "2026-12-08 03:04:05")).toBe("December 8, 2026");
    expect(formatDate("Y-m-d H:i", "2026-12-08 15:04:05")).toBe("2026-12-08 15:04");
    expect(formatDate("g:i a", "2026-12-08 15:04:05")).toBe("3:04 pm");
    expect(formatDate("l, jS \\o\\f F", "2026-12-01 00:00:00")).toBe("Tuesday, 1st of December");
    expect(formatDate("d/m/y", "2026-01-02 00:00:00")).toBe("02/01/26");
    expect(formatDate("F j, Y", "0000-00-00 00:00:00")).toBe("");
  });
});

describe("blocks", () => {
  it("parses a navigation post", () => {
    const nav = parseNavigation(`<!-- wp:navigation-link {"label":"Home","url":"http://x/","kind":"custom"} /-->
<!-- wp:navigation-submenu {"label":"About","type":"page","id":34,"kind":"post-type","url":"http://x/?page_id=34"} -->
<!-- wp:navigation-link {"label":"History","type":"page","id":35,"kind":"post-type"} /-->
<!-- /wp:navigation-submenu -->
<!-- wp:navigation-link {"label":"","url":""} /-->
<!-- wp:page-list /--><!-- wp:home-link {"label":"Start"} /-->`);
    expect(nav.map((n) => n.type)).toEqual(["link", "link", "page-list", "home-link"]);
    const sub = nav[1];
    expect(sub?.type === "link" && sub.children.length).toBe(1);
    expect(sub?.type === "link" && sub.id).toBe(34);
  });
  it("empty markup is the page-list fallback", () => { expect(parseNavigation("")).toEqual([]); });
  it("strips delimiters, keeps other comments", () => {
    expect(stripBlockDelimiters('<!-- wp:paragraph --><p>x</p><!-- /wp:paragraph --><!--more-->')).toBe("<p>x</p><!--more-->");
  });
});

describe("content", () => {
  it("wpautop", () => {
    expect(wpautop("One\n\nTwo\nthree")).toBe("<p>One</p>\n<p>Two<br />\nthree</p>\n");
    expect(wpautop("<ul>\n<li>a</li>\n</ul>\n\nText")).toBe("<ul>\n<li>a</li>\n</ul>\n<p>Text</p>\n");
    expect(wpautop("<pre>a\n\nb</pre>")).toBe("<pre>a\n\nb</pre>\n");
    expect(wpautop("[unknown_code]")).toBe("<p>[unknown_code]</p>\n");
  });
  it("shortcode_unautop", () => {
    expect(shortcodeUnautop('<p>[gallery ids="1,2"]</p>\n')).toBe('[gallery ids="1,2"]\n');
    expect(shortcodeUnautop("<p>[unknown_code]</p>")).toBe("<p>[unknown_code]</p>");
  });
  it("wptexturize", () => {
    expect(wptexturize(`It's "quoted" -- and... done`)).toBe("It’s “quoted” — and… done");
    expect(wptexturize("<code>it's</code>")).toBe("<code>it's</code>");
  });
  it("caption", () => {
    const atts = parseAtts('id="attachment_40" align="alignnone" width="300"');
    expect(captionShortcode(atts, '<img src="a.jpg" /> Caption text')).toBe(
      '<figure id="attachment_40" aria-describedby="caption-attachment-40" style="width: 300px" class="wp-caption alignnone"><img src="a.jpg" /><figcaption id="caption-attachment-40" class="wp-caption-text">Caption text</figcaption></figure>');
  });
  it("upload URLs and needs", () => {
    expect(localizeUploads('<img src="http://localhost:8080/wp-content/uploads/2026/12/x.jpg">', ["http://localhost:8080"])).toBe('<img src="/wp-content/uploads/2026~12~x.jpg">');
    expect(contentNeeds('[gallery ids="40,42"] <img class="wp-image-41">')).toEqual({ ids: [40, 42, 41], children: false });
    expect(contentNeeds("[gallery]").children).toBe(true);
  });
  it("more and nextpage", () => {
    expect(splitPages("a<!--nextpage-->b\n<!--nextpage-->\nc")).toEqual(["a", "b", "c"]);
    const a = new Map<number, AttachmentLite>();
    const o = { postId: 78, postLink: "/?p=78", title: "T", siteUrls: [], attachments: a };
    const teaser = renderContent("Teaser<!--more-->Rest", { ...o, teaser: true });
    expect(teaser).toContain('href="/?p=78#more-78"');
    expect(teaser).toContain("Continue reading T");
    expect(teaser).not.toContain("Rest");
    const full = renderContent("Teaser<!--more-->Rest", o);
    expect(full).toContain('id="more-78"');
    expect(full).toContain("Rest");
  });
  it("sanitizes", () => {
    const o = { postId: 1, postLink: "/", title: "T", siteUrls: ["http://localhost:8080"], attachments: new Map() };
    const html = renderContent('<p onclick="x()">Hi <a href="javascript:alert(1)">x</a><script>alert(1)</script> <a href="http://localhost:8080/?p=12">in</a></p>', o);
    expect(html).not.toContain("onclick");
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("<script");
    expect(html).toContain('href="/?p=12"');
  });
  it("make_clickable", () => {
    expect(makeClickable("see http://a.example now")).toBe('see <a href="http://a.example" rel="nofollow ugc">http://a.example</a> now');
  });
});

describe("comments", () => {
  const c = (id: number, parent: number) => ({ id, postId: 1, parent, author: "a", authorUrl: "", date: "", content: "", type: "comment", byPostAuthor: false });
  it("threads and flattens past the depth", () => {
    const t = thread([c(1, 0), c(2, 1), c(3, 2), c(4, 0)], true, 2);
    expect(t.map((n) => n.comment.id)).toEqual([1, 4]);
    expect(t[0]!.children.map((n) => n.comment.id)).toEqual([2, 3]);
    expect(t[0]!.children[1]!.depth).toBe(2);
    expect(thread([c(1, 0), c(2, 1)], false, 5).length).toBe(2);
  });
  it("titles", () => {
    expect(responsesTitle(1, "X")).toBe("One response to “X”");
    expect(responsesTitle(4, "X")).toBe("4 responses to “X”");
  });
});

describe("lists", () => {
  it("paginate_links numbers", () => {
    expect(pageNumbers(1, 3)).toEqual([1, 2, 3]);
    expect(pageNumbers(7, 14)).toEqual([1, "dots", 5, 6, 7, 8, 9, "dots", 14]);
  });
  it("search terms", () => {
    expect(searchTerms('lisbon "custard tart" -rain')).toEqual({ include: ["lisbon", "custard tart"], exclude: ["rain"] });
  });
});
