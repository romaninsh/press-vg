# The `site` API (anonymous, read-mostly)

## What the user sees
Nothing: this is what the public SPA (`web/site/`) reads. Every screen note in this folder
names the entities below.

## What the original's code does
The theme reads the database through WP_Query (wp-includes/class-wp-query.php) as an
anonymous visitor: only `publish` posts and pages (private ones need `read_private_posts`,
drafts/pending/future need edit rights), never `post_password` itself, users only through
author archives (`display_name`, `user_nicename`, `description` usermeta), comments only
approved ones (plus the visitor's own pending ones, recognised by the comment cookies or the
`unapproved` + `moderation-hash` URL). Emails and IPs never reach the page (the avatar uses
an md5 of the email at gravatar.com, which we don't, chunks.md "Gravatar").

## What the database shows
Read-only, except the comment action (comments.md) which inserts `wp_comments` rows and
updates `wp_posts.comment_count`.

## Anti-patterns
- WordPress loads every option on every request (`autoload`), including secrets such as
  `mailserver_pass` and the admin email: ours exposes one row of named, public settings.
- Unapproved comments are hidden only by the template: ours never serves them (the entity's
  table has the condition).

## What Vantage already does
- An API file with whitelisted columns and filters; writes refused per entity with `deny:`;
  server-side sort, filter, paging and totals; live updates when the admin writes.
- `rate_limit` on actions (per session and per client address): the comment flood guard and
  the password guess guard.
- `media:` public route for uploads (chunk 03 storage.md).

## Our design

### Auth: `auth: { local: none }` and the same for every profile (Answered A1)
The site has no sign-in. `none` gives every visitor the same rights and no session, which is
exactly a public site. **Not** `session: { anonymous: true }`: that switch is project-wide and
would let tokenless callers into the `admin` API too (`share-links-and-mcp.md`, "Anonymous
sessions"). Consequences, recorded for other chunks:
- Site actions never read `session.*`.
- A datasource rule script on `wp` that reads `session.<field>` (chunk 05 roles) would fail
  every site entity under `none` (`vantage-api/references/auth.md`). Chunk 05 must put such
  rules only on the `admin_*` tables or lift them for `app.name == "site"`.
- Every site entity observes a `site_*` query table whose SQL already holds the public
  condition (published, not protected, approved), so nothing private can be asked for.

### Entities (all `deny: { actions: [insert, update, delete] }`, read-only query tables)

| entity | table key | rows | columns (never more) | filter | default sort |
|---|---|---|---|---|---|
| `settings` | `site_settings` | one row (id `site`) pivoted from wp_options | `blogname`, `blogdescription`, `home`, `siteurl`, `show_on_front`, `page_on_front`, `page_for_posts`, `posts_per_page`, `permalink_structure`, `category_base`, `tag_base`, `date_format`, `time_format`, `gmt_offset`, `timezone_string`, `start_of_week`, `default_comment_status`, `comment_registration`, `require_name_email`, `close_comments_for_old_posts`, `close_comments_days_old`, `thread_comments`, `thread_comments_depth`, `page_comments`, `comments_per_page`, `default_comments_page`, `comment_order`, `show_comments_cookies_opt_in`, `show_avatars`, `wp_attachment_pages_enabled`, `sticky_ids` (`,11,49,`, from `sticky_posts`), `site_icon` (attachment id) | | |
| `posts` | `site_post` | `post_type = 'post' AND post_status = 'publish'` | `post_title`, `post_name`, `post_date` (site time, text), `post_date_gmt`, `post_modified`, `post_author`, `author_name`, `author_nicename`, `content` (post_content, `''` when protected), `excerpt` (post_excerpt, `''` when protected), `protected` (0/1), `comment_status`, `comments_open` (0/1: status open and not closed by age, computed in SQL from the two options and `post_date_gmt`), `comment_count`, `sticky` (0/1), `thumbnail_id`, `categories` (JSON `[{id,name,slug}]`), `tags` (JSON), `category_tree_ids` (`,4,9,` the post's categories and all their ancestors), `tag_ids`, `year`, `month` (`YYYYMM`), `day` (`YYYYMMDD`), `haystack` (title, excerpt, content; empty parts for protected posts) | `post_name`, `post_author`, `year`, `month`, `day`, `sticky`, `category_tree_ids`, `tag_ids`, `haystack`, `post_date` | `-post_date` (then `-ID`) |
| `pages` | `site_page` | `post_type = 'page' AND post_status = 'publish'` | `post_title`, `post_name`, `post_parent`, `menu_order`, `post_date`, `post_modified`, `post_author`, `author_name`, `content`, `protected`, `comments_open`, `comment_count`, `thumbnail_id`, `template` (`_wp_page_template`) | `post_name`, `post_parent`, `haystack` | `menu_order`, `post_title` |
| `search_results` | `site_search` | posts and pages as above (UNION) | `post_type`, `post_title`, `post_name`, `post_date`, `post_author`, `author_name`, `content`, `protected`, `thumbnail_id`, `post_parent`, `haystack` | `haystack` | `-post_date` |
| `terms` | `site_term` | `taxonomy IN ('category','post_tag')` | `term_id`, `name`, `slug`, `taxonomy`, `parent`, `description`, `count` | `slug`, `taxonomy`, `parent` | `name` |
| `authors` | `site_author` | users with at least one published post or page | `display_name`, `user_nicename`, `description` (usermeta), `posts` (count) | `user_nicename` | `display_name` |
| `comments` | `site_comment` | `comment_approved = '1'`, `comment_type` in (`comment`, `pingback`, `trackback`, `''`), on a published, unprotected post or page | `comment_post_ID`, `comment_parent`, `comment_author`, `comment_author_url`, `comment_date` (site time, text), `comment_content`, `comment_type`, `by_post_author` (0/1: `user_id` = the post's author) | `comment_post_ID`, `comment_parent` | `comment_date` (asc), `comment_ID` |
| `attachments` | `site_attachment` | `post_type = 'attachment'` whose parent is 0 or published (WordPress serves the files anyway; rows only for those) | `post_title`, `post_excerpt` (caption), `post_mime_type`, `post_parent`, `menu_order`, `file`, `alt`, `width`, `height`, `sizes` (JSON `{name: {file, width, height}}` from the metadata) | `post_parent` | `menu_order`, `ID` |
| `navigation` | `site_navigation` | the newest published `wp_navigation` post | `post_title`, `post_content` (block markup) | | |
| `archive_months` | `site_month` | months with published posts | `month`, `posts` | | `-month` |

Never served: `post_password`, `user_email`, `user_login`, `user_pass`, `comment_author_email`,
`comment_author_IP`, `comment_agent`, any usermeta other than `description`, any option not in
the list above. An access check (`run_data_script` with `app: site`) confirms each entity's
schema has only these columns.

`settings`, `terms`, `pages` and `navigation` are small and get `api: { load: instant }`;
`posts`, `search_results` and `comments` are read in windows. `comments_open` on pages ignores
the age rule (WordPress applies it to posts only, `_close_comments_for_old_post`).

### Actions (the API's `actions:`)
- `site_comment_submit` (comments.md), `rate_limit: { per_second: 0.0667, burst: 2 }` (about one
  comment per 15 s per address, WordPress's flood rule, with one retry).
- `site_post_unlock` (password-protected.md), `rate_limit: { per_second: 0.2, burst: 5 }`.

### Media
`media: { /wp-content/uploads/: { table: upload_file, column: content, content_type: content_type, access: public, cache: 86400 } }`,
and the API's root `rate_limit` burst ≥ 100 (chunk 03 storage.md).

### Live updates
The admin's writes reach open site pages through the entities (no reload). Writes made by
the reference WordPress are not seen until the entity refreshes: `api: { refresh: 60 }` on
`posts`, `pages`, `comments` (vantage-api "Limits").

## How it is checked
- `api_status` running, `curl <url>/v1/schema`: the columns above and nothing else.
- `run_data_script { app: "site" }`: a private, draft, future, trashed and a protected post are
  absent or blank as specified; an unapproved and a spam comment are absent.
- The two actions: `tests/scenarios/site.yaml`.
