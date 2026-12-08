# 10 Dashboard: questions

## Open
(none: the user asked to proceed without stopping; defaults below)

## Answered (default taken)
- Q1 (Welcome panel text, 2026-12-08): WordPress's copy and artwork are its own. Default: our
  own short text in the same three-column shape, linking to our screens. → specced
- Q2 (Order by drag and arrows): kept, written to `meta-box-order_dashboard` as WordPress does,
  so both apps agree. → specced
- Q3 (Widgets we don't show, Site Health and Events and News): their ids stay untouched in the
  stored lists. → specced
- Q4 (Avatars in Recent Comments): initials (chunks.md "Avatars: initials, no Gravatar"). →
  specced

## Implementer decisions (2026-12-08, second implementer)
- I1 Server side was in place (`dashboard_prefs_get`, `dashboard_box_toggle/collapse/move`,
  `welcome_panel_set`, lib/dashboard.rhai); they were missing from `api/admin.yaml` and had no
  screen. Added to the API and to the desktop User meta page toolbar (param dialogs; "Dashboard
  preferences" shows the stored values in a toast).
- I2 `admin_post.content_preview` added (recent-drafts.md SQL) and exposed on `posts`; `posts`
  also filters by `ID`.
- I3 Web Dashboard (pages/Dashboard.tsx, pages/dashboard/Widgets.tsx, lib/dashboardLayout.ts):
  boxes placed by the stored `meta-box-order_dashboard` (default places when none: Site Health
  first for administrators), Move up/down compute column + position in the full stored list (ids
  we don't show keep their places), HTML5 drag of a box header onto a box (insert before) or a
  column (end); columns 3 and 4 appear when they hold a box, and as "Drag boxes here" areas while
  dragging. Every change writes one box through its action and the page takes the answered map.
- I4 Screen Options lists At a Glance, Activity, Quick Draft and (administrators) Welcome; the
  Welcome checkbox calls `welcome_panel_set`.
- I5 Activity: comment row actions reuse chunk 04's `moderate()` / `reply()`; Trash and Spam
  leave an in-place "Comment by X moved to the Trash. Undo" row until the page is left. The
  excerpt is made in the page from `comment_content` (tags stripped, 20 words) rather than a new
  SQL column. Titles always link to the editor (feature `partly`).
- I6 `/` now lands on `/dashboard` for everyone (ends chunk 01's D15).
- I7 Live check: collapsing At a Glance wrote `closedpostboxes_dashboard =
  a:1:{i:0;s:19:"dashboard_right_now";}` for user 1 (WordPress's exact shape); expanded again.

## Notes for other chunks (not questions)
- 01: `admin_post` gets `content_preview` (recent-drafts.md); the Screen Options panel and the
  Quick Draft widget are 01's; Recent Drafts renders inside it.
- 04: the comments entity needs the columns listed in activity-widget.md; the dashboard calls
  04's moderation actions and counts.
- 06: `admin_site` gets `date_format`, `time_format`, `gmt_offset`, `timezone_string`,
  `admin_email`.
- 05: "Publishing Soon"/"Recently Published"/comments filtered by what the user may read/edit.

## Test records (in the original)
None (read only; the dashboard was fetched with curl as demo).
