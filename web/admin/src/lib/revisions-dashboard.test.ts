import { describe, expect, it } from "vitest";
import { dashboardDate, humanTimeDiff, siteNow, trimWords } from "./wpdate";
import { dropTarget, moveTarget, placedBoxes, storedOrder, type DashboardPrefs } from "./dashboardLayout";
import { fieldsDiffer, normalizeWs } from "./normalize";
import { splitDiff } from "../components/Revisions";

describe("wpdate", () => {
  it("words time differences as human_time_diff", () => {
    expect(humanTimeDiff(0, 30_000)).toBe("30 secs");
    expect(humanTimeDiff(0, 60_000)).toBe("1 min");
    expect(humanTimeDiff(0, 3 * 3600_000)).toBe("3 hours");
    expect(humanTimeDiff(0, 15 * 86400_000)).toBe("2 weeks");
  });
  it("dates the Activity lines", () => {
    const now = "2026-12-08 10:00:00";
    expect(dashboardDate("2026-12-08 02:56:00", now)).toBe("Today, 2:56 am");
    expect(dashboardDate("2026-12-09 16:46:00", now)).toBe("Tomorrow, 4:46 pm");
    expect(dashboardDate("2026-12-12 16:46:00", now)).toBe("Dec 12th, 4:46 pm");
    expect(dashboardDate("2027-03-05 09:30:00", now)).toBe("Mar 5th 2027, 9:30 am");
    expect(dashboardDate("2026-12-31 23:00:00", "2026-12-30 10:00:00")).toBe("Tomorrow, 11:00 pm");
  });
  it("takes the site's offset, not the browser's zone", () => {
    expect(siteNow(120, Date.parse("2026-12-08T23:30:00Z"))).toBe("2026-12-09 01:30:00");
  });
  it("trims words", () => {
    expect(trimWords("one two three", 2)).toBe("one two…");
    expect(trimWords("one two", 2)).toBe("one two");
  });
});

describe("dashboard layout", () => {
  const none: DashboardPrefs = { hidden: "", closed: "", normal: "", side: "", column3: "", column4: "", welcome: 1 };
  it("uses the default places when nothing is stored", () => {
    const o = storedOrder(none, true);
    expect(o.normal).toEqual(["dashboard_site_health", "dashboard_right_now", "dashboard_activity"]);
    expect(placedBoxes(o).side).toEqual(["dashboard_quick_press"]);
  });
  it("moves among visible boxes, skipping ones we don't show", () => {
    const o = storedOrder(none, true);
    const vis = placedBoxes(o);
    // Up from At a Glance: before nothing visible -> end of no previous column
    expect(moveTarget(o, vis, "dashboard_right_now", "up")).toBeNull();
    expect(moveTarget(o, vis, "dashboard_activity", "up")).toEqual({ column: "normal", position: 1 });
    expect(moveTarget(o, vis, "dashboard_right_now", "down")).toEqual({ column: "normal", position: 2 });
    expect(moveTarget(o, vis, "dashboard_activity", "down")).toEqual({ column: "side", position: 0 });
    expect(moveTarget(o, vis, "dashboard_quick_press", "up")).toEqual({ column: "normal", position: 3 });
  });
  it("drops before a box or at the end", () => {
    const o = storedOrder(none, false);
    expect(dropTarget(o, "dashboard_quick_press", "normal", "dashboard_activity")).toEqual({ column: "normal", position: 1 });
    expect(dropTarget(o, "dashboard_right_now", "side", null)).toEqual({ column: "side", position: 2 });
  });
});

describe("revisions", () => {
  it("normalizes whitespace like normalize_whitespace", () => {
    expect(normalizeWs("  a \t b\r\n\r\nc ")).toBe("a b\nc");
    expect(fieldsDiffer({ post_title: "x ", post_content: "a\r\nb" }, { post_title: "x", post_content: "a\nb", post_excerpt: "" })).toBe(false);
  });
  it("splits a diff into Removed and Added rows", () => {
    const rows = splitDiff("one\ntwo\nthree", "one\n2\nthree\nfour");
    expect(rows.map(([l, r]) => [l.kind, r.kind])).toEqual([
      ["context", "context"], ["deleted", "added"], ["context", "context"], ["empty", "added"],
    ]);
  });
});
