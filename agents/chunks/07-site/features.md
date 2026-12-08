# 07 Public site: features

Studied 2026-12-08 on WordPress 7.1.5 with the Twenty Twenty-Five theme (`refs/wordpress`),
the public pages at http://localhost:8080 (plain permalinks) and the `wordpress` database.
Notes in `notes/`, scenarios in `tests/scenarios/site.yaml` (fixture `tests/fixtures/site.json`).

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| The `site` API: anonymous (`auth: none`), entities, columns, filters, never emails/IPs/passwords | (all) | wp-includes/class-wp-query.php (anonymous rules) | all public tables | built | | site-api.md, A1 |
| The look (colours, type, spacing, buttons, links) | every page | themes/twentytwentyfive/theme.json | | built | | look.md |
| Header: site title and navigation (wp_navigation post, page-list fallback, submenus, mobile overlay) | every page | blocks/navigation.php, blocks/page-list.php | wp_posts (wp_navigation, page) | built | | look.md |
| Footer: site title, tagline, navigation, our line (no placeholder links, no credit) | every page | patterns/footer.php | wp_options | built | | look.md |
| Home: latest posts with sticky posts first on page 1 | / | class-wp-query.php (sticky) | `sticky_posts` | built | | lists.md, A5 |
| Home: static front page and posts page (`show_on_front`, `page_on_front`, `page_for_posts`) | / | template-loader.php, class-wp-query.php | wp_options | built | | lists.md, routing.md |
| Pagination (`posts_per_page`, Previous Page / numbers / Next Page) | lists | blocks/query-pagination*.php, paginate_links | | built | | lists.md |
| Category archive (with child categories), tag archive, author archive | ?cat= ?tag= ?author= | class-wp-tax-query.php, general-template.php:get_the_archive_title | terms, term_taxonomy | built | | lists.md |
| Date archives (year, month, day) | ?m= | class-wp-query.php (m, year, monthnum, day) | | built | | lists.md |
| Search (posts and pages, words AND, `-word` excludes; date order) and "nothing found" | ?s= | class-wp-query.php:parse_search | | partly | | lists.md, A6; `-word` ignored: no "not like" for clients (FEEDBACK.md) |
| "More posts" under single and search | single, search | patterns/more-posts.php | | built | | lists.md |
| Single post: title, featured image, written by / in categories, content, tags, previous/next | ?p= | templates/single.html, link-template.php:get_adjacent_post | | built | | single-and-page.md |
| Page (featured image, title, content; no comments) | ?page_id= | templates/page.html | | built | | single-and-page.md |
| Multi-page posts (`<!--nextpage-->`, "Pages: 1 2") | ?p=&page= | class-wp-query.php:setup_postdata, wp_link_pages | | built | | single-and-page.md |
| 404 screen (unknown URL, private, draft, pending, scheduled, trashed) | anything else | templates/404.html | | built | | single-and-page.md (the SPA answers 200) |
| Content rendering: wpautop, texturize, block markup, more tag, `[caption]`, `[gallery]`, other shortcodes as text, upload URLs, srcset | every body | default-filters.php the_content, media.php:img_caption_shortcode, gallery_shortcode | | built | | content-rendering.md |
| Smilies (`:)` → emoji) | bodies | formatting.php:convert_smilies | | won't | | A9: left out, WordPress's own default output is plain emoji anyway |
| URLs for every permalink structure (plain, day/month and name, numeric, post name, custom; bases; front; date/ prefix) | every link | link-template.php, class-wp-rewrite.php | wp_options | built | | routing.md |
| Canonical URLs (plain → pretty, wrong date → right) | | canonical.php:redirect_canonical | | partly | | routing.md: replaceState, no 301 from an SPA |
| `?attachment_id=` goes to the file (attachment pages off) | ?attachment_id= | canonical.php | `wp_attachment_pages_enabled` | built | | routing.md |
| Threaded comments list (depth, order, reply links, by-author mark, avatars as initials) | single | blocks/comments*.php, class-walker-comment.php | wp_comments | built | | comments.md |
| Comment form and its submission rules (moderation, previously approved, max links, moderation and disallowed keys, required name/email, registration, closed and closed-after-N-days, unapproved parent, duplicate, flood, lengths, cleaning) | single | comment.php:wp_handle_comment_submission, wp_new_comment, wp_allow_comment, check_comment, wp_check_comment_disallowed_list, wp_check_comment_flood | wp_comments, wp_posts.comment_count | built | site.yaml#comment-* | comments.md |
| Commenter's IP stored, IP in moderation/blocklist matching, flood by IP | | comment.php | comment_author_IP | partly | | comments.md, FEEDBACK text F2: rate_limit per address instead, IP stored empty |
| "Remember me" for name, email, website | form | comment.php:wp_set_comment_cookies | | built | | comments.md (localStorage) |
| Held comment shown to its writer with the moderation note | single | blocks/comment-content.php | | built | | comments.md |
| Comment paging (`page_comments`, `comments_per_page`, `default_comments_page`) | single | comment-template.php | | partly | | comments.md (off on this site): all comments on one page, no Older/Newer links yet |
| Signed-in commenting ("Logged in as …") | form | comment-template.php:comment_form | | won't | | A3: the site has no sign-in |
| Password-protected posts and pages without cookies (one password unlocks all posts that use it, 10 days) | ?p=33 | post-template.php:post_password_required, get_the_password_form, wp-login.php postpass | post_password | built | site.yaml#unlock-protected-post, #comment-on-protected-post | password-protected.md |
| Private posts hidden, scheduled posts hidden until published | | class-wp-query.php | post_status | built | | single-and-page.md; checked by reads |
| Document titles | every page | general-template.php:wp_get_document_title | | built | | look.md |
