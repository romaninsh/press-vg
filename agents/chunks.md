# Chunks

Survey of WordPress 7.1.5 (`refs/wordpress`) and its database (`wordpress`, prefix `wp_`,
db_version 61833), 2026-12-08. Scope: core admin as a wp-admin look-alike (React), a classic-style
editor instead of the block editor, a public React site modelled on Twenty Twenty-Five, the
desktop app with a plain page per table. No plugins.

Sizes are **ours**, estimated after what Vantage already gives (sign-in through `session:`,
binder pages on the desktop, list/filter/sort/paging on the server, access rules): screens of the
web admin or public site / WordPress tables touched / lines of backend (YAML + Rhai) + frontend
(React/TS/CSS). The original's lines for the same area are in each section for scale. The
features count is a first guess; analysts fill `features.md`.

| # | chunk | status | features | depends on | size (screens / tables / lines) | PR |
|---|---|---|---|---|---|---|
| 01 | Posts (with sign-in, admin shell, minimal dashboard, categories, tags) | built | see features.md | | 8 / 8 / 1,600 + 6,500 | |
| 02 | Pages | built | see features.md | 01 | 2 / 2 / 250 + 700 | |
| 03 | Media library (and featured image) | built | see features.md | 01 | 3 / 2 / 1,000 + 2,500 | |
| 04 | Comments (moderation) | built | see features.md | 01 | 2 / 3 / 700 + 1,800 | |
| 05 | Users, profile and roles | built | see features.md | 01 | 4 / 3 / 1,000 + 1,800 | |
| 06 | Settings (General, Writing, Reading, Discussion, Media, Permalinks, Privacy) | built | see features.md | 01 | 7 / 2 / 500 + 1,500 | |
| 07 | Public site (Twenty Twenty-Five look) | built | see features.md | 01, 02 (03, 04 for images and comments) | 9 / 8 / 900 + 4,000 | |
| 08 | Revisions, autosave and post locks | built | see features.md | 01 | 1 / 2 / 500 + 1,200 | |
| 09 | Menus (site navigation) | built | see features.md | 02, 07 | 1 / 5 / 500 + 1,400 | |
| 10 | Dashboard widgets | built | see features.md | 01, 04 | 0 (extends 1) / 4 / 200 + 700 | |
| 11 | Appearance: themes, site identity, widgets (as far as TT5 needs) | built | see features.md | 07, 09 | 2 / 2 / 300 + 1,000 | |

Total: about 39 screens, all 12 tables (`wp_links` only if Links is chosen), roughly 7,500 lines
of backend and 23,000 of frontend. Most of the frontend weight is the wp-admin look (shell,
list table, meta boxes, CSS), built once in chunk 01 and reused.

## Database (row counts, 2026-12-08, a fresh install)

| table | rows | chunks |
|---|---|---|
| wp_posts | 9 (post publish 1, auto-draft 1; page publish 1, draft 1, auto-draft 3; wp_global_styles 1; wp_navigation 1) | 01, 02, 03, 07, 08, 09 |
| wp_postmeta | 5 (`_wp_page_template`, `_edit_lock`) | 01, 02, 03, 08, 09 |
| wp_terms | 2 | 01, 09, 11 |
| wp_term_taxonomy | 2 (category 1, wp_theme 1) | 01, 09, 11 |
| wp_term_relationships | 2 | 01, 09 |
| wp_termmeta | 0 | 01 (read only) |
| wp_comments | 1 | 04, 07 |
| wp_commentmeta | 0 | 04 |
| wp_users | 1 (hash `$wp$…`, WordPress 6.8+ bcrypt) | 01, 05 |
| wp_usermeta | 20 (`wp_capabilities`, `session_tokens`, `admin_color`, `wp_persisted_preferences`, …) | 01, 05 |
| wp_options | 153 | 01, 06, 07, 09, 11 |
| wp_links | 0 | Around the request (Links) |

The sample data is almost empty. Chunk 01 should seed realistic posts, categories and tags
through WordPress's own UI (or its importer) so both apps show the same records.

## 01 Posts (with sign-in, admin shell, minimal dashboard, categories, tags)

What the user asked to see first. Covers: sign-in against `wp_users` with WordPress's password
hashes (Vantage `session:` and the sign-in action, nothing else); who the person is
(display name, role from `wp_capabilities`, admin colour scheme default only); the admin shell
(left sidebar menu with only built chunks' entries, collapse, admin bar with site name, "+ New",
howdy menu with sign-out); a minimal Dashboard (At a Glance counts, Quick Draft); Posts.

Posts features: list table (columns Title, Author, Categories, Tags, Comments, Date; status
views All/Mine/Published/Drafts/Pending/Scheduled/Private/Trash with counts; filter by month and
category; search; sort; paging; Screen Options for per-page and columns, kept in `wp_usermeta`);
row actions (Edit, Quick Edit, Trash, Restore, Delete Permanently, View/Preview); bulk actions
(Edit in bulk, Move to Trash, Restore, Delete); Quick Edit (title, slug, date, author,
password/private, categories, tags, status, sticky, comments allowed). The editor: title,
permalink slug, content with Visual/Text tabs, Publish box (Save Draft, Preview, status,
visibility incl. password and sticky, publish date and scheduling, Move to Trash, Publish/Update),
Categories box (tree, add new), Tags box (add, remove, choose from most used), Excerpt, Discussion
(allow comments/pings), Slug, Author, Featured image (placeholder until 03). Save rules to rebuild:
unique slug per type and parent, `post_date_gmt`/`post_modified(_gmt)`, `guid`, default category,
term counts in `wp_term_taxonomy.count`, trash metadata (`_wp_trash_meta_status`,
`_wp_trash_meta_time`), sticky posts in the `sticky_posts` option, auto-draft on "Add New",
scheduled posts (`future`) published when their date passes.

Categories and Tags: list with add form beside it (name, slug, parent for categories,
description), row actions, quick edit, bulk delete, edit term screen, post counts, default
category cannot be deleted, posts moved to the default category when theirs is deleted.

Screens (web admin): Sign in, Dashboard, Posts, Edit/Add post, Categories, Edit category,
Tags, Edit tag. Desktop: binder pages over all 8 tables.
Tables: wp_users, wp_usermeta, wp_posts, wp_postmeta, wp_terms, wp_term_taxonomy,
wp_term_relationships, wp_options (read: site name, date/time formats, posts per page,
default category, sticky posts).
Original lines: posts admin 10.4k, posts core 27.5k (incl. query, kses, formatting), posts REST
4.1k, terms 13.1k, auth and capabilities 13.6k, shell 3.4k, dashboard 2.4k, admin JS for these
5.3k, admin CSS 34.6k (all screens).
Ours: backend 1,600 (tables, hooks for slug/dates/counts, bulk and quick-edit actions, the
scheduling workflow, the API), frontend 6,500 (shell and wp-admin styles 2,500, list table
component 1,200, editor and meta boxes 1,800, terms screens 600, sign-in and dashboard 400).

## 02 Pages

Pages list (hierarchy shown with dashes, parent, order, no categories/tags), the editor from 01
with a Page Attributes box (parent, template, order), front-page/posts-page labels in the list.
Screens: Pages, Edit/Add page. Tables: wp_posts, wp_postmeta (`_wp_page_template`).
Original: shares 01's code; page-specific about 2.3k. Ours: 250 + 700.

## 03 Media library (and featured image)

Library in grid and list modes (filter by type and month, search, bulk select and delete),
upload (drag and drop, multiple files), attachment details (title, alt text, caption,
description, URL, uploaded to), "Insert media" and "Set featured image" dialogs in the editor,
image sizes generated on upload (thumbnail, medium, medium_large, large) recorded in
`_wp_attachment_metadata`, files under `wp-content/uploads/YYYY/MM`.
Screens: Media library, Add media, Edit media (plus two dialogs in the editor).
Tables: wp_posts (`attachment`), wp_postmeta (`_wp_attached_file`, `_wp_attachment_metadata`,
`_wp_attachment_image_alt`, `_thumbnail_id` on posts).
Original: admin 11.0k, core 9.5k, REST 3.5k. Ours: 1,000 + 2,500.

## 04 Comments (moderation)

Comments list (views All/Mine/Pending/Approved/Spam/Trash with counts; filter by type; search;
columns Author with email/IP, Comment, In response to, Submitted on), row actions (Approve,
Unapprove, Reply, Quick Edit, Edit, Spam, Trash, Restore), bulk actions, edit comment screen,
pending count bubble in the menu, `comment_count` on the post kept up to date, comments column on
the Posts list.
Screens: Comments, Edit comment. Tables: wp_comments, wp_commentmeta, wp_posts (`comment_count`).
Original: admin 2.9k, core 9.4k, REST 2.2k. Ours: 700 + 1,800.

## 05 Users, profile and roles

Users list (role views with counts, search, change role, bulk delete with "attribute content to"),
Add user, Edit user, Profile (first/last name, nickname, display name as, email, website, bio,
admin colour scheme, toolbar on site, new password, sessions "log out everywhere"). The five roles
(Administrator, Editor, Author, Contributor, Subscriber) and their capabilities applied across
chunks 01 to 04: authors edit only their own posts, contributors submit for review (`pending`),
subscribers reach only their profile.
Screens: Users, Add user, Edit user, Profile. Tables: wp_users, wp_usermeta, wp_options
(`wp_user_roles`).
Original: admin 4.1k, REST 1.7k, plus part of 01's auth code. Ours: 1,000 + 1,800.

## 06 Settings

General (title, tagline, URLs, admin email, membership, default role, language, time zone,
date/time formats, week starts on), Writing (default category, default post format), Reading
(homepage shows posts or a static page, posts per page, feed items, search engine visibility),
Discussion (comment rules, moderation, blocklist, avatars), Media (image sizes, year/month
folders), Permalinks (structure, category and tag bases), Privacy (privacy policy page).
Screens: 7. Tables: wp_options, wp_posts (page pickers).
Original: 3.1k admin, 0.3k REST. Ours: 500 + 1,500.

## 07 Public site (Twenty Twenty-Five look)

A React SPA reading the database through the API, anonymous sessions: home (latest posts, or a
static front page per Reading settings), single post (with categories, tags, author, date,
previous/next, comments), page, archives by category, tag, author and date, search results,
comments list (threaded) and comment form (writing a comment as WordPress does, held for
moderation per Discussion settings), 404, header (site title, tagline, navigation) and footer,
password-protected posts, sticky posts first, URLs following the permalink structure
(currently plain `?p=`). Content HTML shown as saved; block-editor comments ignored.
Screens: Home, Single, Page, Category, Tag, Author, Date archive, Search, 404.
Tables: wp_posts, wp_postmeta, wp_terms, wp_term_taxonomy, wp_term_relationships, wp_users
(public fields only), wp_comments, wp_options.
Original: TT5 theme 16.1k (templates, parts, 98 patterns, 12 style variations) plus the
template loader, query and comment-template code in core. Ours: 900 + 4,000.

## 08 Revisions, autosave and post locks

Revisions box in the editor, the compare screen (slider, two revisions, restore), a revision row
(`revision` post) on every content change, autosave while editing (one per user per post) with
"There is an autosave more recent" notice, the edit lock (`_edit_lock`, "X is currently
editing", take over).
Screens: Revisions. Tables: wp_posts (`revision`), wp_postmeta (`_edit_lock`, `_edit_last`).
Original: 3.3k plus heartbeat. Ours: 500 + 1,200.

## 09 Menus (site navigation)

Appearance > Menus: create menus, add pages, posts, categories and custom links, order and nest
by drag, assign to the header location; the public header reads it. See Q3: TT5 is a block theme
and stores its header in a `wp_navigation` post; the classic screen writes `nav_menu` terms and
`nav_menu_item` posts.
Screens: Menus. Tables: wp_terms, wp_term_taxonomy, wp_term_relationships, wp_posts
(`nav_menu_item` or `wp_navigation`), wp_postmeta (`_menu_item_*`), wp_options (`theme_mods_*`).
Original: 5.8k admin and core, 1.9k REST. Ours: 500 + 1,400.

## 10 Dashboard widgets

The rest of the dashboard: Activity (recently published, upcoming scheduled, recent comments
with moderation links), Quick Draft's recent drafts, Welcome panel (dismissable, kept in
`wp_usermeta`), screen options to hide widgets. Site Health status and the Events and News
widget are in "Around the request".
Screens: extends Dashboard. Tables: wp_posts, wp_comments, wp_usermeta, wp_options.
Original: dashboard 2.4k. Ours: 200 + 700.

## 11 Appearance: themes, site identity, widgets

Only as far as the TT5 look needs (Q3): site title, tagline, site icon and logo; a choice of the
TT5 style variations (colours and fonts) if wanted; widget areas do not exist in a block theme,
so Widgets is likely not needed. Themes screen with one theme is close to empty.
Screens: Themes (style variations), Site identity. Tables: wp_options, wp_posts
(`wp_global_styles`).
Original: themes 10.0k, customizer 6.5k, widgets 3.7k. Ours: 300 + 1,000.

## Around the request

Recommendation first; the user picks.

| item | what it is in WordPress | original lines | recommendation |
|---|---|---|---|
| Lost password, password reset by email | wp-login.php actions, `user_activation_key` | part of 13.6k auth | add after emails exist; until then admins set passwords in 05 |
| Registration ("Anyone can register") | wp-login.php?action=register, option `users_can_register` | part of auth | leave out |
| Emails (new user, password change, comment notifications, moderation notices) | `wp_mail` calls across core | spread | leave out for now; one outbox workflow later if wanted |
| Cron | `wp-cron.php`, `cron` option: scheduled posts, cleanup of auto-drafts and trash after 30 days, update checks | 1.6k | only scheduled publishing (in 01) and trash/auto-draft cleanup (a workflow, small) |
| Site Health | status tests and debug info | 6.4k | leave out |
| Tools: Import / Export (WXR) | export.php, importers are plugins | 1.5k | Export: maybe later (XML file); Import: leave out (a plugin in WordPress) |
| Updates | update-core.php, auto-updates | 6.4k | leave out (no updates of core in a rebuild) |
| Privacy tools (export/erase personal data) | `user_request` posts, emails | 1.5k | leave out; privacy policy page picker stays in 06 |
| Application passwords | per-user API passwords in `wp_usermeta` | 1.7k | leave out; Vantage machine tokens if scripts need access |
| Pingbacks and trackbacks | XML-RPC pings, `to_ping`/`pinged` columns | part of xmlrpc | leave out; keep columns untouched, "Allow pings" checkbox stored only |
| XML-RPC | xmlrpc.php | 7.4k | leave out |
| oEmbed and embeds | turning URLs in content into players | ~2k | leave out; URLs show as links on the public site |
| Shortcodes (`[gallery]`, `[caption]`, `[embed]`) | rendering in content | ~1k | render `[caption]` and `[gallery]` on the public site, others as text (Q7) |
| RSS/Atom feeds, sitemaps, robots.txt | `/feed`, `wp-sitemap.xml` | ~3k | ask; an SPA can't serve XML, would need a small REST route |
| Multisite (network admin, My Sites) | ms-*.php, network/ | 8.3k | leave out |
| Block editor, block patterns, templates, template parts, Site Editor, Global Styles, Fonts library | site-editor.php, font-library.php, REST templates/patterns/fonts | large | leave out (user decision: no block editor) |
| Customizer, Header, Background | customize.php | 6.5k | leave out (not used by block themes) |
| Plugins and theme/plugin file editors | plugins.php, theme-editor.php | - | out (user decision) |
| Links (blogroll) | link-manager.php, `wp_links` (0 rows; hidden by default since 3.5) | 2.1k | leave out |
| Settings > Connectors (new in 7.x) | options-connectors.php, AI provider keys | small | leave out |
| Abilities API, icons REST, URL details | REST abilities/icons/url-details controllers | ~2k | leave out |
| Gravatar avatars | md5 of email to gravatar.com | small | ask (external service); default: initials |
| Events and News dashboard widget | fetches wordpress.org | small | leave out |
| Help tabs, pointers, About/Credits/Freedoms pages | admin help | small | leave out |
| Admin colour schemes (9) | `admin_color` | CSS | default scheme only; maybe later |
| Post formats, custom fields box, Press This | editor extras | small | Custom fields box: ask; others leave out |
| Search engine visibility, Heartbeat session expiry modal | | small | visibility is an option in 06; expiry modal leave out |

## Answers (2026-12-08; the user said "proceed until full completion", so the recommendations
## were taken unless noted)

- Q1: sign-in accepts `demo` for every user until Vantage has a WordPress scheme (user's
  choice; FEEDBACK.md). user_pass is never written; "set password" in 05 is postponed.
- Q2: `lib/php_serialize.rhai` (serialize / unserialize in Rhai), used for every serialized value.
- Q3: (b) a simple editor over the `wp_navigation` post's links; Widgets left out.
- Q4: TipTap (or similar) for Visual; Text tab edits raw HTML; block comments kept untouched when
  the Text tab is used; when Visual edits a block post, the block comments are dropped and a
  notice says so.
- Q5: administrators and editors only until 05; 05 brings the five roles.
- Q6: uploads live in `data/uploads/YYYY/MM`, mounted into the reference WordPress as
  `wp-content/uploads`; sizes generated on upload if Vantage can resize, otherwise original only
  with `_wp_attachment_metadata` listing no sizes (FEEDBACK.md). No image editing.
- Q7: `[caption]` and `[gallery]` rendered; other shortcodes shown as text; no oEmbed.
- Q8: the site reads `permalink_structure` and supports WordPress's standard structures (plain,
  day and name, month and name, numeric, post name, custom with the usual tags).
- Q9: two APIs and web apps: `admin` (session) and `site` (anonymous).
- Q10: done (tests/wp-seed.php).
- Around the request: every item left out, except scheduled publishing (01) and trash /
  auto-draft cleanup (a workflow, in 08). Feeds and sitemaps left out. Avatars: initials, no
  Gravatar. Custom fields box: left out (the desktop has post meta).

## Open questions

- Q1 Password hashes: the user's hash is WordPress 6.8+ `$wp$` (bcrypt of a base64 HMAC-SHA384
  of the password); older sites also have phpass `$P$B…` and plain MD5. Does Vantage's
  `password_schemes` verify and write `$wp$`? If not, sign-in is blocked: FEEDBACK.md entry
  before chunk 01 is built.
- Q2 PHP-serialized values: `wp_capabilities`, `session_tokens`, `wp_user_roles`, `sticky_posts`,
  `theme_mods_*`, `_wp_attachment_metadata`, `_wp_trash_meta_*` widgets and most array options are
  PHP `serialize()` text. Reading and writing them exactly as WordPress does needs a serialize
  helper in Rhai (`lib/php_serialize.rhai`) or framework support. Decide in chunk 01.
- Q3 Menus, Widgets, Site Editor: TT5 is a block theme; its header navigation lives in a
  `wp_navigation` post as block markup, and it has no widget areas. Options: (a) a classic Menus
  screen writing `nav_menu_item` rows that our site reads (WordPress's TT5 would not show them
  without a fallback), (b) a simple editor over the `wp_navigation` post's links, (c) the header
  lists published pages and nothing is editable. Recommendation: (b), Widgets left out.
- Q4 The rich-text editor: which library for the Visual tab (recommended TipTap or similar), and
  posts written by the block editor: keep their `<!-- wp:... -->` comments untouched when saved
  from the Text tab (recommended), or strip them.
- Q5 Roles in chunk 01: let only Administrators and Editors in until chunk 05 (recommended), or
  build per-role rules for posts from the start.
- Q6 Media: generate the intermediate image sizes on upload like WordPress (needs image
  resizing in Vantage), or store only the original and let the site scale it. Image editing
  (crop, rotate, scale) recommended left out.
- Q7 Public site content: which shortcodes and embeds to render.
- Q8 Pretty permalinks: the install uses plain links (`?p=123`). Should the SPA support every
  permalink structure WordPress offers, or only plain and "Post name"?
- Q9 Where the web admin and the public site live: one API and one web app with `/wp-admin` routes,
  or two APIs (admin with sessions, public anonymous) and two web apps. Recommended: two.
- Q10 Sample data: seed posts, pages, comments and users through WordPress's UI now, so chunks can
  be compared side by side.
