import { describe, expect, it } from "vitest";
import { applyMove, attrPairs, moveBlock, parseMenu, removeAt, toItems } from "./navmenu";

const BS = String.fromCharCode(92);
const MENU = [
  '<!-- wp:navigation-submenu {"label":"About","type":"page","id":34,"url":"http://x/?page_id=34","kind":"post-type"} -->',
  `<!-- wp:navigation-link {"label":"Tom ${BS}u0026amp; Jerry","type":"post","id":20,"url":"http://x/?p=20","kind":"post-type","className":"a"} /-->`,
  "<!-- /wp:navigation-submenu -->",
  "",
  '<!-- wp:search {"label":"Search","buttonText":"Search"} /-->',
  "",
  "<!-- wp:page-list /-->",
].join("\n");

describe("navmenu", () => {
  it("keeps attribute values as raw JSON text in order", () => {
    expect(attrPairs('{"a":"x","b":{"c":[1,"}"]},"d":true}')).toEqual([["a", '"x"'], ["b", '{"c":[1,"}"]}'], ["d", "true"]]);
  });

  it("parses links, submenus and raw blocks", () => {
    const l = parseMenu(MENU);
    expect(l.map((n) => [n.kind, n.depth])).toEqual([["link", 0], ["link", 1], ["raw", 0], ["raw", 0]]);
    expect(l[1]!.label).toBe("Tom &amp; Jerry");
    expect(l[1]!.extra).toEqual([["className", '"a"']]);
    expect(l[2]!.markup).toBe('<!-- wp:search {"label":"Search","buttonText":"Search"} /-->');
  });

  it("sends nested items back", () => {
    const items = toItems(parseMenu(MENU));
    expect(items).toHaveLength(3);
    expect(items[0]!.children![0]).toMatchObject({ kind: "link", type: "post", id: 20, label: "Tom &amp; Jerry", label_is_html: true, url: "http://x/?p=20" });
    expect(items[2]).toEqual({ kind: "raw", markup: "<!-- wp:page-list /-->" });
  });

  it("moves blocks with their children and keeps depths valid", () => {
    const l = parseMenu(MENU);
    const moved = moveBlock(l, 0, 3, 0);   // About (+ child) after Search
    expect(moved.map((n) => n.label ?? n.blockName)).toEqual(["search", "About", "Tom &amp; Jerry", "page-list"]);
    expect(moved.map((n) => n.depth)).toEqual([0, 0, 1, 0]);
    const out = applyMove(l, 1, "out");
    expect(out[1]!.depth).toBe(0);
    expect(removeAt(l, 0)[0]!.depth).toBe(0);
  });
});
