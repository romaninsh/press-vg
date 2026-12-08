# Press

**WordPress's admin and a public site, rebuilt on Vantage, on an unchanged WordPress database.**

Press reads and writes a WordPress 7.1 database as it is. Rows Press writes open in WordPress, and
WordPress's rows open in Press, while both run at the same time. The admin is a wp-admin look-alike
in React; the public site is a React app in the Twenty Twenty-Five look. There is no PHP and no
server-side rendering.

> **Not production ready.** Press is an experiment: how far does a Vantage rebuild of a large,
> well-known application get, and how fast? Sign-in still uses a shared development password
> (see [Status](#status)). No plugins run.

Built in **about 5 hours** of wall-clock time, in one session, by one person directing AI agents
on [Vantage](https://github.com/romaninsh/vantage). It is written as a comparison with
[HyScribe](https://hyscribe.com), a WordPress replacement written in Rust.

- [Screenshots](docs/SCREENSHOTS.md): 16 screens side by side with WordPress, 10 more of Press
- [Features, every one](docs/FEATURES.md): 282 features checked off, with the WordPress
  behaviour behind each
- [Tests, every one](docs/TESTS.md): 226 scenarios, 300 steps, 20 access cases, 48 unit tests
- [How it was built](agents/README.md): specs, decisions and progress, chunk by chunk
- [Vantage gaps found](FEEDBACK.md): 19 things the framework couldn't do yet

## Screenshots

WordPress on the left, Press on the right, on the same database.
[All screens side by side](docs/SCREENSHOTS.md).

| WordPress | Press |
|---|---|
| ![WordPress posts list](docs/screenshots/posts-wordpress.png) | ![Press posts list](docs/screenshots/posts-press.png) |
| ![WordPress public post](docs/screenshots/site-post-wordpress.png) | ![Press public post](docs/screenshots/site-post-press.png) |

| Press: the classic editor | Press: Dashboard |
|---|---|
| ![Press post editor](docs/screenshots/post-editor-press.png) | ![Press dashboard](docs/screenshots/dashboard-press.png) |

## Why

WordPress's own code is PHP that's twenty years old. Rewriting it is a common thought, and
HyScribe shows what a careful Rust rewrite looks like after months of work. Press asks a narrower
question: when the application is described rather than programmed (tables, rules, actions,
screens), how much of WordPress can be rebuilt in a day, and how close to WordPress does it
behave?

## Status

What works today, and what does not.

### Works today

| Area | What you get |
|---|---|
| **Same database** | WordPress's 12 tables, unchanged: no new tables or columns, no migration. Press and a stock WordPress 7.1.5 run side by side on one MySQL |
| **Written as WordPress writes** | Every save reproduces WordPress's rows: slugs, local and GMT dates, `guid`, term counts, trash meta, serialized PHP values, revisions, `_edit_lock`, attachment metadata. Checked by opening Press's writes in WordPress |
| **Admin: Posts** | List table with status views, search, month and category filters, sorting, paging, Quick Edit, Bulk Edit, Screen Options, sticky, trash, restore, delete, Empty Trash. Editor with Visual and Text tabs, Publish box (status, visibility, password, schedule), Categories, Tags, Excerpt, Discussion, Author, Featured image |
| **Admin: Pages** | Hierarchical list with parent, order and template, front page and posts page labels, Page Attributes |
| **Admin: Media** | Grid and list library, drag-and-drop upload, the six WordPress image sizes and `-scaled` copies (ImageMagick), edit details, attach and detach, Insert Media and Set Featured Image in the editor |
| **Admin: Comments** | Views with counts, approve, unapprove, reply, quick edit, spam, trash, restore, delete, pending bubbles, comments box in the editor |
| **Admin: Users and roles** | The five roles and their capabilities, read from `wp_user_roles` and `wp_capabilities`. Users list with role views, add, edit, change role, delete with "attribute content to", Profile, "log out everywhere" |
| **Admin: Settings** | General, Writing, Reading, Discussion, Media, Permalinks and Privacy, each field stored as WordPress stores it |
| **Admin: Appearance** | Header navigation editor (writes the `wp_navigation` block markup Twenty Twenty-Five reads), the nine Twenty Twenty-Five style variations, site title, tagline, logo and icon |
| **Admin: Revisions, autosave, locks** | A revision on every content change, compare screen with restore, autosave every minute, "X is currently editing" with take over |
| **Admin: Dashboard** | At a Glance, Activity, Quick Draft with recent drafts, Welcome panel, boxes that hide, collapse and move, saved as WordPress saves them |
| **Public site** | Home (latest posts or a static front page), posts, pages, category, tag, author and date archives, search, 404, threaded comments, the comment form with WordPress's submission rules, password-protected posts, every permalink structure, the chosen style variation |
| **Scheduled work** | Scheduled posts published when due; auto-drafts older than 7 days and trash older than 30 days removed |
| **Desktop app** | A Vantage page over every WordPress table, for reviewing and fixing data, with every admin action reachable |

### Not supported yet

| Area | Why |
|---|---|
| **Real passwords** | Everyone signs in with the development password `demo`. Vantage didn't verify WordPress's `$wp$` / phpass hashes when this was built; a newer Vantage does, and wiring it in is the next step |
| **Block editor, Site Editor** | Left out by choice: the editor is the classic one. Block markup in existing posts is kept and shown |
| **Plugins** | Out of scope. No PHP runs |
| **WordPress REST API, XML-RPC** | Press serves its own API (Vantage over WebSocket), not WordPress's routes |
| **Lost password, registration, e-mail** | Press sends no mail |
| **Feeds, sitemaps, oEmbed** | A browser app can't serve them; left out |
| **Multisite** | Left out |
| **Widgets, Customizer, theme switching** | Twenty Twenty-Five has no widget areas; Press has one look |
| **Byte-identical pages** | The public site looks like Twenty Twenty-Five but is rendered by React, not by WordPress's templates |
| **Partly done** | 16 features, each with its reason in [FEATURES.md](docs/FEATURES.md), e.g. per-block style details, `-word` in search, comment IPs |

## Press and HyScribe

HyScribe and Press start from the same idea (keep the WordPress database, replace the runtime)
and make opposite choices. HyScribe is a drop-in: same URLs, same HTML byte for byte, WordPress's
REST API, block editor, a plugin SDK. Press keeps WordPress's data and its admin workflow and
replaces everything else with a described application and two React apps.

HyScribe figures are from [hyscribe.com](https://hyscribe.com) and its
[repository](https://github.com/hyscaler/HyScribe) on 2026-12-08 (v0.2.4). HyScribe publishes no
effort figures or line counts, so none are given for it here.

### Features

| | WordPress 7.1 | HyScribe 0.2.4 | Press |
|---|---|---|---|
| Runs on an unchanged WordPress database | ✅ | ✅ | ✅ |
| Switch back to WordPress | | ✅ checked by its suite | ✅ runs beside it, live |
| MySQL 8 / MariaDB | ✅ | ✅ both | MySQL 8.4 |
| Public site | PHP themes | ✅ block themes 2022–2025, byte for byte | ✅ React, Twenty Twenty-Five look, 9 style variations |
| Classic themes | ✅ | in progress | ❌ |
| Block editor, Site Editor | ✅ | ✅ | ❌ (classic editor by choice) |
| Admin: posts, pages, media, comments, terms, users, settings | ✅ | ✅ | ✅ |
| Admin: Appearance > Menus | ✅ | ❌ (501) | ✅ (navigation block editor) |
| Admin: Customizer, widgets | ✅ | ❌ | ❌ |
| Revisions compare, autosave, edit locks | ✅ | ✅ (block editor) | ✅ |
| Dashboard widgets, Screen Options | ✅ | not stated | ✅ |
| Roles and capabilities | ✅ | ✅ (12,980 oracle cases) | ✅ (5 roles, capability checks on every action) |
| WordPress password hashes | ✅ | ✅ | ❌ yet (shared dev password) |
| Lost password, registration | ✅ | ✅ | ❌ |
| Comments and moderation | ✅ | ✅ | ✅ (WordPress's submission rules in order) |
| Media | ✅ | ✅ broad: images, office files, PDF, audio and video metadata | ✅ images with all sizes; other files stored, no previews |
| E-mail | ✅ | ✅ via SMTP | ❌ |
| Scheduled jobs | ✅ WP-Cron | ✅ six core jobs | ✅ scheduled publishing, trash and auto-draft cleanup |
| REST API | ✅ | ✅ most core routes | ❌ (its own WebSocket API) |
| Plugins | ✅ PHP | early: WebAssembly SDK, no popular plugin ported | ❌ |
| Multisite, XML-RPC | ✅ | ❌ | ❌ |
| Data console over every table | | ❌ | ✅ (Vantage desktop) |

### How it was built

| | HyScribe | Press |
|---|---|---|
| Language | Rust | Vantage YAML and Rhai (backend), TypeScript and React (admin and site) |
| Structure | 24 crates | 56 tables, 95 actions, 3 workflows, 8 Rhai libraries (272 functions), 2 APIs, 16 desktop pages, 2 web apps |
| Code size | not published | backend 10,200 lines (YAML 6,600, Rhai 3,500); web 22,100 lines (admin 17,500, site 4,500) |
| History | 2,047 commits; dated work from 2026-10-27 | one session on 2026-12-08 |
| Effort | not published | **about 4 h 56 min** wall clock: 8 h 54 min from empty folder to handover, less a 3 h 58 min stall on a test-runner bug in Vantage (fixed the same day) |
| How | Rust, PHP WordPress as the test oracle; agent instruction files in the repo | one person directing AI agents: a surveyor, analysts writing specs from WordPress's code and database, implementers building from the specs only |
| Specs | ADRs 0001–0028, PROGRESS.md | 90 spec files, 7,800 lines, one per feature, in `agents/` |

### How it is checked

| | HyScribe | Press |
|---|---|---|
| Tests | 2,026 passing | 300 scenario steps (226 scenarios), 20 access cases, 48 unit tests |
| Against WordPress | thousands of cases answered by PHP per component; pages byte for byte; switch-back suite | analysts recorded WordPress's rows before and after each action, and the scenarios assert those rows; live writes opened in the running WordPress |
| Coverage | 100% lines, regions, functions | every business rule has a scenario; every role has access cases |
| Mutation, fuzzing | cargo-mutants, a fuzz target per parser | none |
| Speed | no claims before 1.0 | every screen under 0.2 s to data, slowest query 13 ms ([NOTES.md](NOTES.md)) |

What the comparison says: HyScribe is the deeper rewrite. It is byte-compatible, covers the block
editor and the REST API, and is tested far harder. Press covers a wider admin surface for its
size (Menus, Styles and the Dashboard included), and it took hours rather than months. Its depth
is in the rules: each save writes the same rows WordPress writes.

## Quickstart

You need [Vantage](https://github.com/romaninsh/vantage) and Docker.

1. Open this folder in Vantage. `composer.yaml` starts:
   - `mysql`: the WordPress database;
   - `wordpress`: a stock WordPress on http://localhost:8080 over the same database, for
     comparison only (Press never calls it);
   - `magick`: ImageMagick, for uploads and image sizes.
2. Install WordPress at http://localhost:8080 once, then add sample content:
   `docker compose -p <project> -f composer.yaml exec -T wordpress php < tests/wp-seed.php`.
3. Open the admin and the site from Vantage's Services sheet. Sign in as any user with the
   password `demo`.

The WordPress source isn't included; download it into `refs/wordpress` to run the reference.

## Tests

- `tests/scenarios/`: the save rules, run by Vantage on in-memory copies of the data.
- `tests/access/`: who may read and change what, for each WordPress role, on the real database
  with every write reverted.
- `npm test` in `web/admin` and `web/site`: permalinks, content rendering, editor helpers.

Every test, by name: [docs/TESTS.md](docs/TESTS.md).

## FAQ

**Is it WordPress?** No. It works on WordPress's data and copies its admin. Press contains none
of WordPress's code. We read WordPress's source to learn what each screen and save does, then
wrote every rule and screen anew. The schema, data formats and Twenty Twenty-Five style data keep
their licence ([NOTICE](NOTICE)).

**Can I go back to WordPress?** Yes. Nothing about the database changes. WordPress runs beside
Press throughout the build.

**Why no block editor?** It was left out by choice, to keep the editor simple. Posts written
with blocks keep their markup and display correctly.

**Why React and not server-rendered pages?** That was the brief: an arbitrary frontend over an
API. A drop-in like HyScribe is the right tool when the HTML must stay identical.

**Is it fast?** On the sample data every screen gets its data in under 0.2 s. There are no
benchmarks against WordPress.

## Built with

[Vantage](https://github.com/romaninsh/vantage) (tables, rules, actions, APIs, the desktop app),
React and Vite, `@vantage-ui/client`, TipTap, ImageMagick, MySQL 8.4.

*Press is an independent project and is not affiliated with, sponsored by or endorsed by the
WordPress Foundation, Automattic or HyScaler.*
