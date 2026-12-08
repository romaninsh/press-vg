# URLs for every permalink structure

## What the user sees
Today the install uses plain links (`permalink_structure` = `''`): `/?p=10`, `/?page_id=34`,
`/?cat=4`, `/?tag=photos`, `/?author=3`, `/?m=202611`, `/?m=2026`, `/?m=20261206`,
`/?s=lisbon`, `/?paged=2`, comment anchors `#comment-2`, `#respond`, `?replytocom=2#respond`.
Settings > Permalinks (chunk 06) offers: Plain; Day and name `/%year%/%monthnum%/%day%/%postname%/`;
Month and name `/%year%/%monthnum%/%postname%/`; Numeric `/archives/%post_id%`; Post name
`/%postname%/`; Custom (any mix of `%year% %monthnum% %day% %hour% %minute% %second%
%post_id% %postname% %category% %author%` and static text), plus Category base and Tag base.

## What the original's code does
- Links: wp-includes/link-template.php:get_permalink (posts: each tag replaced; `%monthnum%`,
  `%day%`, `%hour%`… two digits from `post_date`; `%category%` = the post's category with the
  lowest term_id, with its parents as `parent/child`, default category when none; `%author%` =
  `user_nicename`), get_page_link (`home/` + the page's path `parent/child`; the front page
  (`show_on_front = page` and `page_on_front`) is `home/`; plain: `?page_id=`),
  get_category_link / get_tag_link / get_author_posts_url / get_year_link / get_month_link /
  get_day_link / get_search_link; user_trailingslashit adds `/` when the structure ends in one.
- Bases (wp-includes/class-wp-rewrite.php): `front` = the static text before the first tag
  (`/archives/` in Numeric), used in front of category, tag, author and date URLs
  (`with_front`); category base default `category`, tag base `tag`, author `author`, search
  `search`, paging `page/N`, comment paging `comment-page-N`, a single post's inner pages
  `/<post url>/N/`. get_date_permastruct: `front + %year%/%monthnum%/%day%`, with `date/`
  inserted when `%post_id%` is among the first three tags (so Numeric gives
  `/archives/date/2026/11/`).
- Parsing (WP::parse_request with the rewrite rules): when the structure starts with
  `%postname%` or `%category%`/`%author%`/static text ("verbose page rules"), page paths are
  tried before posts. Query strings (`?p=`, `?page_id=`, `?cat=`…) work under every
  structure; wp-includes/canonical.php:redirect_canonical then 301s them to the pretty URL.
  A known slug under a wrong date/category is redirected to the right URL
  (redirect_guess_404_permalink).
- `?attachment_id=40` (attachment pages off, `wp_attachment_pages_enabled` = 0): 301 to the
  file URL.
- Anything else: the 404 template, HTTP 404.

## What the database shows
Read only: `permalink_structure`, `category_base`, `tag_base`, `home`, `show_on_front`,
`page_on_front`, `page_for_posts`.

## Anti-patterns
- None to drop. (Rewrite rules cached in the `rewrite_rules` option and flushed on save are
  WordPress's server machinery; the SPA builds its matcher from the structure each load.)

## What Vantage already does
- Deep links fall back to `index.html` (vantage-web "Same-origin rules"): every pretty URL
  loads the SPA, which then routes. `/v1` and `/api` are the API's and `/wp-content/uploads/`
  is the media route: no WordPress URL starts with them.

## Our design (all in `web/site/src/lib/permalinks.ts`, unit-tested)
- `linkTo(kind, obj, settings)` for `post`, `page`, `category`, `tag`, `author`, `year`,
  `month`, `day`, `search`, `home`, `postsPage` plus `page(n)` / `commentPage(n)` suffixes,
  exactly as the functions above (incl. trailing slash rule, `front`, `date/`). Every link the
  site shows goes through it; `home` is the SPA's origin (never the stored `home` option).
- `resolve(url, settings, lookups)` → a route:
  1. Query string first: `p`, `page_id`, `attachment_id`, `cat`, `tag`, `author`, `m`
     (4/6/8 digits), `year`/`monthnum`/`day`, `s`, `paged`, `page`, `cpage`, `replytocom`.
  2. Then the path (structure not plain): strip `page/N`, `comment-page-N` and a trailing
     `N` for post inner pages; match in WordPress's order: search base, category base (path of
     slugs, the last one decides), tag base, author base, date structure, then the post
     structure (a regex from its tags) and the page path; page path first when the structure
     starts with `%postname%`, `%category%`, `%author%` or static text.
  3. Lookups are entity reads (`posts.where({post_name})`, `pages` already loaded,
     `terms.where({slug, taxonomy})`, `authors.where({user_nicename})`).
- Canonical: when the route came from a query string under a pretty structure, or the post
  was found by slug but the URL's other parts differ, `history.replaceState` to `linkTo(…)`
  (the SPA can't send a 301; noted difference).
- `?attachment_id=` → `location.replace` to the file's `/wp-content/uploads/...` URL.
- Home: `/` with `show_on_front = posts` → the post list; `= page` → the page
  `page_on_front` (page template); the page `page_for_posts` → the post list (its URL is that
  page's link). A front page also reachable by its own path is canonicalised to `/`.
- No match, or a match to a post/page the `site` entities don't return (private, draft,
  scheduled, trashed): the 404 screen (404.md in single-and-page.md). The server can't send a
  404 status for SPA routes (noted difference; `index.html` answers 200).
- Same-site links inside post content (`{home}/?p=12`, `{home}/some-page/`) are intercepted
  and routed in the SPA; the content's `home` prefix is replaced by the SPA's origin.

## How it is checked
Unit tests for `linkTo` and `resolve` over the six standard structures plus two custom ones
(`/%category%/%postname%/`, `/blog/%year%/%post_id%-%postname%`), each with post, page,
child page, category (with parent), tag, author, year, month, day, search, paging; expected
values captured from the reference WordPress by switching its structure (chunk 06 owns the
switch; the implementer captures once with WP's `get_permalink` in a PHP script).
