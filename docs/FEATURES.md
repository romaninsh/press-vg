# Press: feature checklist

Press rebuilds the WordPress 7.1.5 admin and its Twenty Twenty-Five public site as a Vantage
project. It works on the same MySQL database the reference WordPress uses, so it writes rows
the way WordPress writes them. This file lists every row of the eleven
`agents/chunks/*/features.md` files. The sub-bullets under each feature name the WordPress
behaviours it reproduces, taken from the chunk's `notes/*.md`.

Legend:

- `[x]` built (the features.md status is `built`, `done` or, for one row, `specced` and
  delivered by another chunk)
- `[~]` partly built (the reason follows in a few words)
- `[ ]` postponed or won't build (the reason follows)

## Summary

| chunk | features | built | partly | postponed / won't |
|---|---:|---:|---:|---:|
| 01 Posts | 51 | 49 | 2 | 0 |
| 02 Pages | 19 | 19 | 0 | 0 |
| 03 Media | 28 | 24 | 2 | 2 (won't 2) |
| 04 Comments | 25 | 24 | 0 | 1 (postponed 1) |
| 05 Users, profile, roles | 33 | 22 | 5 | 6 (postponed 5, won't 1) |
| 06 Settings | 36 | 28 | 0 | 8 (postponed 8) |
| 07 Public site | 30 | 24 | 4 | 2 (won't 2) |
| 08 Revisions, autosave, locks, cleanup | 22 | 21 | 1 | 0 |
| 09 Menus | 15 | 15 | 0 | 0 |
| 10 Dashboard widgets | 11 | 10 | 1 | 0 |
| 11 Appearance | 12 | 9 | 1 | 2 (won't 2) |
| **Total** | **282** | **245** | **16** | **21** (postponed 14, won't 7) |

Counting notes:

- 03 "Attachment pages" is `specced` in its features.md. Chunk 07 built it
  (`?attachment_id=` goes to the file), so it is counted as built.
- 08 "Revisions on pages, navigation menus and global styles" is `partly` in its features.md.
  The status was written before chunks 09 and 11 existed. `navigation_save` and `styles_apply`
  now call `wp::save_revision`. It is still counted as partly, as the source says.

---

## 01 Posts

### Sign-in and admin shell

- [x] **Sign in (username or email, password `demo`, admins and editors only).**
  WordPress: `wp-login.php`, `wp_signon`. Sessions live in our own SQLite.
  - Chunk 05 widened it: every role with the `read` capability may sign in. A person with
    `wp_capabilities = a:0:{}` gets "Sorry, you are not allowed to access this page."
  - Passwords are not checked against WordPress hashes, because Vantage can't verify them
    (FEEDBACK.md `password_schemes`).
- [x] **Sign out.** WordPress: admin bar, howdy menu, `wp_logout`.
- [x] **Admin shell: sidebar menu, admin bar (site name, + New, howdy).** WordPress:
  `menu.php`, `admin-bar.php`. Reads `blogname`.
- [x] **Desktop: a binder page over each WordPress table.** See "Desktop app" below.

### Posts list (`edit.php`)

- [x] **Posts list columns Title, Author, Categories, Tags, Comments, Date.**
  WordPress: `class-wp-posts-list-table.php`.
- [x] **Status views with counts (All, Mine, Published, Drafts, Pending, Private, Scheduled,
  Trash).** WordPress: `WP_Posts_List_Table::get_views`.
  - All leaves out `trash` and `auto-draft`. Mine is All filtered to `post_author = me`.
- [x] **Filter by month and category, search, sort by title/date.** WordPress:
  `wp_edit_posts_query`.
  - The month list comes from `admin_post_month`, which chunk 02 generalised by `post_type`.
- [x] **Paging (fixed 20 per page).** The page size now comes from Screen Options
  (`edit_post_per_page`).
- [x] **Sticky view in the list, "— Sticky" state.** WordPress: `edit.php?show_sticky=1`.
  - The sticky count is published posts whose id is in `sticky_posts`. The link shows only
    when that count is above 0.
- [~] **View / Preview row actions.** Preview works. View stays greyed out until the public
  site's `siteUrl` is set in `web/admin/public/config/settings.json`.
  - WordPress's rule (`handle_row_actions`): Preview for `draft`, `pending` and `future`; View
    for other viewable statuses; nothing in the Trash.
- [x] **Extended view (excerpt under the title).** Screen Options, View mode.
  - `posts_list_mode=excerpt` is merged into the `wp_user-settings` string, and
    `wp_user-settings-time` is set to the unix time.
  - The excerpt is the post's excerpt, or the first 55 words of the content with tags removed,
    then `…` (`the_excerpt()`).

### Trash, Restore, Delete Permanently

- [x] **Row action Trash (with Undo notice) and bulk Move to Trash.** WordPress:
  `wp_trash_post`.
  - Writes `_wp_trash_meta_status` (the previous status) and `_wp_trash_meta_time` (unix
    seconds, as text).
  - The slug becomes `<slug cut to 191>__trashed`, and `_wp_desired_post_slug` keeps the old
    slug.
  - Term counts are recounted. A post already in the Trash is refused or skipped.
  - Anti-pattern left behind: a trashed draft keeps its floating date and empty slug, and no
    empty `_wp_desired_post_slug` row is written.
- [x] **Row action Restore and bulk Restore.** WordPress: `wp_untrash_post`.
  - Restore gives a draft (WordPress 5.6+). Our Undo puts back the old status (decision D5),
    where WordPress's Undo also gives a draft.
  - The slug comes back from `_wp_desired_post_slug` (then deleted), or by stripping
    `__trashed`. It then passes through the unique-slug rule.
- [x] **Row action Delete Permanently and bulk Delete.** WordPress: `wp_delete_post`.
  - Deletes the trash meta, term relationships (counts recounted), revisions and their meta,
    comments and their commentmeta, postmeta, and `nav_menu_item` posts that point at it.
  - Attachments and children move to the deleted post's parent. The post is unstuck.
  - Only posts in the Trash, as the list offers it.
- [x] **Trashing a post also trashes its comments (post-trashed).** WordPress:
  `wp_trash_post_comments`.
  - Every comment's `comment_approved` goes into `_wp_trash_meta_comments_status` as a
    PHP-serialized map, for example `a:2:{i:38;s:1:"1";i:39;s:1:"0";}`. Then every comment
    becomes `post-trashed`.
  - `comment_count` is not changed, and the post stays in `sticky_posts`.
- [x] **Restore to draft (WordPress 5.6+), comments restored.** WordPress:
  `wp_untrash_post_comments`.
  - Each comment gets its stored status back (`post-trashed` in the map becomes `0`), and the
    meta row is deleted.
- [x] **Delete Permanently, complete clean-up.** Also covers revisions, `sticky_posts` and
  children.
- [x] **Empty Trash.** WordPress: `edit.php` `delete_all`. Every trashed post goes through
  `wp::delete_post`.
  - Ours adds a confirmation: "Permanently delete all N posts in the Trash?"

### The editor (`post-new.php`, `post.php`)

- [x] **Add New: an auto-draft row is created when the editor opens.** WordPress:
  `get_default_post_to_edit`.
  - Writes title `Auto Draft`, status `auto-draft`, `post_name ''` and `post_date` = now
    (local).
  - `post_date_gmt` is `0000-00-00 00:00:00` and `post_modified` = `post_date`.
  - `comment_status` and `ping_status` come from `default_comment_status` and
    `default_ping_status`. The guid is `<home>/?p=<id>`. No meta, no terms.
- [x] **Title and permalink (slug editable with pretty permalinks).** WordPress:
  `get_sample_permalink_html`.
  - Plain structure: `?p=<id>` with "Change Permalink Structure". Pretty structure: the slug
    is in bold, with Edit, OK and Cancel. A draft with no slug previews the slug its title
    would give.
- [x] **Content with Visual and Text tabs.** WordPress: `wp_editor`. The Visual tab is TipTap.
  - The Text tab has quicktags buttons: b, i, link, b-quote, del, ins, ul, ol, li, code, more.
  - Content holding `<!-- wp:` shows a warning that a Visual save removes the block markup.
  - Content is cleaned with `html::sanitize` (decision D3). WordPress keeps unfiltered HTML
    for admins.
- [x] **Publish box: Save Draft, Save as Pending, Publish, Update, Status.** WordPress:
  `edit_post`, `_wp_translate_postdata`, `redirect_post`.
  - Button to status: `saveasdraft` → draft, `publish` → publish (unless the post is private),
    `pending` → pending, otherwise the Status select. `auto-draft` never survives a save.
  - Notices: published / updated / scheduled / draft_updated / submitted, matching
    `redirect_post`'s message codes 6, 1, 9, 10 and 8.
  - Empty title, content and excerpt are refused with "Content, title, and excerpt are
    empty."
- [x] **Visibility: Public (+ sticky), Password protected, Private.**
  - Public clears the password. Password protected unsets sticky. Private sets status
    `private`, clears the password and unsets sticky (`edit_post` 318).
- [x] **Publish date and scheduling (Publish immediately, Schedule for, Published on).**
  WordPress: `_wp_translate_postdata`, `wp_insert_post`.
  - The date applies only when it differs from the stored one. "Invalid date." follows
    `wp_checkdate` (31 February is refused).
  - Status flip: `publish` with a GMT date at least 60 s ahead becomes `future`, and `future`
    with less than 60 s ahead becomes `publish`.
- [x] **Move to Trash from the editor.**
- [x] **Categories box (All / Most Used, + Add New Category with parent).** WordPress:
  `post_categories_meta_box`, `_wp_ajax_add_hierarchical_term`.
  - Most Used shows the top 10 by count (`wp_popular_terms_checklist`).
  - Names are comma-separated. An existing name at that level ticks the existing category
    (WordPress skips it silently).
- [x] **Tags box (add, remove, choose from the most used).** WordPress: `post_tags_meta_box`,
  `wp_ajax_get_tagcloud`.
  - Up to 45 tags, most used first, shown sorted by name. Font size grows with the count
    (`wp_generate_tag_cloud`, 8 to 22 pt).
- [x] **Excerpt box.**
- [x] **Discussion box (allow comments, allow pings).** An unticked box stores `closed`.
- [x] **Slug box and Author box.** The author dropdown lists users who can edit posts, shown as
  "Display Name (login)".
- [x] **Featured image box.** A placeholder until chunk 03, which built the picker.
- [x] **Save notices and "Last edited by" line.** Uses the `_edit_last` user, `post_modified`,
  and the site's `date_format` and `time_format`.
- [~] **Preview (unsaved changes) and View post.** Preview is built (sandboxed). "View post"
  links wait for the public site's `siteUrl`.
  - Preview keeps the unsaved title and content in `sessionStorage` (`press-preview-<id>`).

### Quick Edit and Bulk Edit

- [x] **Quick Edit.** WordPress: `wp_ajax_inline_save`.
  - Content and excerpt are untouched. "Private" sets status `private`. Unchecked comments
    and pings store `closed`.
  - A slug given to a draft or pending post is made unique as if published (WordPress's
    "hack" at line 2185).
  - No category ticked gives the default category. Tags replace the post's tags. The sticky
    box unticked unsticks the post. `_edit_last` is written.
  - Chunk 08 adds the lock check: "Saving is disabled: X is currently editing this post."
- [x] **Bulk Edit.** WordPress: `bulk_edit_posts`.
  - "— No Change —" is `""`, `-1` or a missing param.
  - Categories: new set = (the post's categories that are still indeterminate) ∪ (the ticked
    ones). Nothing ticked leaves them alone.
  - Tags are added, never removed.
  - Status Published on a draft or scheduled post sets `post_date` to now and recomputes the
    GMT date.
  - Sticky / Not Sticky. Trashed and locked posts are skipped and counted.
  - Atomic: all chosen posts change or none do. WordPress stops half-way on an error.

### Screen Options

- [x] **Screen Options on the Posts list (columns, per page, view mode).** WordPress:
  `set_screen_options`, `wp_ajax_hidden_columns`.
  - Stores `edit_post_per_page` and `manageedit-postcolumnshidden` as a serialized list, for
    example `a:2:{i:0;s:4:"tags";i:1;s:8:"comments";}`.
  - A per-page value outside 1–999 is refused with a message. WordPress drops it silently.
- [x] **Screen Options in the editor (boxes shown, layout).**
  - Stores `metaboxhidden_post`. When it is absent, the defaults hide `slugdiv`,
    `trackbacksdiv`, `postcustom`, `postexcerpt`, `commentstatusdiv`, `commentsdiv`,
    `authordiv` and `revisionsdiv`.
  - Layout is `screen_layout_post` (1 or 2).
- [x] **Screen Options on Categories and Tags.** Stores `edit_category_per_page`,
  `edit_post_tag_per_page`, `manageedit-categorycolumnshidden` and
  `manageedit-post_tagcolumnshidden`.

### Scheduled publishing

- [x] **Scheduled posts published when due.** WordPress: `check_and_publish_future_post`,
  `wp_publish_post`.
  - The workflow `publish_scheduled` polls every 60 s over the query table `admin_post_due`.
  - Only `post_status` changes: no `post_modified`, no slug and no `_edit_last` change.
  - A post with no category gets the default one. The guid is filled when empty, and terms
    are recounted.
  - Idempotent: a post already published by WordPress's own cron is left alone. We never
    write the `cron` option.

### Categories and Tags screens

- [x] **Categories screen: tree list, search, add form, Quick Edit, Delete, bulk Delete.**
  WordPress: `wp_insert_term`, `wp_ajax_inline_save_tax`, `wp_delete_term`.
  - The name is trimmed and stripped of tags. Empty → "A name is required for this term."
  - A missing parent → "Parent term does not exist."
  - Same name (case-insensitive) at the same level → "A term with the name provided already
    exists with this parent." For tags it is checked across the whole taxonomy.
  - `wp_unique_term_slug`: a child gets `-<parent slug>`, then the grandparent's, then `-2`,
    `-3`. The same slug in another taxonomy is allowed.
  - The parent is stored as the parent's term_id. Our API speaks term_taxonomy ids.
- [x] **Edit Category screen.** WordPress: `wp_update_term`.
  - A taken slug → "The slug “%s” is already in use by another term."
  - A loop in the tree is refused with "A category can't be moved under one of its own
    sub-categories." WordPress silently moves another term instead.
- [x] **Deleting a category: posts move to the default, children move up, default protected.**
  - A post left with no category gets `default_category`. termmeta is deleted. The
    `wp_terms` row goes only when no other taxonomy uses it.
  - Bulk delete skips the default category silently. If only the default was chosen: "The
    default category cannot be deleted."
- [x] **Tags screen: list, search, add form, Quick Edit, Delete, bulk Delete.** Deleting a tag
  removes it from its posts and adds nothing.
- [x] **Edit Tag screen.**

### Dashboard (minimal)

- [x] **Dashboard: At a Glance.** WordPress: `wp_dashboard_right_now`.
  - Shows published posts and pages, approved comments, and comments in moderation (hidden at
    0). Notes are excluded, and singular forms are used.
  - "Search engines discouraged" shows when `blog_public = 0`.
- [x] **Dashboard: Quick Draft.** WordPress: `post-quickdraft-save`.
  - Title and content are trimmed. Both empty → "Cannot create a draft post with empty title
    and content."
  - The draft is inserted only on Save. No auto-draft is created per dashboard view, and
    `wp_dashboard_quick_press_last_post_id` is not written.

### Save rules (every action that writes a post)

- [x] **Unique slug per type (and parent), trashed posts give up their slug.** WordPress:
  `wp_unique_post_slug`, `wp_add_trashed_suffix_to_post_name_for_trashed_posts`.
  - Drafts, pending posts and auto-drafts are never made unique and may keep an empty slug.
  - Taken also covers `feed`, `rdf`, `rss`, `rss2`, `atom`, `embed`, and numbers that could be
    a date archive under the permalink structure.
  - Suffix `-2`, `-3`… The base is cut to `200 - (len(suffix)+1)` bytes
    (`_truncate_post_slug`).
  - A trashed post of any type with the wanted slug gives it up:
    `<slug cut to 191>__trashed` plus `_wp_desired_post_slug`.
  - `slugify` = `sanitize_title(..., 'save')`: accents removed (à→a, ß→ss, æ→ae, ø→o, ł→l,
    œ→oe, þ→th), curly quotes and ™ removed, `×`→x, other non-ASCII percent-encoded, cut to
    200 bytes.
  - A `validate` hook on the `post` table refuses a duplicate published slug from the desktop
    too.
- [x] **Local and GMT dates from `timezone_string` / `gmt_offset`, floating draft dates.**
  WordPress: `wp_resolve_post_date`, `get_gmt_from_date`.
  - A draft, pending post or auto-draft with a zero GMT date gets `post_date` = now on every
    save. Its GMT date stays `0000-00-00 00:00:00`.
  - `post_modified` is now on update. On insert it copies `post_date`.
  - Named zones go through MySQL `CONVERT_TZ` (query table `site_clock`). Fractional offsets
    such as `5.5` are handled in Rhai.
- [x] **guid, default category, term counts, `_edit_last`, `_wp_old_slug`, `_wp_old_date`.**
  WordPress: `wp_insert_post`, `_update_post_term_count`, `wp_check_for_changed_slugs` / `dates`.
  - The guid is `<home>/?p=<ID>` on insert only, and never changes afterwards.
  - Term counts are recounted from the relationships (published `post` rows only), never
    incremented.
  - `_wp_old_slug` is written when a published post's slug changes. `_wp_old_date` is written
    when a published post moves to another day.
  - We never write `_pingme`, `_encloseme`, `_trackbackme` or `cron` (pings are out of scope).
- [x] **`sticky_posts` option kept PHP-serialized.** WordPress: `stick_post`, `unstick_post`.
  - A re-indexed list of ints, each id once: `a:2:{i:0;i:11;i:1;i:49;}`. No write when
    nothing changes.
- [x] **PHP serialization helper (`lib/php_serialize.rhai`).** WordPress: `serialize`,
  `maybe_unserialize`.
  - Handles `N;`, `b:`, `i:`, `d:` (shortest float text) and `s:<UTF-8 byte length>`.
    Integer-looking string keys become `i:`.
  - `serialize_pairs` keeps the key order. `is_serialized` follows WordPress's non-strict
    rule.
  - Objects and references (`O:`, `C:`, `r:`, `R:`) are refused, a known PHP attack path.
    Malformed input is refused with the byte offset.

---

## 02 Pages

### Pages list (`edit.php?post_type=page`)

- [x] **Pages list in tree order (menu order, then title; children under parents, "— " per
  level).** WordPress: `_display_rows_hierarchical`, `_page_rows`, `wp_edit_posts_query`.
  - The tree order is computed in SQL (`tree_key`: `LPAD(menu_order+2147483648,10,'0')`,
    title, `CHAR(1)`, `LPAD(ID,20,'0')` per ancestor) and paged by the server. WordPress
    loads every page in PHP.
  - Depth is resolved up to 8 levels.
  - The self-parent repair WordPress does on read (a write) is not reproduced. Such a row
    shows at level 0.
- [x] **Orphan and search rows show " | Parent Page: X".**
  - Orphans sort under where their parent would be. WordPress moves them to the end.
- [x] **Page labels Front Page, Posts Page, Privacy Policy Page (plus Draft, Pending, Private,
  Password protected, Scheduled).** WordPress: `get_post_states`.
  - Front Page and Posts Page show only when `show_on_front = page`. Privacy Policy Page shows
    whatever `show_on_front` says. The `page_state` column holds them.
- [x] **Status views with counts.** A view with 0 rows is hidden, except All.
- [x] **Date filter, search, sort by Title / Comments / Date (flat when sorted), paging 20.**
  - Dashes appear only while sorted by `tree_key`. Drafts sort by `-post_modified`, Pending by
    `post_modified`.
- [x] **Columns Title, Author ("—" for none), Comments bubble, Date.** The Comments column is
  hidden in the Drafts, Pending and Scheduled views.
- [x] **Row actions Edit, Quick Edit, Trash, Restore, Delete Permanently, View / Preview.**
- [x] **Bulk actions Bulk edit, Move to Trash; Restore, Delete permanently; Empty Trash.**
  - Empty Trash runs `posts_empty_trash` with `post_type: page`.

### Add / Edit Page

- [x] **Add Page / Edit Page in the shared editor (no taxonomies, sticky, excerpt, pings).**
  - The guid of a new page is `?page_id=N`. The headings and notices use the word "Page".
- [x] **Page Attributes box: Parent (published pages, tree, not self or sub-pages), Template,
  Order.** WordPress: `page_attributes_meta_box`.
  - Parent lists `wp_dropdown_pages` with `exclude_tree`, sorted by `menu_order, post_title`,
    published pages only.
  - Templates: `default` and `page-no-title` ("Page No Title", Twenty Twenty-Five's only
    template), served by the action `page_templates`.
- [x] **Parent loop refused (ours: a message instead of a silent reset).**
  - WordPress's `wp_check_post_hierarchy_for_loops` silently sets the parent to 0. Ours says
    "A page can't be a sub-page of itself or of one of its sub-pages." A parent that isn't a
    page gets "Choose a page as the parent."
- [x] **Template validated ("Invalid page template.") and kept in `_wp_page_template`.**
  - One meta row per post (upserted). Pages saved without a template get no row.
- [x] **Page slug unique among siblings (pages and attachments with the same parent), reserved
  slugs.**
  - `feed`, `rdf`, `rss`, `rss2`, `atom`, `embed` and `^(page)?\d+$` are refused and get
    `-2`, `-3`.

### Quick Edit and Bulk Edit for pages

- [x] **Quick Edit for pages (Parent, Order, Template, Allow Comments; pings written
  closed).**
  - `ping_status = closed` on every quick edit, as WordPress does (the form has no pings box).
    It is recorded as a WordPress quirk and kept.
- [x] **Bulk Edit for pages (Author, Parent, Template, Comments, Status; parent and its
  ancestors skipped).**
  - With a new parent, the parent itself and its ancestors are skipped. The result lists the
    skipped titles. WordPress skips them silently.

### Trash, restore, delete for pages

- [x] **Trash a page: trash meta, comments post-trashed, front page / posts page settings
  reset.** WordPress: `_reset_front_page_settings_for_post`.
  - `page_on_front == id` → `show_on_front = posts`, `page_on_front = 0`.
    `page_for_posts == id` → `page_for_posts = 0`.
  - Children are not touched. Ours adds the notice "Your homepage now shows your latest
    posts."
- [x] **Restore a page (as draft), its comments back; settings not restored.**
- [x] **Delete a page permanently: children and attachments moved up to its parent, revisions
  deleted, privacy policy setting reset.** WordPress: `_reset_privacy_policy_page_for_post`.
  - `wp_page_for_privacy_policy` is reset on delete only, not on trash.
- [x] **Desktop: pages in the `post` binder page (parent, children).**

---

## 03 Media library

### Storage and upload

- [x] **Where files live, how they are served and resized (the Vantage answer).** WordPress:
  `wp_upload_dir`.
  - Each file has two copies. One is under `data/uploads/<YYYY>/<MM>/` on disk, for WordPress.
    The other is the `upload_file` rows in our own SQLite, which we serve.
  - The `cmd` datasource `uploads` (`scripts/wp-uploads`, ImageMagick) offers three
    operations: `probe`, `process` and `remove`. It refuses paths outside `data/uploads` and
    never overwrites a file.
  - Files are served on the `media:` route `/wp-content/uploads/` (public, cached for a day).
    Path slashes become `~` (FEEDBACK.md).
  - `ingress.sh` syncs files that WordPress wrote on disk into `upload_file` on start.
- [x] **Upload one or many files, drag and drop (Add Media File screen and the grid's
  uploader).** WordPress: `media_handle_upload`, `_wp_handle_upload`.
  - `media_upload_start` checks who may upload, the type, the size (20 MB) and the post before
    any byte is sent. Then a `presign_put`.
  - `media_upload_finish` checks that the arrived size matches ("The upload is 67 bytes, not
    5000"). The staging row must be the caller's.
  - At most 3 uploads at a time. Each file has a progress bar, "Copy URL to clipboard" and
    "Edit".
- [x] **Upload from the desktop (file field).** Uses `media_upload_form` and
  `media_upload_desktop`.
- [x] **File name cleaning and uniqueness (`sanitize_file_name`, `wp_unique_filename`).**
  - Accents are removed. These characters are dropped: `? [ ] / \ = < > : ; , ' " & $ # * ( )
    | ~ \` ! { } % + ’ « » ” “`.
  - `%20` and `+` become `-`. Runs of whitespace and `-` collapse. `.-_` are trimmed at the
    ends.
  - A name that is only an extension becomes `unnamed-file.<ext>`. Inner extensions that
    aren't allowed get `_` (`file.php.jpg` → `file.php_.jpg`).
  - Uniqueness: `-1`, `-2`… A base that already ends in `-<w>x<h>`, `-scaled` or `-rotated`
    starts at `-1`. The number is bumped again when any existing file is
    `<base>-(<w>x<h>|scaled|rotated).<ext>`.
- [x] **Upload folder by date (the post's month when uploading from a post, else now;
  `uploads_use_yearmonth_folders`).**
  - A non-page post with a real `post_date` decides the folder. When the option is off, files
    go flat into `data/uploads/`.
- [x] **Attachment row (title from the file name, unique slug across all types, guid, mime,
  inherit, parent).** WordPress: `wp_insert_attachment`.
  - `post_status inherit` and `ping_status closed`. `comment_status` comes from the default
    option.
  - The guid is `{siteurl}/wp-content/uploads/{relpath}`. The slug is unique across all post
    types and avoids feed names.
- [x] **Image sizes from options (thumbnail crop, medium, medium_large, large, 1536x1536,
  2048x2048).** WordPress: `wp_create_image_subsizes`, `image_resize_dimensions`,
  `wp_constrain_dimensions`.
  - Order: medium, large, thumbnail, medium_large, then 1536 and 2048 (these two never crop).
  - No size is made when the original is smaller than the box. Crop takes a centred crop of
    the largest area. The constrain rounding rule rounds a side 1 px under the limit up.
  - Sizes are made from the original, named `<base>-<w>x<h>.<ext>`, JPEG quality 82.
- [x] **Big images scaled to 2560 (`-scaled`, `original_image`).**
  - A side over 2560 → `<name>-scaled.<ext>`. `_wp_attached_file` points at it, and
    `original_image` keeps the uploaded name.
  - EXIF orientation 2–8 at or below 2560 → `-rotated`.
- [x] **`_wp_attachment_metadata` serialized exactly as WordPress.**
  - Keys in WordPress's order: `width`, `height`, `file`, `filesize`, `sizes` (`file`,
    `width`, `height`, `mime-type`, `filesize`), and `image_meta` with 13 keys.
  - Without ImageMagick, `sizes` is `a:0:{}`, as WordPress writes it with no image editor.
  - Non-images get `filesize` only.
- [~] **EXIF/IPTC title, caption, alt, camera data into the attachment.** `image_meta` is
  written with WordPress's empty defaults. Only EXIF orientation is applied (decision I6).
- [~] **HEIC converted to JPEG, PDF preview images, audio/video ID3 data.** These are accepted
  as plain files, with no previews and no ID3. AVIF, HEIC and ICO get no sizes (I6).
- [x] **Allowed file types and the size limit.** WordPress: `get_allowed_mime_types`,
  `wp_check_filetype_and_ext`.
  - The allowed list is images, office documents, audio, video and archives. SVG and anything
    else get "Sorry, you are not allowed to upload this file type."
  - Over 20 MB → "This file exceeds the maximum upload size for this site."
  - Bytes that don't match the extension → "Sorry, this file type is not permitted for
    security reasons."

### Library

- [x] **Library, grid mode (thumbnails, Load more, item count).** WordPress:
  `wp_ajax_query_attachments`.
  - 40 items per load, "Showing 40 of 123 media items". "Bulk select" with Delete
    permanently.
- [x] **Library, list mode (File, Author, Uploaded to, Comments, Date; sort; paging; Screen
  Options).** WordPress: `class-wp-media-list-table.php`.
  - Row actions Edit, Delete Permanently, View, Copy URL ("Copied!") and Download file.
  - `upload_per_page` and the `wp_media_library_mode` user setting are stored as WordPress
    stores them.
  - One query table (`admin_media`) serves both modes. WordPress has two implementations.
- [x] **Filter by type (All, Images, Audio, Video, Documents, Spreadsheets, Archives,
  Unattached, Mine) and by month.** WordPress: `wp_edit_attachments_query`.
  - `mime_group` is computed in SQL. Unattached is `post_parent = 0`. Mine is
    `author = me`. Month is `YYYYMM`.
- [x] **Search media (title, caption, description, file name).** WordPress:
  `_filter_query_attachment_filenames`.
- [x] **Bulk select and Delete permanently.**
- [x] **Attach to a post / Detach (list mode, Uploaded to column).** WordPress:
  `wp_ajax_find_posts`.
  - Only `post_parent` changes, as WordPress's direct UPDATE does (no `post_modified`).
  - A missing or trashed target → "That post doesn't exist."
- [x] **Delete permanently (rows, files, `_thumbnail_id` on posts, comments).** WordPress:
  `wp_delete_attachment`, `wp_delete_attachment_files`.
  - Deletes trash meta, term relationships, the `_thumbnail_id` rows of every post pointing at
    it, comments and their meta, postmeta, the row and the `upload_file` rows.
  - Then the files: the original, every size and `original_image`. A file another attachment
    also names is kept.
  - A file removal failure doesn't undo the rows. It is reported as `files_left`.

### Details and editing

- [x] **Attachment details modal (preview, file info, Alt/Title/Caption/Description, File URL
  + Copy, prev/next, View, Edit more details, Download, Delete).** WordPress:
  `wp_ajax_save_attachment`.
  - Saves on blur with "Saved." Alt text has tags stripped and is trimmed. Its row is inserted
    when missing and never deleted (an empty alt stays `""`).
  - File size uses `size_format` (KB without decimals under 1 MB).
- [x] **Edit Media screen (title, alt, caption, description, Save box with file facts,
  Discussion, Slug, Author).** WordPress: `edit_post`.
  - The slug is unique across all types. `post_modified` / `post_modified_gmt` are set to now.
    The notice is "Media file updated."
- [x] **Insert Media dialog in the editor (library + upload tabs, display settings: alignment,
  link to, size; caption shortcode).** WordPress: `get_image_send_to_editor`,
  `image_add_caption`, `wp_ajax_send_attachment_to_editor`.
  - Exact WordPress HTML:
    `<img src alt width height class="align{a} size-{s} wp-image-{id}" />`, wrapped in `<a>`
    when linked. Attachment Page adds `rel="attachment wp-att-{id}"`.
  - With a caption: `[caption id="attachment_{id}" align="align{a}" width="{w}"]…[/caption]`.
    The align class moves out of the img, and line breaks become `<br />`.
  - Inserting an unattached item attaches it to the post (`only_unattached`).
- [x] **Create Gallery from the Insert Media dialog (`[gallery ids=…]`, columns, link,
  size).**
  - `columns`, `size`, `link="file|none"` and `orderby="rand"` are written only when they are
    not the default.
- [x] **Featured image box and Set Featured Image dialog (set, replace, remove).** WordPress:
  `set_post_thumbnail`, `delete_post_thumbnail`.
  - One `_thumbnail_id` row, saved at once as the classic box does. A non-image → "Sorry, you
    are not allowed to attach files to this post."
- [ ] **Image editing (crop, rotate, flip, scale, restore).** Won't: the Q6 answer was no image
  editing.
- [ ] **Media trash (`MEDIA_TRASH`).** Won't: WordPress hides it by default.
- [x] **Attachment pages (`?attachment_id=`).** `specced` in 03. Chunk 07 built it: the URL
  redirects to the file, as WordPress does with `wp_attachment_pages_enabled = 0`.
- [x] **Desktop admin page for attachments and upload files.** Pages `media` and
  `upload_files`.

---

## 04 Comments

### Comments list (`edit-comments.php`)

- [x] **Comments list: Author (avatar, name, URL, email, IP), Comment ("In reply to X."), In
  response to (title, View Post, bubble), Submitted on.**
  - The author URL is shown without `http(s)://www.` and shortened to 49 characters. The IP is
    a link that searches that IP.
  - The avatar shows initials (no Gravatar).
- [x] **Views with counts: All, Mine, Pending, Approved, Spam, Trash (notes and post-trashed
  left out).** WordPress: `get_views`, `get_comment_count`.
  - All = approved + pending. Every view shows, even at 0 (unlike posts). With `?p=` every
    count is for that post.
- [x] **Filter by comment type (Comments, Pings; shown only when present).** Pings =
  pingback + trackback.
- [x] **Search (author, email, URL, IP, content); IP link searches that IP.** WordPress:
  `get_search_sql`.
- [x] **Sort by Author, In response to, Submitted on; newest first by default; paging 20.**
  - Default order is `comment_date_gmt DESC`. Page size comes from `edit_comments_per_page`.
- [x] **Comments of one post ("Comments on “X”", from the bubbles).**
- [x] **Pending rows highlighted; row actions by status.**
  - All / Mine: Approve or Unapprove | Reply | Quick Edit | Edit | Spam | Trash. Spam: Not
    Spam | Delete Permanently. Trash: Spam | Restore | Delete Permanently.

### Moderation

- [x] **Approve / Unapprove.** WordPress: `wp_set_comment_status`.
- [x] **Spam / Not Spam with `_wp_trash_meta_status` and `_wp_trash_meta_time`.** WordPress:
  `wp_spam_comment`, `wp_unspam_comment`.
  - Both meta rows are deleted and re-added (status first, then time). Spam from the Trash
    stores `trash`, so Not Spam returns the comment to the Trash.
  - A missing or empty stored status restores `0`.
- [x] **Trash / Restore with the same meta.** WordPress: `wp_trash_comment`,
  `wp_untrash_comment`.
- [x] **Delete Permanently (replies move up a level, meta deleted; outside Spam/Trash it
  trashes).** WordPress: `wp_delete_comment`.
  - Replies get the deleted comment's `comment_parent`. All commentmeta is deleted.
- [x] **Bulk actions per view with notices and Undo.**
  - Each view has its own bulk list (Mine: Move to Trash only). Notices use WordPress's
    wording. Undo after Spam or Trash calls `comment_unspam` / `comment_restore`.
- [x] **Empty Spam / Empty Trash (only comments older than the page load).**
  - `comment_date_gmt < before_gmt`. Any status other than spam or trash → "Only Spam or Trash
    can be emptied".
- [x] **`comment_count` on posts kept right (approved, not notes, pings included; recounted
  once per post).** WordPress: `wp_update_comment_count_now`.
  - `COUNT(*) WHERE comment_approved = '1' AND comment_type != 'note'`. Recounted once per
    touched post at the end of the action, as `wp_defer_comment_counting` does.

### Replies and editing

- [x] **Reply and "Approve and Reply" from the list.** WordPress: `wp_ajax_replyto_comment`,
  `wp_new_comment`.
  - The author comes from the signed-in user (`display_name`, `user_email`, `user_url`,
    `user_id`). The reply is approved and of type `comment`.
  - "Approve and Reply" approves a pending parent first.
  - IP and user agent stay empty: an action body can't read them (FEEDBACK.md).
- [x] **Reply rules: not on drafts, not empty, no duplicates, parent only if
  approved/pending.**
  - A post in `draft`, `pending` or `trash` → "You cannot reply to a comment on a draft
    post." Empty → "Please type your comment text."
  - Duplicate (same post, parent, author, email, content, not trashed) → "Duplicate comment
    detected; it looks as though you’ve already said that!"
  - A reply to a spam comment becomes top-level.
- [x] **Comments box with Add Comment in the post and page editor.** A top-level comment with
  `parent_id: 0`.
- [x] **Quick Edit (text, name, email, URL).** WordPress: `wp_ajax_edit_comment`. Status and
  date are untouched. Empty text is refused.
- [x] **Edit Comment screen (author, content, status, date, parent with its rules, Move to
  Trash).** WordPress: `edit_comment`, `wp_update_comment`.
  - Status radios Approved, Pending and Spam. A status change here writes no trash meta, as
    WordPress.
  - Parent rules, each with WordPress's message: threading must be on; not itself; not
    missing, on another post or spam/trash; an approved comment can't go under a pending one;
    not under its own reply; not deeper than the maximum threading depth.
  - `comment_date_gmt` = `comment_date` minus the site offset. A comment in the Trash can't
    be edited.

### Integration

- [x] **Comments of a trashed post become post-trashed and come back on restore.** WordPress:
  `wp_trash_post_comments`, `wp_untrash_post_comments`.
  - The serialized map goes into `_wp_trash_meta_comments_status`. `comment_count` is not
    recounted, as WordPress.
- [x] **No action on a comment of a trashed post.**
  - "You cannot edit this comment because the associated post is in the Trash. Please restore
    the post first, then try again." (`wp::comment_guard` in every comment action)
- [x] **Pending count bubble in the admin menu and admin bar.** It follows live changes.
  WordPress refreshes it on page load.
- [x] **Comments column bubble on the Posts and Pages lists (approved + pending).**
  - The approved count comes from `comment_count`. The pending count is the `pending_comments`
    column. A trashed post's bubble is not a link.
- [ ] **Keyboard shortcuts for moderation (j/k/a/s/d/r/q…, off by default, a profile
  option).** Postponed (questions.md Q4).
- [x] **Desktop: comment binder page with the moderation actions as row entries, Recount
  comments.**

---

## 05 Users, profile and roles

### Users list (`users.php`)

- [x] **Users list: columns Username, Name, Email, Role, Posts; sort by username/email; 20 per
  page.** WordPress: `class-wp-users-list-table.php`.
  - Role is the first role key in `wp_capabilities` that exists in `wp_user_roles`. No role
    names are hard-coded.
  - Posts counts `post` rows that are `publish` or `private`. Your own row links to Profile.
  - Never selects `user_pass` or `user_activation_key`.
- [x] **Role views with counts (All, per role, No role).** WordPress: `count_users`.
  - Counts come from a grouped query. WordPress uses `LIKE '%"role"%'`, which also matches a
    capability of the same name. No role is `a:0:{}`.
- [x] **Search users (email / number / URL / text columns).** WordPress: `WP_User_Query`.
  - `@` searches `user_email`. Digits search `user_login` or `ID`. `http(s)://` searches
    `user_url`. Otherwise a haystack of login, URL, email, nicename and display name.
- [x] **Row actions Edit, Delete, View.** Delete is not offered on your own row.
- [x] **Screen Options (per page, hidden columns).** `users_per_page`,
  `manageuserscolumnshidden`.
- [x] **Bulk "Change role to…".** WordPress: `users.php promote`, `WP_User::set_role`.
  - `set_role` replaces the role keys and keeps the person's own capability entries. It also
    writes `wp_user_level` (administrator 10, editor 7, author 2, contributor 1, others 0).
  - No role for yourself → "Sorry, you cannot remove your own role.", and nobody changes (the
    whole list is checked first). A role without `promote_users` for yourself is skipped
    (`own_role_kept`).
  - No write when the role is unchanged.
- [x] **Delete users: confirm screen, Delete all content / Attribute all content to.**
  WordPress: `wp_delete_user`.
  - Reassign moves `post_author` of every post (all types and statuses) and `link_owner`.
  - Delete: posts and pages not in the Trash go to the Trash (still owned by the deleted id,
    as WordPress leaves them). Trashed posts, revisions and templates are deleted.
    Attachments go through the media delete. Links are deleted.
  - Then every usermeta row and the user row. Comments keep `user_id`. Sessions are ended.
  - Refusals: "You cannot delete the current user.", "Please select an option.", "Users could
    not be deleted because no user was selected for content reassignment."

### Add User, Edit User, Profile

- [x] **Add User (username, email, names, website, role).** WordPress: `edit_user`,
  `wp_insert_user`.
  - `sanitize_user` and `validate_username` (`José` is invalid), at most 60 characters.
    Duplicate login and email checks ignore case.
  - `is_email` needs a TLD of 2+ letters. The website gets `http://` prepended and is at most
    100 characters.
  - Names: `sanitize_text_field` + kses + `_wp_specialchars` (`Tom & Jerry` →
    `Tom &amp; Jerry`).
  - `user_nicename` = `sanitize_title` of the first 50 characters of the login, then `-2`.
    The display name is "First Last", or first, last, or the login.
  - 15 usermeta rows in WordPress's order: `nickname`, `first_name`, `last_name`,
    `description`, `rich_editing`, `syntax_highlighting`, `infinite_scrolling`,
    `comment_shortcuts`, `admin_color`, `use_ssl`, `show_admin_bar_front`, `locale`,
    `wp_capabilities`, `wp_user_level`, `dismissed_wp_pointers`.
  - No role given → the `default_role` option. The role must exist in `wp_user_roles`.
- [x] **New users' password value (WordPress's hash of the empty password).**
  - `$wp$2y$10$eQmci9OquS02CJRmJiXKnecxqeP4KjU81ZOawQmvvv7zhcWgA/sWC`, so WordPress treats the
    person as "must reset the password".
- [x] **Edit User: names, nickname, display name as, email, website, bio, role.** WordPress:
  `wp_update_user`.
  - The bio goes through the `pre_user_description` allow-list (a, abbr, acronym, b,
    blockquote, cite, code, del, em, i, q, s, strike, strong). `<script>x</script>` → `x`.
  - An email change clears `user_activation_key`. A role change writes `wp_capabilities` and
    `wp_user_level` and ends the person's sessions.
  - Only the fields the form shows are patched. Other preference meta keep their values.
- [x] **Profile (own record, every role).** The role argument is ignored on your own profile.
- [x] **"Display name publicly as" choices.** Nickname, username, first, last, "First Last",
  "Last First", without duplicates. The current value comes first when it is none of these.
- [x] **Own email change without confirmation e-mail.** Applied at once and no `_new_email`
  meta (Q-A3: no e-mails).
- [x] **Toolbar flag "Show Toolbar when viewing site".** `show_admin_bar_front` = `"true"` /
  `"false"`.
- [x] **Admin colour scheme: default only, value kept.** New users get `modern`. Existing
  values are never rewritten.
- [x] **Profile picture as initials.** No Gravatar.
- [~] **Sessions: Log Out Everywhere Else / Log Out Everywhere.** Vantage has no "end the
  others, keep mine" step, so we end all sessions and create a new one.
  - The person's WordPress `session_tokens` meta is deleted, so the reference WordPress signs
    them out too.
  - Profile always shows the button, because a web session can't count its sessions.

### Roles and capabilities

- [x] **Roles and capabilities read from `wp_user_roles` and `wp_capabilities`.** WordPress:
  `class-wp-user.php`, `class-wp-roles.php`.
  - allcaps = the union of the role caps, then the person's own entries on top (a `false`
    entry removes a cap), as `get_role_caps` builds it.
  - At sign-in the session gets `caps` as `,cap1,cap2,` text, so table rule scripts can test
    capabilities.
- [~] **Who may sign in to the admin (every role with `read`; no role refused).** Checked by an
  access test for the five roles. The no-role refusal was checked live only.
- [x] **Menus per role in the admin shell.** Posts `edit_posts`, Media `upload_files`, Pages
  `edit_pages`, Users `list_users` (otherwise a top-level Profile), Settings `manage_options`,
  Appearance `edit_theme_options`.
- [~] **Posts/pages lists per role (others' private posts hidden).** Covered by access tests.
  - A table rule on `admin_post` and `admin_page`: no `edit_posts` → no rows. No
    `read_private_posts` → others' private rows are hidden.
- [x] **Edit/trash/delete only what the role allows (authors own posts).** WordPress:
  `map_meta_cap`.
  - Own post: `edit_posts` (draft, pending), `edit_published_posts` (publish, future). In the
    Trash, decided by `_wp_trash_meta_status`.
  - Others' posts: `edit_others_posts` plus the published or private cap. Pages use the
    `*_pages` caps.
  - The front page, posts page and privacy page also need `manage_options`.
  - Refusals use WordPress's words ("Sorry, you are not allowed to move this item to the
    Trash.").
- [x] **Contributors submit for review (Publish → pending).** WordPress:
  `_wp_translate_postdata`.
  - Without `publish_posts`, Publish becomes `pending`, and Private becomes the previous status
    or `pending`. Without `edit_others_posts` the author can't change ("Sorry, you are not
    allowed to edit posts as this user.").
- [~] **Subscribers reach only Dashboard and Profile.** Covered by access tests (no rows in
  `admin_post`, `admin_settings`).
- [~] **Comments and media per role.** The rules were applied by chunks 03 and 04, which
  follow the roles note's shape.
- [x] **Role change takes effect at once (sessions ended).** `session.end_all(id)`.

### Postponed and left out

- [ ] **Send password reset (bulk, row, Edit User).** Postponed: needs e-mails.
- [ ] **Password on Add User, Generate password, Set New Password.** Postponed: Vantage can't
  write WordPress hashes (FEEDBACK.md).
- [ ] **Send User Notification.** Postponed: e-mails.
- [ ] **Keyboard Shortcuts, Infinite Scrolling, Language.** Postponed (Q-A5). The stored values
  are kept.
- [ ] **Administration colour schemes (9).** Postponed: the default scheme only.
- [ ] **Application Passwords.** Won't: the user left it out ("Around the request").
- [x] **Desktop: users and user meta pages.** `page/users.yaml`, `page/usermeta.yaml`.

---

## 06 Settings

### Common

- [x] **Settings menu and access (administrators only).** `manage_options`. The
  `admin_settings` table rule gives other people no rows.
- [x] **Save path: one action per screen, sanitise all, unticked = '', "Settings saved."**
  WordPress: `options.php`, `update_option`, `sanitize_option`.
  - An unticked checkbox stores `''`, as WordPress's null does (`lib/wp_options.rhai
    checkbox`).
  - A new option row gets `autoload = auto`. A row is written only when its value changed.
  - Every field is checked first. One bad field refuses the whole save. WordPress saves the
    other fields and shows a red notice.
  - Options the screen doesn't show are left alone. WordPress blanks them.

### General (`options-general.php`)

- [x] **Site Title, Tagline.** Invalid UTF-8 is stripped, then `esc_html` (`Tom & Jerry` →
  `Tom &amp; Jerry`).
- [x] **WordPress Address, Site Address.** These must start with `http(s)://`, with
  WordPress's two messages. A change clears `rewrite_rules` (`update_home_siteurl`), and
  WordPress rebuilds them on its next request.
- [x] **Administration Email Address (applied at once).** `is_email`. `admin_email` and
  `new_admin_email` are written and any `adminhash` is deleted (Q-A1: no confirmation
  e-mail).
- [x] **Membership, New User Default Role.** `users_can_register` is stored as `1`/`0`
  (`absint`). The default role must not be administrator or editor.
- [x] **Timezone (city or UTC offset), effective offset.** WordPress: `options.php:282-304`.
  - `UTC±n` → `gmt_offset = n` and `timezone_string = ''`. A city → `timezone_string` and
    `gmt_offset = ''`.
  - An unknown zone → "The timezone you have entered is not valid. Please select a valid
    timezone." The zone list comes from `mysql.time_zone_name` (`admin_timezone`).
  - The effective offset is computed once in SQL (`offset_minutes`, `CONVERT_TZ`).
- [x] **Date Format, Time Format (presets, custom, preview).** `strip_tags` + kses. The
  preview uses a port of PHP `date()` (`phpDate.ts`).
- [x] **Week Starts On.** `absint`, 0–6.
- [x] **Site Icon.** Built with chunk 03. No 512×512 crop (03 decision I12).
- [ ] **Site Language.** Postponed: English only (Q-A3).
- [x] **Fix: local times from the effective offset (named zones).** `wp::modified_now` reads
  `offset_minutes`. A site set to `Europe/Berlin` (with `gmt_offset ''`) used to get UTC times.

### Writing

- [x] **Default Post Category.** It must be a `category` term_taxonomy row (by term_id), else
  "Invalid category."
- [ ] **Default Post Format.** Postponed: post formats are out.
- [ ] **Post via email.** Postponed ("Around the request"). `mailserver_pass` is never read.
- [ ] **Update Services.** Postponed: pings are out.

### Reading

- [x] **Homepage displays posts or a static page; Homepage, Posts page.**
  - Anything other than `page` → `posts`. `page` with neither page chosen stores `posts`.
    WordPress applies this rule while drawing the screen (a write on read); ours applies it on
    save.
  - A chosen page must be a published page, else "Invalid page." A `page_on_front` change
    clears `rewrite_rules`.
- [x] **Posts per page, feed items, full text or excerpt.** `(int)`. 0 or empty → 1. Below -1
  → the absolute value.
- [x] **Search engine visibility.** Ticked → `blog_public = 0`. The public site then sends
  `noindex, nofollow`.
- [x] **Same-page and privacy-page warnings.** The same page twice is allowed. The action
  returns `same_pages` and `privacy_clash`.

### Discussion

- [x] **Default post settings (pingback flag, pings, comments).** Pings and comments are
  stored as `open` / `closed`.
- [x] **Other comment settings, threading, pagination, order.** Threading depth outside 2–10 →
  "Invalid value." Counts go through `absint`.
- [x] **Email me whenever (stored only).** Our copy sends no e-mail, and the screen says so.
- [ ] **Anyone posts a note.** Postponed: no block-editor notes.
- [x] **Before a comment appears, moderation links, moderation and disallowed keys.**
  - Key lists: lines are trimmed, empty and duplicate lines dropped, joined by `\n`
    (`"  foo \nbar\nfoo\n\n"` → `foo\nbar`). New rows get autoload `off`.
- [x] **Show Avatars.**
- [ ] **Maximum Rating, Default Avatar.** Postponed: no Gravatar (initials only).

### Media, Permalinks, Privacy

- [x] **Media: image sizes, crop, year/month folders.** Sizes go through `absint` (a negative
  value becomes its absolute value). `image_default_*` are left untouched. WordPress blanks
  them.
- [x] **Permalinks: common structures, custom structure with tags.** WordPress:
  `options-permalink.php`, `set_permalink_structure`.
  - `#` is removed, a leading `/` added and repeated `/` collapsed. A structure without
    `%tag%` → "A structure tag is required when using custom permalinks."
  - Each option is written only when changed. Any change clears `rewrite_rules`.
- [x] **Permalinks: category base, tag base.** `topics/` → `/topics/`.
- [ ] **Permalinks: .htaccess rules to paste.** Postponed. It is proposed as won't: the copy
  serves no PHP and never writes the original's files (Q-A6).
- [x] **Privacy: select the privacy policy page.** A draft or published page, else "Invalid
  page." The action returns WordPress's notice for each case: updated, removed, none set, or
  "update your menus".
- [x] **Privacy: create a privacy policy page (our starter text).** A draft page "Privacy
  Policy" made like every new page, with our own headings (WordPress's suggested text is not
  copied).
- [x] **Privacy: missing / trashed page notices.** These come from `privacy_page_status`.
- [ ] **Privacy: Policy Guide tab.** Postponed.
- [x] **Desktop: options page.** `page/options.yaml`, whose toolbar carries every settings
  action.

---

## 07 Public site

### API and look

- [x] **The `site` API: anonymous (`auth: none`), entities, columns, filters, never
  emails/IPs/passwords.** WordPress: anonymous `WP_Query` rules.
  - 11 read-only entities over `site_*` query tables that already hold the public condition
    (published, not protected, approved).
  - Never served: `post_password`, `user_email`, `user_login`, `user_pass`,
    `comment_author_email`, `comment_author_IP`, `comment_agent`, any other usermeta, and any
    unlisted option.
  - `auth: none` applies to this API only. It is not `session.anonymous`, which would open the
    admin API.
- [x] **The look (colours, type, spacing, buttons, links).** Twenty Twenty-Five's
  `theme.json`, described and written anew.
  - Manrope 300 for body text and Fira Code for code, both bundled (no Google request).
  - Tokens: `#FFFFFF`, `#111111`, `#FFEE58`, `#F6CFF4`, `#503AA8`, `#686868`, `#FBFAF3`.
- [x] **Header: site title and navigation (`wp_navigation` post, page-list fallback, submenus,
  mobile overlay).** WordPress: `blocks/navigation.php`, `blocks/page-list.php`.
  - The navigation comes from the newest published `wp_navigation` post. With none, the page
    list (`menu_order`, title, children as submenus).
  - `kind: post-type` links follow the target's current URL, not the stored `url`.
    `aria-current="page"` marks the current item. Below about 600 px the menu becomes an
    overlay.
- [x] **Footer: site title, tagline, navigation, our line (no placeholder links, no credit).**
  The bottom line is `© <year> <site title>`.

### Lists

- [x] **Home: latest posts with sticky posts first on page 1.** WordPress: `class-wp-query.php`
  (sticky).
  - Sticky posts appear only at the top of page 1 and are left out of later pages (A5).
    WordPress shows them twice.
- [x] **Home: static front page and posts page (`show_on_front`, `page_on_front`,
  `page_for_posts`).**
- [x] **Pagination (`posts_per_page`, Previous Page / numbers / Next Page).** Follows
  `paginate_links` with `mid_size` 2 and `end_size` 1. A page past the end is the 404.
- [x] **Category archive (with child categories), tag archive, author archive.** WordPress:
  `include_children`, `get_the_archive_title`.
- [x] **Date archives (year, month, day).** `m=2026`, `m=202611`, `m=20261206` and
  `year`/`monthnum`/`day`.
- [~] **Search (posts and pages, words AND, `-word` excludes; date order) and "nothing
  found".** `-word` is ignored: clients have no "not like" (FEEDBACK.md).
  - Words AND across title, excerpt and content, in date order (A6: no relevance ranking).
  - Protected posts are searched by title only. WordPress also searches their content.
- [x] **"More posts" under single and search.** The 4 latest posts, sticky first.

### Single, page, rendering

- [x] **Single post: title, featured image, written by / in categories, content, tags,
  previous/next.** WordPress: `get_adjacent_post`.
  - Previous / next: the same post type, ties broken by ID.
- [x] **Page (featured image, title, content; no comments).**
- [x] **Multi-page posts (`<!--nextpage-->`, "Pages: 1 2").** WordPress: `setup_postdata`,
  `wp_link_pages`.
- [x] **404 screen (unknown URL, private, draft, pending, scheduled, trashed).** The SPA
  answers HTTP 200 (FEEDBACK.md).
- [x] **Content rendering: wpautop, texturize, block markup, more tag, `[caption]`,
  `[gallery]`, other shortcodes as text, upload URLs, srcset.** WordPress: `the_content`
  filters.
  - The filter order is do_blocks → wptexturize → wpautop (skipped for block content) →
    shortcode_unautop → shortcodes → upload URLs → srcset/lazy → DOMPurify.
  - `[caption]` → `<figure id="attachment_N" aria-describedby=… class="wp-caption
    align…"><figcaption>`.
  - `[gallery]` without `ids` uses the attached images (`menu_order ASC, ID ASC`), 3 columns,
    thumbnail size by default.
  - The `(more…)` link has `aria-label="Continue reading <title>"`. On the single view it
    becomes `<span id="more-ID">`.
- [ ] **Smilies (`:)` → emoji).** Won't (A9): WordPress's own default output is plain emoji
  anyway.
- [x] **URLs for every permalink structure (plain, day/month and name, numeric, post name,
  custom; bases; front; date/ prefix).** WordPress: `link-template.php`,
  `class-wp-rewrite.php`.
  - `%category%` is the lowest term_id category with its parents. `%author%` is
    `user_nicename`. The trailing slash follows the structure.
  - `front` (for example `/archives/`) goes before category, tag, author and date URLs.
    `date/` is inserted when `%post_id%` is among the first three tags.
  - Page paths are tried first when the structure starts with `%postname%`, `%category%`,
    `%author%` or static text ("verbose page rules").
- [~] **Canonical URLs (plain → pretty, wrong date → right).** Uses `replaceState`. An SPA
  can't send a 301.
- [x] **`?attachment_id=` goes to the file (attachment pages off).** `location.replace` to the
  `/wp-content/uploads/` URL.

### Comments on the site

- [x] **Threaded comments list (depth, order, reply links, by-author mark, avatars as
  initials).** Up to `thread_comments_depth`, with no Reply link at the last level.
  `comment_order` asc.
- [x] **Comment form and its submission rules.** WordPress: `wp_handle_comment_submission`,
  `wp_new_comment`, `wp_allow_comment`, `check_comment`, `wp_check_comment_disallowed_list`,
  `wp_check_comment_flood`. The rules, in WordPress's order:
  1. A reply to a missing or unapproved parent → "Sorry, replies to unapproved comments are
     not allowed."
  2. A missing, private, trashed, draft, pending or scheduled post → "Sorry, comments are not
     allowed for this item." (ours names the reason; WordPress shows a blank page)
  3. Closed: `comment_status <> 'open'`, or for posts with `close_comments_for_old_posts = 1`,
     `post_date_gmt` older than `close_comments_days_old` → "Sorry, comments are closed for
     this item."
  4. Password required and missing → "This post is password protected."
  5. `comment_registration = 1` → "Sorry, you must be logged in to comment."
  6. `require_name_email`: an empty name or email → "Please fill the required fields." A bad
     email → "Please enter a valid email address."
  7. Empty text → "Please type your comment text."
  8. Lengths: name 245 bytes, email 90, URL 190, content 65525, each with its message.
  9. Cleaning: the name goes through tag stripping, whitespace collapsing and
     `_wp_specialchars`. The email is trimmed. The URL gets `http://` added and a non-http
     scheme dropped. The content goes through the kses comment allow-list, with `rel="nofollow
     ugc"` added to links. The agent is cut to 254 characters. The parent is reset unless it
     is approved or pending.
  10. Duplicate (post, parent, author, email, content, not trashed) → "Duplicate comment
      detected; it looks as though you’ve already said that!"
  11. Flood: the newest comment with this email in the last hour less than 15 s ago → "You
      are posting comments too quickly. Slow down." The IP half is the action's `rate_limit`.
  12. Approval: `comment_moderation = 1` → held. Links (anchors plus bare URLs and emails) at
      or above `comment_max_links` → held. A `moderation_keys` line (case-insensitive) in
      name, email, URL, content or agent → held. `comment_previously_approved` → approved only
      when this name and email already have an approved comment. A `disallowed_keys` line →
      `trash`, which is answered as "held" so a blocked writer learns nothing.
  13. Insert as a guest (`user_id 0`, karma 0, type `comment`). When approved, recount
      `comment_count`.
- [~] **Commenter's IP stored, IP in moderation/blocklist matching, flood by IP.** An action
  can't read the IP (FEEDBACK.md). `rate_limit` per address is used instead, and the IP is
  stored empty.
- [x] **"Remember me" for name, email, website.** Kept in `localStorage`. WordPress uses
  cookies.
- [x] **Held comment shown to its writer with the moderation note.** Kept in `localStorage`
  per post for up to 30 days, until it is approved.
- [~] **Comment paging (`page_comments`, `comments_per_page`, `default_comments_page`).** Paging
  is off on this site. All comments show on one page, with no Older/Newer links yet.
- [ ] **Signed-in commenting ("Logged in as …").** Won't (A3): the site has no sign-in.

### Privacy and visibility

- [x] **Password-protected posts and pages without cookies (one password unlocks all posts
  that use it, 10 days).** WordPress: `post_password_required`, `get_the_password_form`,
  `wp-login.php postpass`.
  - `site_post_unlock` compares exactly (no trimming) and is rate-limited (0.2/s, burst 5). A
    wrong password → "That password is incorrect." WordPress gives no feedback.
  - The last correct password is kept for 10 days and tried silently on other protected
    posts. The content is held in memory only. Titles get "Protected: ".
- [x] **Private posts hidden, scheduled posts hidden until published.**
- [x] **Document titles.** `<page> – <site>`. Home is `<site> – <tagline>`
  (`wp_get_document_title`).

---

## 08 Revisions, autosave, post locks and cleanup

### Revisions

- [x] **A revision row on every content change (title, content, excerpt), skipped when
  unchanged, on auto-drafts and on new rows.** WordPress: `wp_save_post_revision`,
  `_wp_put_post_revision`, `_wp_post_revision_data`.
  - Compared with the latest non-autosave revision under `normalize_whitespace`: trim,
    CR → LF, runs of LF collapsed, runs of spaces and tabs collapsed. `footnotes` meta is
    compared too.
  - The row: `post_name "<id>-revision-v1"`, `inherit`, `revision`, parent = the post. All
    four dates = the parent's `post_modified` / `post_modified_gmt`. Closed / closed. guid
    `<home>/?p=<new id>`.
  - `footnotes` meta is copied onto the revision. Inserts (Add New, `navigation_create`) and
    auto-drafts make none.
- [x] **Revisions limit (`WP_POST_REVISIONS`, default unlimited), oldest deleted first,
  autosaves never deleted.** `revisions_to_keep() = -1` is a constant in `lib/wp.rhai`.
  Autosaves are skipped, not replaced.
- [~] **Revisions on pages, navigation menus (09) and global styles (11) too.** The features.md
  status says pages are built and that `navigation_save` and `styles_apply` must call
  `wp::save_revision`. Both now do.
- [x] **Publish box "Revisions: N Browse".**
- [x] **Revisions box listing every revision (author, time ago, date, [Autosave]).** Hidden by
  default (`revisionsdiv` in the `metaboxhidden_post` defaults).

### Compare and restore

- [x] **Compare Revisions screen: slider, Previous/Next, From/To cards, split diff of
  Title/Content/Excerpt.** WordPress: `wp_prepare_revisions_for_js`, `wp_get_revision_ui_diff`.
  - Current = the non-autosave revision whose `post_modified_gmt` equals the post's (the
    highest ID wins). Otherwise the last non-autosave revision.
  - With one revision, the post itself is appended as current (restore off). Title is always
    shown.
  - The diff runs in the browser on rows already loaded. WordPress makes an Ajax call per
    slider tick.
- [x] **Compare any two revisions.** `?from=&to=`.
- [x] **Restore This Revision / Restore This Autosave.** WordPress: `wp_restore_post_revision`.
  - Title, content and excerpt go back onto the post. Status, slug, dates and terms are
    untouched. `_edit_last` = the restorer. `footnotes` meta is copied back. A new revision is
    written.
  - A post locked by someone else is refused with the reason (WordPress silently redirects).
    "Invalid revision." / "Revisions are disabled."

### Autosave

- [x] **Autosave every 60 s: own draft overwritten in place; otherwise one autosave per user
  per post `<id>-autosave-v1`.** WordPress: `wp_autosave`, `wp_create_post_autosave`.
  - Own unlocked draft or auto-draft: `wp::write_post` with no revision (`DOING_AUTOSAVE`).
    Sets `_edit_last` and the lock.
  - Otherwise the user's autosave row is overwritten in place, with all four dates set to now.
  - Fires only when the text changed. WordPress's heartbeat polls.
- [x] **Autosave equal to the post is deleted.**
- [x] **"There is an autosave of this post that is more recent than the version below. View
  the autosave".** Shown when the autosave's `post_modified_gmt` is newer than the post's and a
  normalised field differs.
  - WordPress deletes an equal autosave while rendering (a write on read). Ours doesn't.
- [x] **"Draft saved at 3:04:12 pm." status line and "Last edited by X on <date> at <time>".**
- [x] **Browser backup: "The backup of this post in your browser is different from the version
  below. Restore the backup".** `sessionStorage` key `press-autosave-<id>`, debounced 1 s.

### Post locks

- [x] **Edit lock `_edit_lock` "time:user" set on opening the editor and refreshed while open;
  released on leaving.** WordPress: `wp_set_post_lock`, `wp_refresh_post_lock`,
  `wp_remove_post_lock`.
  - The lock window is 150 s. A lock without a user part falls back to `_edit_last`, and the
    user must exist.
  - Release sets `"<now − 150 + 5>:<user>"` (expires in 5 s). Refreshed every 30 s.
- [x] **"X is currently editing this post. Do you want to take over?" dialog: Go back, Preview,
  Take over.**
- [x] **"X has taken over and is currently editing." for the one who lost the lock; their
  unsaved text kept as an autosave.**
- [x] **Lock shown in the Posts and Pages lists ("X is currently editing", lock icon, no
  checkbox).** Query table `admin_post_lock`, re-read every 10 s.
- [x] **A locked post can't be trashed by someone else; bulk Trash and Bulk Edit skip locked
  posts.** Messages: "You cannot move this item to the Trash. X is currently editing." and
  "1 post not updated, somebody is editing it."

### Cleanup

- [x] **Delete a post for good also deletes its revisions and their meta.** Shared
  `wp::delete_post`. `post_purge` covers any post type except attachments and revisions.
- [x] **Cleanup: auto-drafts older than 7 days deleted.** WordPress: `wp_delete_auto_drafts`.
  - Workflow `cleanup_auto_drafts` (poll 1 h) over query table `cleanup_auto_draft`
    (`DATE_SUB(NOW(), INTERVAL 7 DAY) > post_date`).
- [x] **Cleanup: posts and comments in the Trash for 30 days (`EMPTY_TRASH_DAYS`) deleted.**
  WordPress: `wp_scheduled_delete`.
  - Workflow `cleanup_trash` (poll 1 h) over `cleanup_trash` (`_wp_trash_meta_time` older than
    30 days).
  - A record restored meanwhile loses only its two trash meta rows. Runs are idempotent.
    WordPress's cleanup runs only on page visits.
- [x] **Desktop: revisions, autosaves and `_edit_lock` rows visible on the existing `post` and
  `postmeta` pages.**

---

## 09 Menus (site navigation)

- [x] **Appearance > Menus screen: pick a menu, see which one the site header uses.**
  WordPress: `get_most_recently_published_navigation`.
  - `in_header` = the newest published `wp_navigation` by `post_date`, then `ID`. The screen
    says out loud which menu the header shows.
- [x] **Create a menu ("Navigation", "Navigation 2", …).** WordPress: REST create →
  `wp_insert_post`.
  - Published, closed / closed, guid `<home>/?p=<ID>`, slug unique among `wp_navigation` posts.
    No revision (an insert).
  - The first menu of a site starts with `<!-- wp:page-list /-->`, as WordPress's fallback
    creates it.
- [x] **Rename a menu.** The title only. The slug is kept. An empty name → "Enter a menu name."
- [x] **Delete a menu (for good, with its revisions).** `wp::delete_post`.
- [x] **Add pages, posts, categories, tags as links.** WordPress: `updateAttributes`.
  - `label` is the HTML-escaped title (`&` → `&amp;` unless it starts an entity, `<` →
    `&lt;`). `type` is post/page/category/tag (`post_tag` → `tag`). `kind` is `post-type` or
    `taxonomy`.
  - `url` is the permalink at save time (plain forms `?page_id=`, `?p=`, `?cat=`, `?tag=`).
- [x] **Add a custom link (URL + link text).** No `type` and no `id`. `http://` is prepended
  when there is no scheme (`prependHTTP`). `mailto:` and `tel:` are kept.
- [x] **"All pages" item (the Page List block) and turning it into separate links.** "Edit as
  links" makes one link per published page, nested as the pages are.
- [x] **Edit a link: label, URL (custom only), open in new tab.** `opensInNewTab` is written
  only when true (defaults are omitted).
- [x] **Order and nest links (submenus), drag and keyboard buttons, up to 5 levels.** Deeper →
  "Menus can be nested at most 5 levels deep."
- [x] **Remove a link.** Removing every item leaves empty content, and the header then lists
  all pages.
- [x] **Blocks the editor doesn't know (search, social links, home link, …) kept untouched.**
  - `raw` items keep their exact source text. Unedited attributes are kept as raw JSON text in
    their original order. A label read from markup goes back verbatim.
- [x] **Links to drafts, trashed or deleted posts flagged in the editor (hidden on the
  site).** Tags "Draft", "In the Trash", "Deleted" (WordPress: `item-should-render.php`).
- [x] **Each save writes a revision.** `wp::save_revision`. No `_edit_last`, as the REST route.
  - Markup written byte for byte: attributes in schema order (`label`, `type`, `description`,
    `rel`, `id`, `opensInNewTab`, `url`, `title`, `kind`, …).
  - JSON escaping as `serialize_block_attributes`: `"`, `\`, `<`, `>`, `&` and `--` escaped;
    `/` and non-ASCII kept.
  - Blocks are joined by `\n\n`. Self-closing `<!-- wp:name {attrs} /-->`.
- [x] **The public site's header reads the same post (contract for chunk 07).**
- [x] **Desktop: `wp_navigation` rows on the existing `post` page.** The Appearance page also
  lists them.

---

## 10 Dashboard widgets

- [x] **Activity: Publishing Soon (next 5 scheduled posts).** `future` ascending, window 5.
- [~] **Activity: Recently Published (latest 5) with Today / Tomorrow / "Mar 5th" dates.**
  Titles always link to the editor. WordPress links the public post for people who can't edit
  it; our editor refuses them instead.
  - Date rule: Today / Tomorrow in site time, `M jS` this year, `M jS Y` otherwise, plus
    `time_format`. The browser's time zone is never used.
- [x] **Activity: Recent Comments (5, approved and pending, any type but notes) with "From X on
  Post [Pending]" and excerpt.**
  - The excerpt has tags stripped and line breaks as spaces, then 20 words and "…".
    "Password protected" shows for protected posts. Pingbacks show "Pingback on <post>".
- [x] **Comment moderation links: Approve / Unapprove, Reply (inline), Edit, Spam, Trash, View,
  with Undo.** These call chunk 04's actions. View shows only on approved comments.
- [x] **Comment views line: All (n) | Mine (n) | Pending (n) | Approved (n) | Spam (n) | Trash
  (n).**
- [x] **"No activity yet!"** A section with no rows is hidden.
- [x] **Quick Draft: Your Recent Drafts (3 of the user's drafts, "View all drafts" when
  more).** WordPress: `wp_dashboard_recent_drafts`. Reads 4, shows 3, sorted by
  `post_modified` descending.
- [x] **Welcome panel with Dismiss, shown per `show_welcome_panel`.** Stores `"0"` / `"1"` and
  adds the row when missing. Only people who may edit theme options.
- [x] **Screen Options: show/hide At a Glance, Activity, Quick Draft, Welcome.** WordPress:
  `wp_ajax_closed_postboxes`.
  - `metaboxhidden_dashboard` is serialized, for example
    `a:2:{i:0;s:21:"dashboard_site_health";i:1;s:18:"dashboard_activity";}`.
  - One box changes per action. Boxes we don't show (Site Health, Events and News) keep
    WordPress's choices. An unknown box → "Unknown box."
- [x] **Collapse / expand a widget.** `closedpostboxes_dashboard`.
- [x] **Move a widget up / down (and between columns by drag).** WordPress:
  `wp_ajax_meta_box_order`.
  - `meta-box-order_dashboard` = `a:4:{s:6:"normal";…s:4:"side";…s:7:"column3";…s:7:"column4";…}`.
    The first write starts from WordPress's default places.
  - Up from the top of a column goes to the end of the previous column. Down from the bottom
    goes to the start of the next.

---

## 11 Appearance

- [x] **Appearance > Themes: the active theme's card (name, version, author, description) and
  links to Styles, Menus, Site identity.** Any other `stylesheet` value shows a note and makes
  no write.
- [x] **Appearance > Styles: Default and the 8 TT5 style variations as cards with colour and
  font previews; the active one marked.**
  - The variation data is generated once from the reference (`tests/tt5-style-variations.php`
    → `tests/tt5-style-variations.sql` → table `style_variation`).
  - Active card: `{styles, settings}` deep-compared with each variation (key order ignored).
- [x] **Apply a style variation (writes the user global styles post as the Site Editor
  does).** WordPress: REST global-styles `prepare_item_for_database`.
  - The REST-normalised form is written verbatim:
    `wp_json_encode({styles, settings, isGlobalStylesUserThemeJSON: true, version: 3},
    JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP)`. It is not the raw theme file, which
    would turn the palette into custom colours.
  - `post_modified` is set to now and a revision is written.
- [x] **Back to Default (reset).**
  `{"styles":[],"settings":[],"isGlobalStylesUserThemeJSON":true,"version":3}`.
- [x] **Warn before replacing customisations made in WordPress's Site Editor ("Custom"
  state).** "Replace the custom styles with “Evening”?"
- [x] **Create the user global styles post when missing (with its `wp_theme` term).**
  - "Custom Styles", `wp-global-styles-<urlencoded stylesheet>`, content
    `{"version": 3, "isGlobalStylesUserThemeJSON": true }`. Creates the `wp_theme` term when
    missing, adds the relationship, and sets the count directly.
- [x] **Site identity: Site Title and Tagline.** `wp::esc_html` (`&` not followed by an entity
  → `&amp;`; `<` `>` `"` `'` → entities).
- [x] **Site identity: Logo (choose from the Media Library, remove).** WordPress: REST setting
  `site_logo`.
  - It must be an image attachment. Removing it deletes the `site_logo` row and drops
    `custom_logo` from `theme_mods_<stylesheet>` (re-serialized).
- [x] **Site identity: Site Icon (square image, remove).** The metadata width must equal the
  height. A non-square image is refused, because Vantage can't crop. Remove stores `0`, as
  General does.
- [~] **The public site follows the active variation and the site identity.** Palette, body and
  heading fonts, text and background colours, and the Site Icon are applied. A variation's
  per-block styles (button shapes, duotone, uppercase site title) are not.
- [ ] **Widgets screen.** Won't: block themes have no widget areas (chunks.md Q3).
- [ ] **Theme switching, installing, the Site Editor, Fonts.** Won't: out of scope ("Around
  the request").

---

## Desktop app (every table, every action reachable)

The desktop menu (`menu/left.yaml`) has 16 entries, one per page below. Every WordPress table
(`wp_posts`, `wp_postmeta`, `wp_comments`, `wp_commentmeta`, `wp_terms`, `wp_term_taxonomy`,
`wp_term_relationships`, `wp_termmeta`, `wp_users`, `wp_usermeta`, `wp_options`, `wp_links`)
has a binder page. The project defines 56 tables in `table/*.yaml`: the WordPress tables, the
`admin_*` and `site_*` query tables, cleanup sets, and local SQLite tables (`session`,
`upload_file`, `upload_staging`, `style_variation`).

| page | observes | toolbar entries | row entries |
|---|---|---|---|
| `posts.yaml` Posts (all types) | `post` | `post_new` (Add New Post), Add New Page, Quick Draft…, Bulk Edit…, Empty Trash, `post_autosave`, `post_lock_take`, Empty Pages Trash | Save…, Quick Edit…, Move to Trash, Restore, Delete Permanently, Take edit lock, Release edit lock, Restore This Revision, Recount comments, Publish scheduled post |
| `media.yaml` Media | `admin_media` | `media_upload_desktop` (Upload…), Clear failed uploads | Edit details…, Attach…, Detach, Set as featured image of post…, Remove featured image of post…, Delete Permanently |
| `upload_files.yaml` Upload files | `upload_file`, `upload_staging` (two binders) | none (review of stored bytes and staging rows) | none |
| `comments.yaml` Comments | `comment` | Recount comments, Empty Spam, Empty Trash | Approve, Unapprove, Reply…, Quick Edit…, Edit…, Spam, Not Spam, Trash, Restore, Delete Permanently |
| `terms.yaml` Terms | `term` | none | none |
| `term_taxonomies.yaml` Term taxonomies | `term_taxonomy` | Add term… | Edit term…, Delete term |
| `term_relationships.yaml` Term relationships | `term_relationship` | none | none |
| `links.yaml` Links | `link` | none | none |
| `users.yaml` Users | `user` | `user_create` (Add User), `user_set_role` (Change role) | Edit…, Delete…, Log Out Everywhere |
| `postmeta.yaml` Post meta | `postmeta` | none | none |
| `commentmeta.yaml` Comment meta | `commentmeta` | none | none |
| `termmeta.yaml` Term meta | `termmeta` | none | none |
| `usermeta.yaml` User meta | `usermeta` | Screen Options…, Dashboard preferences, `dashboard_box_toggle`, `dashboard_box_collapse`, `dashboard_box_move`, `welcome_panel_set` | none |
| `options.yaml` Options | `option` | `settings_general_save`, `settings_writing_save`, `settings_reading_save`, `settings_discussion_save`, `settings_media_save`, `settings_permalink_save`, `settings_privacy_set_page`, `settings_privacy_create_page`, `site_identity_save` | none |
| `appearance.yaml` Appearance | `admin_navigation` (Menus), `style_variation` (Styles) | `navigation_create`, `navigation_save`, Delete Menu…; `styles_apply` | none |

Actions not reached from a desktop page, and why:

- `sign_in`, `sign_out`: web admin only (the desktop has its own session).
- `site_comment_submit`, `site_post_unlock`: the public site's API.
- `media_upload_start`, `media_upload_finish`, `media_probe_file`, `media_process_file`,
  `media_remove_files`: called by other actions. The desktop upload calls `media_upload_finish`.
- `media_upload_form`: the form `media_upload_desktop` opens.
- `page_templates`: a read for the Template dropdowns.
- `settings_site_icon_save`: General's Site Icon button. On the desktop `site_identity_save`
  sets the icon.
- `post_publish_due`, `post_purge`, `cleanup_auto_draft_delete`, `cleanup_trash_delete`: run
  by the workflows `publish_scheduled`, `cleanup_auto_drafts` and `cleanup_trash`. The Posts
  page's "Publish scheduled post" runs the same `wp::publish_due`.

---

## APIs

### `api/admin.yaml` (Press admin, `auth: session`)

Every entity denies insert, update and delete. Writes go through actions only.

| entity | query table | notes |
|---|---|---|
| `posts` | `admin_post` | filter by status, author, month, category/tag ids, title, haystack, sticky, ID; refresh 10 s |
| `pages` | `admin_page` | `tree_key` order, depth, parent title, template, page state |
| `comments` | `admin_comment` | `type_group`, parent author, post status, pending per post; refresh 30 s |
| `post_edit` | `admin_post_edit` | the editor's row (incl. trashed), categories, tags, sticky, last editor |
| `post_months` | `admin_post_month` | months per `post_type` |
| `categories` | `admin_category` | term id, parent tt id, depth, path |
| `tags` | `admin_tag` | |
| `authors` | `admin_author` | people who can write posts, "Display Name (login)" |
| `glance` | `admin_glance` | At a Glance counts, `blog_public` |
| `site` | `admin_site` | public display options every role reads |
| `users` | `admin_user` | role, role name, posts, has_content (rule: own row without `list_users`) |
| `user_role_counts` | `admin_user_role_count` | |
| `roles` | `admin_role` | names from `wp_user_roles` |
| `settings` | `admin_settings` | every option of the seven Settings screens (rule: `manage_options`) |
| `timezones` | `admin_timezone` | IANA names from MySQL |
| `media` | `admin_media` | mime group, file, alt, sizes, thumb / medium / large files |
| `media_months` | `admin_media_month` | |
| `attach_targets` | `admin_attach_target` | posts and pages that media can attach to |
| `revisions` | `admin_revision` | `is_autosave`, `is_current`; refresh 10 s |
| `post_locks` | `admin_post_lock` | active `_edit_lock` rows; refresh 10 s |
| `navigations` | `admin_navigation` | `in_header` |
| `style_variations` | `style_variation` | generated TT5 variations |
| `global_styles` | `admin_global_styles` | the user styles post |

23 entities. Media route: `/wp-content/uploads/` over `upload_file_served` (public, cache
86400).

Actions (64): `sign_in`, `sign_out`, `post_trash`, `post_restore`, `post_delete`,
`posts_empty_trash`, `post_new`, `post_save`, `post_quick_edit`, `post_bulk_edit`,
`quick_draft`, `term_add`, `term_update`, `term_delete`, `screen_options_get`,
`screen_options_save`, `page_templates`, `comment_approve`, `comment_unapprove`,
`comment_spam`, `comment_unspam`, `comment_trash`, `comment_restore`, `comment_delete`,
`comment_empty`, `comment_reply`, `comment_quick_edit`, `comment_save`, `user_create`,
`user_update`, `user_set_role`, `user_delete`, `user_sessions_end`, `settings_general_save`,
`settings_writing_save`, `settings_reading_save`, `settings_discussion_save`,
`settings_media_save`, `settings_permalink_save`, `settings_privacy_set_page`,
`settings_privacy_create_page`, `media_upload_start`, `media_upload_finish`, `media_update`,
`media_attach`, `media_detach`, `media_delete`, `post_set_thumbnail`, `post_remove_thumbnail`,
`settings_site_icon_save`, `post_autosave`, `post_lock_take`, `post_lock_release`,
`revision_restore`, `dashboard_prefs_get`, `dashboard_box_toggle`, `dashboard_box_collapse`,
`dashboard_box_move`, `welcome_panel_set`, `navigation_save`, `navigation_create`,
`navigation_delete`, `styles_apply`, `site_identity_save`.

### `api/site.yaml` (Public site, `auth: none`)

All entities are `read_only` and observe `site_*` query tables.

| entity | query table | notes |
|---|---|---|
| `settings` | `site_settings` | named public options, `sticky_ids`, `site_icon`; loaded at once |
| `posts` | `site_post` | published posts; content blank when protected; `comments_open` computed in SQL; category tree ids |
| `pages` | `site_page` | published pages, template |
| `search_results` | `site_search` | posts and pages (UNION) |
| `terms` | `site_term` | categories and tags |
| `authors` | `site_author` | display name, nicename, description, post count |
| `comments` | `site_comment` | approved comments on published, unprotected posts; `by_post_author` |
| `attachments` | `site_attachment` | file, alt, width, height, sizes JSON |
| `navigation` | `site_navigation` | the newest published `wp_navigation` |
| `global_styles` | `site_global_styles` | `post_content` only |
| `archive_months` | `site_month` | |

11 entities. Actions (2): `site_comment_submit` (rate-limited to about one per 15 s per
address, burst 2) and `site_post_unlock` (0.2/s, burst 5). Media route as the admin's. API
`rate_limit` 50/s, burst 200.

---

## Rules in code

### Actions (`action/*.yaml`: 95 files; 76 `script`, 16 `form`, 3 `confirm`)

- `cleanup_auto_draft_delete`: one auto-draft older than 7 days deleted for good, run by
  `workflow/cleanup_auto_drafts.yaml`.
- `cleanup_trash_delete`: one post or comment whose 30 days in the Trash are over, deleted
  (or its trash meta dropped when it was restored), run by `workflow/cleanup_trash.yaml`.
- `comment_approve`: Approve; `comment_approved '1'`, posts recounted.
- `comment_delete`: Delete Permanently; replies move up a level, meta deleted; a comment
  outside Spam and Trash is trashed instead.
- `comment_empty`: Empty Spam / Empty Trash; every comment of that status submitted before the
  list was loaded.
- `comment_quick_edit`: Quick Edit; text, name, email, URL; status and date untouched.
- `comment_quick_edit_form`: desktop form for `comment_quick_edit`.
- `comment_recount`: Recount comments; `comment_count` from approved comments, after a raw
  desktop edit.
- `comment_reply`: Reply / Approve and Reply / Add Comment; the signed-in user is the author,
  the reply is approved.
- `comment_reply_form`: desktop form for `comment_reply`.
- `comment_restore`: Restore; the remembered status back, trash meta deleted.
- `comment_save`: Update comment (Edit Comment screen); author, content, status, date, parent
  with WordPress's rules.
- `comment_save_form`: desktop form for `comment_save`.
- `comment_spam`: Spam; the status before is kept in `_wp_trash_meta_status` / `_time`.
- `comment_trash`: Trash; the status before is kept in `_wp_trash_meta_status` / `_time`.
- `comment_unapprove`: Unapprove; `comment_approved '0'`, posts recounted.
- `comment_unspam`: Not Spam; the remembered status back (`'0'` when none), trash meta
  deleted.
- `confirm_delete`: desktop confirmation before a permanent delete.
- `confirm_empty`: desktop confirmation before emptying Spam or Trash.
- `dashboard_box_collapse`: Show or hide panel; edits `closedpostboxes_dashboard`.
- `dashboard_box_move`: Move box; writes the whole `meta-box-order_dashboard`, starting from
  the default places.
- `dashboard_box_toggle`: Show on screen; edits `metaboxhidden_dashboard` and keeps the other
  ids.
- `dashboard_prefs_get`: the person's Dashboard preferences (hidden, collapsed, order,
  Welcome).
- `media_attach`: Attach; only `post_parent` changes (`only_unattached` for Insert Media).
- `media_attach_form`: desktop form for `media_attach`.
- `media_delete`: Delete Permanently; featured-image links, comments, meta, row, `upload_file`
  rows, then files.
- `media_detach`: Detach; `post_parent 0`, nothing else.
- `media_probe_file`: reads an upload's format, width, height and EXIF orientation
  (ImageMagick).
- `media_process_file`: writes the upload and its sizes into `data/uploads` and stores each
  file in `upload_file`.
- `media_remove_files`: deletes files from `data/uploads`; missing ones skipped.
- `media_staging_clear`: Clear failed uploads; staging rows older than an hour.
- `media_update`: Save attachment details; changed fields only, alt stripped, slug unique
  across types.
- `media_update_form`: desktop form for `media_update`.
- `media_upload_desktop`: Upload…; a desktop file into staging, then `media_upload_finish`.
- `media_upload_finish`: Finish an upload; checks the bytes, picks folder, name and slug,
  writes the files, inserts the attachment.
- `media_upload_form`: desktop form for `media_upload_desktop`.
- `media_upload_start`: Start an upload; checks who, type, size and post before sending, then
  a signed PUT URL.
- `navigation_create`: Create Menu; a published `wp_navigation` post, no revision.
- `navigation_delete`: Delete Menu; the menu deleted for good with its revisions and meta.
- `navigation_delete_form`: desktop form for `navigation_delete`.
- `navigation_save`: Save Menu; items written as block markup byte for byte, optional rename,
  a revision.
- `page_templates`: the theme's page templates for the Template dropdowns.
- `post_autosave`: Autosave; own unlocked draft saved in place, otherwise the user's
  `<id>-autosave-v1` row.
- `post_bulk_edit`: Bulk Edit; indeterminate categories kept, tags added, pages' parent and
  template.
- `post_bulk_edit_form`: desktop form for `post_bulk_edit`.
- `post_delete`: Delete Permanently; revisions, comments, meta, terms, sticky, menu items;
  children move up.
- `post_lock_release`: Release edit lock; your lock set to expire in 5 s.
- `post_lock_take`: Take over; checks or takes `_edit_lock`.
- `post_new`: Add New Post; inserts the auto-draft (`post_type page` for Add Page).
- `post_publish_due`: Publish scheduled post; status only, default category, guid, recount.
- `post_purge`: the cleanup's Delete Permanently; auto-drafts and trashed rows of any type
  except attachments and revisions.
- `post_quick_edit`: Quick Edit; content untouched, a draft's slug made unique as if
  published.
- `post_quick_edit_form`: desktop form for `post_quick_edit`.
- `post_remove_thumbnail`: Remove featured image; the `_thumbnail_id` rows go.
- `post_restore`: Restore; back as a draft, or the previous status for Undo.
- `post_save`: Save post; the editor's Save Draft / Pending / Publish / Update through
  `wp::write_post`.
- `post_save_form`: desktop form for `post_save`.
- `post_set_thumbnail`: Set featured image; one `_thumbnail_id` row, images only.
- `post_trash`: Move to Trash; trash meta, `__trashed` slug, comments post-trashed, recount.
- `posts_empty_trash`: Empty Trash; every trashed post (or page) deleted permanently.
- `posts_empty_trash_confirm`: desktop confirmation for Empty Trash.
- `quick_draft`: Save Draft (Dashboard Quick Draft); floating date, default category,
  `_edit_last`.
- `quick_draft_form`: desktop form for `quick_draft`.
- `revision_restore`: Restore This Revision; title, content and excerpt back, `_edit_last`,
  footnotes, a new revision.
- `screen_options_form`: desktop form for `screen_options_save` (user 1).
- `screen_options_get`: Screen options of the signed-in person for one screen.
- `screen_options_save`: Save screen options; only the keys given are written.
- `settings_discussion_save`: Save Discussion Settings.
- `settings_general_save`: Save General Settings; every field checked first, nothing written
  on a refusal.
- `settings_media_save`: Save Media Settings; `image_default_*` left alone.
- `settings_permalink_save`: Save Permalink Settings; structure normalised, needs a `%tag%`,
  clears rewrite rules on change.
- `settings_privacy_create_page`: Create Privacy Policy page; a draft page with our starter
  text.
- `settings_privacy_set_page`: Use This Page; 0 removes the page.
- `settings_reading_save`: Save Reading Settings; static front page with no page stored as
  latest posts.
- `settings_site_icon_save`: Save Site Icon; option `site_icon`, no crop.
- `settings_writing_save`: Save Writing Settings; Default Post Category only.
- `sign_in`: web admin sign-in; password `demo` for every user with `read`, by login or email.
- `sign_out`: web admin sign-out.
- `site_comment_submit`: Post Comment; the public form with WordPress's 13 submission rules in
  order.
- `site_identity_save`: Save Changes (Site identity); title, tagline, logo, square Site Icon.
- `site_post_unlock`: Enter; the right password returns content, excerpt and approved
  comments.
- `styles_apply`: Apply; a variation's stored form written verbatim into the user styles post,
  a revision.
- `term_add`: Add term; `wp_insert_term` rules (`if_exists: use` for the editor).
- `term_add_form`: desktop form for `term_add`.
- `term_delete`: Delete; children move up, posts get the default category, default protected.
- `term_update`: Update term; `wp_update_term` rules.
- `term_update_form`: desktop form for `term_update`.
- `user_create`: Add User; the user row, 15 meta rows, role and level, empty-password hash.
- `user_delete`: Delete user; reassign or delete content, meta, sessions, row.
- `user_delete_form`: desktop form for `user_delete`.
- `user_sessions_end`: Log out everywhere; deletes `session_tokens` and ends our sessions.
- `user_set_role`: Change role; own role guarded, changed people signed out.
- `user_update`: Update User; names, email, website, bio, toolbar flag, role.
- `user_update_form`: desktop form for `user_update`.
- `welcome_panel_set`: Welcome; `show_welcome_panel "0"` / `"1"`.

### Workflows (`workflow/*.yaml`: 3)

- `publish_scheduled`: source `admin_post_due`, action `post_publish_due`, poll 60 s.
- `cleanup_auto_drafts`: source `cleanup_auto_draft`, action `cleanup_auto_draft_delete`, poll
  1 h.
- `cleanup_trash`: source `cleanup_trash`, action `cleanup_trash_delete`, poll 1 h.

### Rhai libraries (`lib/*.rhai`: 8 files, 272 functions, 3,545 lines)

| file | functions | lines | purpose |
|---|---:|---:|---|
| `wp.rhai` | 119 | 1,539 | shared WordPress rules: `write_post`, slugs, dates and zones, terms, sticky, trash/untrash/delete, page parents and templates, capabilities, revisions, autosave, locks, options |
| `media.rhai` | 35 | 481 | file names, mime types, image size plans, attachment metadata |
| `comments.rhai` | 27 | 476 | moderation, trash meta, recount, reply and submission checks, `is_email`, link counting, key matching, `rel_ugc` |
| `navigation.rhai` | 25 | 298 | block markup of `wp_navigation` posts, JSON escaping, label escaping, URLs |
| `wp_user.rhai` | 25 | 311 | login, email, URL and name sanitising, nicename, display name, empty-password hash |
| `php_serialize.rhai` | 17 | 219 | PHP `serialize` / `unserialize` with UTF-8 byte lengths, objects refused |
| `dashboard.rhai` | 12 | 112 | Dashboard preferences in usermeta (hidden, closed, order, welcome) |
| `wp_options.rhai` | 12 | 109 | `update_option` + `sanitize_option` helpers, checkbox, absint, lines, rewrite rules |

---

## Vantage gaps worked around (FEEDBACK.md, Vantage 1.19.0)

1. `password_schemes` can't verify or write WordPress password hashes
2. `delete_all()` refused on MySQL tables
3. `type: mysql` can't set the session `sql_mode`
4. A workflow's `where:` can't read the clock
5. `html::sanitize` drops HTML comments
6. MySQL `DATETIME` can't be read as WordPress's wall-time text
7. An action body can't read the caller's IP address or User-Agent
8. No "end my other sessions" step
9. `session.end_all` can't run inside `atomic`, nor in scenario tests
10. No time zones in Rhai
11. Files can't be stored in a folder, and images can't be resized
12. A media route can't serve a row id that contains `/`
13. File actions can't run inside `atomic`
14. A client's `where` has no "not like"
15. An API's frontend can't answer 404
16. A script action's param can't be a multi-line text box
17. A query table isn't re-read for API clients after an action writes its source rows
18. An API `refresh:` re-reads every open query table of the client, and each one twice
19. A client can't count rows per value in one query
