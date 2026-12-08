# Performance notes (Phase 7, 2026-12-08)

Measured on the sample data, debug build, MySQL `wordpress` in compose, with `query_log` and
`perf_stats`. "Queries on open" counts SQL statements sent while the page or screen opened
(desktop: per table from the queries feed; web: the queries feed's sequence delta for a full
browser load, which includes the session check, the identity row and the shell's site row and
pending-comments count, about 4 of each total). "Settled" is warm: desktop from the fetch time,
web from navigation start until the screen showed its rows (Playwright).

Budgets: one query per list, tile or dropdown; no repeat within one open; slowest < 100 ms;
idle 0 q/s apart from a declared `refresh:`; stalls < 400 ms; settled < 1 s; sign-in < 1 s.

## Desktop pages (menu/left.yaml)

| Page | Queries on open | Slowest | Settled | Changed |
|---|---|---|---|---|
| Posts (all types) | 1 window (+1 per scrolled page) | 8 ms (56 ms first fetch incl. `after_load` hook) | < 0.1 s | quality: column labels, status colours/labels, type colours, delete confirm |
| Media | 2 (window + tail probe, 4 rows) | 4 ms | < 0.1 s | quality: labels, MIME colours, delete confirm |
| Upload files | 2 (one per binder) | 1 ms | < 0.1 s | quality: labels, state colours |
| Comments | 1 | 6 ms | < 0.1 s | quality: status colours/labels, Empty Spam/Trash and delete confirms |
| Terms | 1 | 2 ms | < 0.1 s | - |
| Term taxonomies | 1 | 2 ms | < 0.1 s | quality: taxonomy colours, delete confirm |
| Term relationships | 1 | 3 ms | < 0.1 s | quality: labels, taxonomy colours |
| Links | 1 (0 rows) | 9 ms | < 0.1 s | quality: Visible Yes/No |
| Users | 1 | 2 ms | < 0.1 s | quality: labels; delete dialog red |
| Post meta | 1 | 3 ms | < 0.1 s | quality: labels, widths |
| Comment meta | 1 (0 rows) | 5 ms | < 0.1 s | quality: "Comment by" dotted column |
| Term meta | 1 (0 rows) | 4 ms | < 0.1 s | quality: labels |
| User meta | 1 | 2 ms | < 0.1 s | quality: labels |
| Options | 2 (100 + 64 rows, paged) | 7 ms | < 0.1 s | quality: autoload colours |
| Appearance | 2 (one per binder) | 2 ms | < 0.1 s | quality: labels; Delete Menu now a red confirm form |

Desktop idle: no page polls (no `refresh_interval`); 0 q/s from the desktop.
`stalls.max_ms`: 1837 ms once, at app start (datasource not yet connected), none during the
measurements.

## Web admin (api:admin, web/admin)

| Screen | Queries on open | Slowest | Settled | Notes |
|---|---|---|---|---|
| Dashboard | ~40 (first), 13 tiles | 11 ms (glance) | < 0.2 s | 6 `COUNT`s for the Activity box's status links (FEEDBACK) |
| Posts list | ~25 | 10 ms | 0.18 s | one `COUNT` per status link (FEEDBACK) |
| Post editor | ~20 | 7 ms (post_edit) | 0.10 s | edit lock taken on open, renewed every 30 s |
| Pages | ~20 | 13 ms | 0.14 s | status counts as Posts |
| Media grid | ~12 | 9 ms | 0.13 s | - |
| Comments | ~20 | 8 ms | 0.13 s | 9 status/type `COUNT`s (FEEDBACK) |
| Users | 17 | 12 ms | 0.11 s | - |
| Settings > General | 13 | 6 ms | 0.12 s | - |
| Menus | 15 | 9 ms | 0.10 s | - |
| Appearance > Styles | 9 | 5 ms | < 0.1 s | - |

Idle with one screen open: about 1.1 q/s on the Dashboard. The declared `refresh: 10` (posts,
pages, post_edit, revisions, post_locks: the stale-query-table workaround already in FEEDBACK)
would be about 0.4 q/s; the rest is Vantage re-reading undeclared query-table entities (`site`,
`glance`, `authors`, `categories`, `post_months`) on each tick, each twice (FEEDBACK, with the
numbers). The `api:admin` feed warns "refresh every 10 s ... use 30 s or more" for the five
entities: kept at 10 s on purpose (coordinator decision; editor freshness after saves).

Sign-in (web admin, `demo`, debug build): 452 ms from "Log In" to the Dashboard.

## Public site (api:site, web/site)

| Screen | Queries on open | Slowest | Settled | Notes |
|---|---|---|---|---|
| Home | 18 | 7 ms (site_post) | 0.11 s | instant entities (settings, navigation, styles, terms, pages) |
| Single post | 21 | 7 ms | < 0.1 s | + comments, attachments, adjacent posts |
| Category | 17 | 7 ms | < 0.1 s | - |
| Search | 9 | 7 ms | < 0.1 s | - |
| Page | 11 | 5 ms | < 0.1 s | - |

Idle with one site screen open: 20 queries a minute (0.3 q/s), all from the declared
`refresh: 30/60`, doubled by Vantage (each `load: instant` entity sends its SQL twice per open
and per tick: `site_global_styles` seq 853/857, FEEDBACK). `api:site` feed: no warnings.
An earlier `site_post` / `site_attachment` fetch of 279 / 238 ms was a one-off cold read;
re-measured at 7 ms and 2-3 ms.

## Fixes

No query-shape fix was needed on our side: every query is 1-13 ms, every list opens with one
query. The misses left (status-link counts, refresh fan-out and doubled queries) are Vantage's
and are in FEEDBACK.md with the numbers. MySQL structure unchanged, no indexes.
