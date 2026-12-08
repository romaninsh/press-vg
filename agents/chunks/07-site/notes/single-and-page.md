# Single post, page, 404, private and scheduled posts

## What the user sees
- **Single post** (`?p=10`): title (h1); featured image (3:2); "Written by <author link> in
  <category links, comma separated>" (small); the content; the tags as pills/links after
  it; post navigation in the wide width with a hairline above: "← <older post title>" on the
  left, "<newer post title> →" on the right; then "Comments" (comments.md); then "More posts"
  (lists.md). A post split with `<!--nextpage-->` shows "Pages: 1 2 3" links after the
  content.
- **Page** (`?page_id=34`): featured image, title (h1), content. No author line, no comments
  section, no "More posts" (this theme's page template has none of those).
- **Protected post or page**: title "Protected: <title>", then the password form instead of the
  content (password-protected.md); no comments list.
- **404**: heading "Page not found", one line of our own words ("Nothing lives at this
  address. Try a search instead."), the search form. The theme's 404 shows an illustration;
  we show none.
- Private, draft, pending, scheduled and trashed posts are the 404 screen for visitors.

## What the original's code does
- Templates templates/single.html, templates/page.html, templates/404.html with the patterns
  hidden-written-by, post-navigation, comments, more-posts.
- wp-includes/link-template.php:get_adjacent_post: previous = the newest published post
  older than this one (`post_date <`), next = the oldest newer one; same post type; ties
  broken by ID; protected posts included (title prefixed).
- wp-includes/post-template.php:get_the_title adds "Protected: " / "Private: ".
- `<!--nextpage-->`: wp-includes/class-wp-query.php:setup_postdata splits into pages;
  `?page=2` / `/slug/2/`; wp_link_pages prints "Pages:" and numbers.
- Featured image: `_thumbnail_id` → the attachment's `large` (or `post-thumbnail`) size with
  `srcset` of all sizes, `alt` from `_wp_attachment_image_alt`.
- Scheduled posts become visible only when published (chunk 01's workflow flips `future` to
  `publish` when their date passes); the site reads `publish` only.

## What the database shows
Read only.

## Anti-patterns
- None.

## What Vantage already does
- Lookups by id (`posts.ref(id)`) and by slug are entity reads; a refused or missing row is
  `undefined`, which is the 404.

## Our design
- Components `SingleScreen` (posts), `PageScreen` (pages), `NotFoundScreen`, `PostMeta`
  ("Written by … in …"), `PostTags`, `PostNavigation`, `FeaturedImage` (`attachments.ref(id)`;
  `src` = large or full, `srcset` from `sizes`, `sizes="(max-width: 645px) 100vw, 645px"`),
  `PageLinks`.
- Adjacent posts: `posts.where({post_date: lt d}).sort("-post_date").window(0,1)` and
  `posts.where({post_date: gt d}).sort("post_date").window(0,1)` (ties by ID: also sort by
  `ID`).
- Document title per look.md.

## How it is checked
Side by side with the original on post 10 (categories, tags, 4 comments with a reply), page
34 (with children), post 33 (protected), post 78 (more tag, caption, gallery), `?p=26`
(private → 404), `?p=30` (scheduled → 404), `?p=9999`.
