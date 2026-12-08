# Home, archives, search, pagination, sticky posts

## What the user sees
- **Home (posts)** (`/`, `show_on_front = posts`): header; a level-1 heading "Blog" (the
  theme's hidden-blog-heading); then each post, newest first: featured image (3:2, linked),
  title (x-large, linked), the full content (medium size) cut at `<!--more-->` with a
  "(more…)" link to `#more-ID` on the post, the date (small, linked). Protected posts show
  "Protected: <title>" and the password form instead of the content. Then pagination; footer.
  Page 1 has sticky posts first.
- **Static front page** (`show_on_front = page`): the page `page_on_front` with the page
  layout (single-and-page.md). The page `page_for_posts` then shows the post list at its own
  URL, same layout as Home with the heading "Blog".
- **Category / Tag / Author / Date archives**: heading "Category: Travel", "Tag: photos",
  "Author: Tom Becker", "Year: 2026", "Month: November 2026", "Day: December 6, 2026"; the
  term's description under it when it has one; then the same list and pagination. Category
  archives include posts in child categories. No sticky reordering.
- **Search** (`?s=` or `/search/<term>/`): heading "Search results for: “lisbon”", a search
  box (label hidden, button "Search") prefilled, then the list (posts **and pages**), then
  "More posts" (below). No results: "Sorry, but nothing was found. Please try a search with
  different keywords." under the box.
- **Empty archive** (a date with no posts): the same "nothing found" paragraph.

## What the original's code does
- wp-includes/class-wp-query.php:get_posts: `posts_per_page` (10) per page, `paged`, order
  `post_date DESC`; anonymous: `post_status = 'publish'` only; post type `post` for home and
  archives, `any` searchable types (post, page; attachments excluded here) for search.
- Sticky (same file, "Put sticky posts at the top"): only when `is_home` and page 1 and not
  `ignore_sticky_posts`: sticky posts found in the page move to the top; sticky posts not in
  the page are fetched (published only) and prepended, so page 1 can be longer than
  `posts_per_page`. On page 2+ sticky posts appear at their date position again.
- Search: the phrase split into words (quoted phrases kept); each word must appear in title,
  excerpt or content (`LIKE %word%`); words starting with `-` exclude; the content of
  protected posts is searched too (we don't, see Anti-patterns).
  Order: relevance (whole phrase in title, then all words in title, any word in title, phrase
  in excerpt, phrase in content), then date.
- Category archives: `include_children` (wp-includes/class-wp-tax-query.php).
- `m=2026`, `m=202611`, `m=20261206` and `year`/`monthnum`/`day` date queries.
- Archive titles: wp-includes/general-template.php:get_the_archive_title.
- The content in the list: wp-includes/post-template.php:get_the_content with `$more`
  false: text before `<!--more-->` plus the link "(more…)" (or the custom text in
  `<!--more custom text-->`), with `<span aria-label="Continue reading <title>">`; for
  `<!--noteaser-->` posts the teaser is dropped on the single view.
- Protected: get_the_password_form; excerpt "There is no excerpt because this is a protected
  post." (not shown by this theme).
- TT5's list shows full content, not excerpts.

## What the database shows
Read only. Sticky posts are the PHP-serialized `sticky_posts` option (`a:3:{i:0;i:11;i:1;i:49;i:2;i:51;}`).

## Anti-patterns
- Sticky posts shown twice (top of page 1 and again at their date position on a later page):
  ours shows them only at the top of page 1 and leaves them out of later pages (Answered A5).
- Page 1 longer than the others: kept (users see all sticky posts plus a full page).
- Searching the content of protected posts lets anyone probe their text: ours searches only
  titles of protected posts (their `haystack` holds the title only).

## What Vantage already does
- Server-side windows with totals for paging (`posts.where(…).sort(…).window(offset, n)`),
  so "page N of M" comes from the total.

## Our design
- Screen components: `PostListScreen` (one component for home, posts page, every archive and
  search; props: `heading`, `description`, `query`), `PostSummary` (featured image, title,
  teaser via `renderContent(…, {teaser: true})`, date), `SearchForm`, `MorePosts`.
- Queries on the `posts` entity (search: `search_results`):
  - Home page 1: `posts.where({sticky: 1}).sort("-post_date")` (all) followed by
    `posts.where({sticky: 0}).sort("-post_date").window(0, posts_per_page)`.
  - Home page N > 1: `posts.where({sticky: 0}).window((N-1)*ppp, ppp)`; pages =
    ceil(non-sticky total / ppp) (sticky rows never take a slot).
  - Category: `where({category_tree_ids: like %,ID,%})`; tag: `tag_ids like`; author:
    `post_author`; dates: `year` / `month` / `day`; all sorted `-post_date`, no sticky split.
  - Search: each word → one `haystack like %word%` condition (AND), `-word` → `not like`;
    order `-post_date` (Answered A6: no relevance ranking).
- "More posts" (single and search screens): heading "MORE POSTS" (small, uppercase, bold), the
  4 latest posts with sticky posts first as on home, each a row with the title (large, linked)
  on the left and the date on the right, hairline between rows.
- Page heading text from `settings` and the route; date headings use `F Y` / `Y` /
  `date_format`.
- A page number past the end: the 404 screen (WordPress does the same).

## How it is checked
Reads only: compare page by page with the original (counts, order, sticky) for home pages 1–3,
category 4 (with a child category), tag `photos`, author 3, `m=202611`, `s=lisbon`, `s=zzzz`;
`run_data_script` for the sticky and tree filters. Not a scenario.
