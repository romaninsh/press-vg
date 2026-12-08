# The post editor (Add New / Edit Post)

Covers: Add New (auto-draft), title and permalink, content (Visual/Text), the Publish box
(status, visibility with password and sticky, date and scheduling, Move to Trash), Categories box
(with Add New Category and Most Used), Tags box (with the most used tags), Excerpt, Discussion,
Slug, Author, Featured image (placeholder), save notices, "Last edited by", Preview and View.
The save rules themselves are in notes/save-rules.md.

## What the user sees
WordPress shows the block editor here; the user decided (agents/README.md) on the classic
editor's shape, so the classic screen is the model (`wp-admin/edit-form-advanced.php` and
`wp-admin/includes/meta-boxes.php`). Two columns:

Header: "Add New Post" (an auto-draft) or "Edit Post" with an "Add New Post" button. Notices
under it.

Main column:
- Title input, placeholder "Add title".
- Permalink line (hidden on an auto-draft until a title exists):
  - plain structure (`permalink_structure` empty, as now): `Permalink: <site>/?p=<id>` and a
    button "Change Permalink Structure" (goes to Settings > Permalinks, chunk 06);
  - a pretty structure: `Permalink: <site>/<path with the slug>/` with the slug in bold and an
    "Edit" button that turns it into an input with "OK" and "Cancel". A draft without a slug
    shows the slug the title would give (preview only).
- Toolbar row: "Add Media" button (disabled until chunk 03), tabs "Visual" and "Text".
- The editor; below it "Word count: N" and, for a saved post,
  "Last edited by <name> on <date> at <time>" (`_edit_last` user, `post_modified`, the site's
  `date_format` / `time_format`).
- Boxes below the editor, in this order: Excerpt, Discussion, Slug, Author (hidden by default:
  Screen Options, notes/screen-options.md).

Side column, in order:
- **Publish**: "Save Draft" (draft, auto-draft) or "Save as Pending" (pending), and
  "Preview" / "Preview Changes" (published); then
  - `Status: Draft | Pending Review | Published | Scheduled | Privately Published` with "Edit":
    a select (Published only for a published post, Scheduled for a scheduled one,
    always Pending Review and Draft) with "OK" and "Cancel";
  - `Visibility: Public | Public, Sticky | Password protected | Private` with "Edit": radios
    Public (with the checkbox "Stick this post to the front page"), Password protected (with
    "Password:" input), Private; "OK", "Cancel";
  - date line: "Publish **immediately**" (no date yet), "Schedule for: Mar 5, 2027 at 09:30",
    "Publish on: <past date>", "Published on: …", "Scheduled for: …", with "Edit": month select
    (`01-Jan` … `12-Dec`), day, year, hour, minute, "OK", "Cancel";
  - "Move to Trash" link (red) and the main button: "Publish", "Schedule" (date in the future),
    "Update" (published, scheduled, private), "Submit for Review" (not offered to admins and
    editors, so not shown in 01).
- **Categories**: tabs "All Categories" (the tree as checkboxes) and "Most Used" (the 10
  categories with the highest count); "+ Add New Category" opens "New Category Name" input,
  a "— Parent Category —" select and "Add New Category" button; the new category appears
  checked.
- **Tags**: input and "Add" button, help "Separate tags with commas", the chosen tags each with
  a remove (×) button, and the link "Choose from the most used tags" showing up to 45 tags (most
  used first, shown sorted by name, larger the more posts) that add on click.
- **Featured image**: "Set featured image" (disabled in 01; chunk 03 builds the picker). When
  `_thumbnail_id` is set, show "Featured image: #<id>".

Excerpt box: a textarea and "Excerpts are optional hand-crafted summaries of your content that
can be used in your theme." Discussion box: "Allow comments", "Allow trackbacks and pingbacks".
Slug box: "Slug" input. Author box: a select of people who can write posts, shown as
"Display Name (login)".

Notices after a save (edit-form-advanced.php `$messages`): "Post published. View post",
"Post updated. View post", "Post scheduled for: <date>. Preview post", "Post draft updated.
Preview post", "Post submitted. Preview post". Leaving with unsaved changes asks the browser's
"Leave site?" confirmation.

## What the original's code does
- `wp-admin/post-new.php` → `get_default_post_to_edit('post', true)`
  (wp-admin/includes/post.php 758): inserts an auto-draft (title "Auto Draft", status
  `auto-draft`) before the screen shows, so media and autosaves have an id. It schedules the
  daily auto-draft clean-up (chunk 08 rebuilds the clean-up).
- `wp-admin/post.php` action `editpost` → `edit_post()` (269) → `_wp_translate_postdata` (21)
  → `wp_update_post` → `wp_insert_post`, then `redirect_post` (2202) picks the message:
  pending 8, future 9, draft 10, else 6 (Publish button) or 1 (Update).
- Button → status (`_wp_translate_postdata` 120–163): `saveasdraft` → draft, `publish` →
  publish (unless visibility made it private), `pending` → pending, otherwise the Status
  select's value; `auto-draft` never survives a save.
- Visibility (`edit_post` 318): public clears the password; password unsets sticky; private
  sets status private, clears the password and unsets sticky.
- Date (`_wp_translate_postdata` 177–219): only applied when the fields differ from the hidden
  originals; month/day/year/hour/minute clamped as WordPress does; `wp_checkdate` refuses
  "Invalid date."
- `comment_status` / `ping_status` absent (unchecked) → `closed`.
- Categories (`post_category[]`, term ids; `0` is a placeholder) and tags
  (`tax_input[post_tag]`, comma-separated names) go to `wp_insert_post`.
- Sticky (`edit_post` 483): checked → `stick_post`, unchecked → `unstick_post` (for users
  who can edit others' posts and publish: admins and editors).
- `_edit_last` written on every save (`edit_post` 461).
- An empty title, content and excerpt is refused by `wp_insert_post`
  ("Content, title, and excerpt are empty.").
- Add New Category (`_wp_ajax_add_hierarchical_term`, ajax-actions.php 608): comma-separated
  names, each `wp_insert_term` with the chosen parent; a name that already exists at that level
  is silently skipped.
- Most used tags (`wp_ajax_get_tagcloud`, 1202): `get_terms(number 45, orderby count DESC)`,
  shown by `wp_generate_tag_cloud` (sorted by name, font 8–22 pt by count).
- Most Used categories: `wp_popular_terms_checklist` (top 10 by count).
- Author dropdown: users who can edit posts (`wp_dropdown_users` with capability
  `edit_posts`, `show: display_name_with_login`).
- Preview (`post_preview`, 2088): writes an autosave revision first, then opens the site with
  `preview=true`. Autosave is chunk 08.

## What the database shows
See notes/save-rules.md "What the database shows" (posts 47–53 in questions.md "Test records").

## Anti-patterns
- WordPress creates a database row every time the Add New screen opens, and needs a cron job
  to delete the unused ones. Kept on purpose: the decided scope says "Add New = auto-draft",
  media (03) and autosave (08) need the id, and rows we leave must look like WordPress's.
  The clean-up workflow is chunk 08.
- Adding a category whose name exists does nothing in WordPress, silently. Ours ticks the
  existing category instead (better; no new row either way).
- Preview writes an autosave revision in WordPress. In 01 ours writes nothing (below); chunk 08
  may add the autosave.
- WordPress lets administrators and editors save any HTML, scripts included
  (`unfiltered_html`). Ours sanitizes content with `html::sanitize` (questions.md D3).

## What Vantage already does
- Sign-in, who is signed in, `session.user_id` / `session.role`: `session:` in
  application.yaml (prototype); nothing to build.
- Reading one post for the form: an API entity over a query table; the client loads it by id.
- Writing: one `kind: script` action with `atomic: true` (all rows land together or none),
  called by the web client and reachable from the desktop.
- HTML cleaning: `html::sanitize` in the action.
- The rich-text editor is web code (TipTap, decided in Q4); Vantage has no part in it.

## Our design

### Tables (query tables, read-only, new or extended)
- `admin_post_edit` (new): one row per `wp_posts` row of type `post`, trashed ones included
  (opening a trashed post shows only WordPress's message "You cannot edit this item because
  it is in the Trash. Please restore it and try again.", `post.php` 155). Columns: `ID`
  (id), `post_title`, `post_content`, `post_excerpt`, `post_status`, `post_name`,
  `post_author`, `post_date`, `post_date_gmt`, `post_modified` (all dates as text
  `YYYY-MM-DD HH:MM:SS`), `post_password`, `comment_status`, `ping_status`, `guid`,
  `category_ids` (`,1,3,` as in `admin_post`), `tags` (JSON list `[{id, name}]` as in
  `admin_post`), `sticky` (0/1, same expression as `admin_post`), `last_editor` (display name
  of the `_edit_last` user, `''` when none), `thumbnail_id` (int or null).
- `admin_category` (extend the prototype's): add `term_id`, `description`, `parent_id` (the
  parent's term_taxonomy_id, 0 at the top; the prototype's `parent` is a **term_id**, and the
  web tree walks it as if it were the row id: they only match while term ids equal tt ids).
- `admin_tag` (new): as `admin_category` for `taxonomy = 'post_tag'`, without parent columns;
  default sort by name. The most used tags are `admin_tag` sorted by `-posts`, limit 45.
- `admin_author` (new): `wp_users` whose `wp_capabilities` usermeta names administrator,
  editor, author or contributor: `ID` (id), `display_name`, `user_login`, `label`
  (`display_name (user_login)`); sorted by `display_name`.
- `admin_site` (extend): add `home`, `permalink_structure`, `date_format`, `time_format`,
  `default_category` (a term_taxonomy_id), `start_of_week`.
- `site_clock`: notes/save-rules.md.

### API (`api/admin.yaml`)
Entities `post_edit` (observe `admin_post_edit`), `tags` (`admin_tag`), `authors`
(`admin_author`); `categories` and `site` get the new columns. All `deny: insert, update,
delete`. Actions added to `actions:`: `post_new`, `post_save`, `term_add` (plus those in the
other notes).

### Action `post_new` (`action/post_new.yaml`)
`kind: script`, `atomic: true`, no params. Returns `#{ id }` (`returns: { id: { type: int } }`).
Body: `can_edit_posts` check; insert into `post`: `post_author` = `session.user_id` (desktop:
1), `post_title "Auto Draft"`, `post_status "auto-draft"`, `post_type "post"`, `post_date` =
`now_local`, `post_date_gmt` = zero, `post_modified` = `post_date`, `post_modified_gmt` = zero,
`comment_status` / `ping_status` from the options `default_comment_status` /
`default_ping_status`, every text column `''`; then patch `guid = <home>/?p=<id>`. No terms,
no meta (WordPress writes none for an auto-draft).

### Action `post_save` (`action/post_save.yaml`)
`kind: script`, `atomic: true`, `label: Save post`.

params: only `id` is required. **A param left out keeps the stored value** (chunk 02's
scenarios call `post_save { id, post_parent, menu_order, page_template, post_name }` and rely
on this; 02 adds those page params). The web editor always sends every field.

| param | type | meaning |
|---|---|---|
| `id` | int | the post (an auto-draft or a saved post) |
| `intent` | string, optional | `draft` (Save Draft), `pending` (Save as Pending), `publish` (Publish / Schedule), `update` (Update); absent = `update` |
| `post_status` | string, optional | the Status select (`publish`, `future`, `pending`, `draft`); used by `update` |
| `post_title`, `post_content`, `post_excerpt` | string | |
| `post_name` | string, optional | the slug from the permalink editor or Slug box; `""` = from the title |
| `visibility` | string | `public`, `password`, `private` |
| `post_password` | string, optional | |
| `sticky` | bool | |
| `date` | string | `""` = unchanged / immediately, else local `YYYY-MM-DD HH:MM:SS` |
| `category_ids` | string | comma-separated term_taxonomy ids of the ticked categories; `""` → the default category |
| `tags` | string | comma-separated tag names |
| `allow_comments`, `allow_pings` | bool | |
| `post_author` | int | |

returns `#{ id, post_status, post_name, post_date, message }`, `message` one of
`published`, `updated`, `scheduled`, `draft_updated`, `submitted` (the client shows the
matching text).

Body, in order:
1. `can_edit_posts`; the row must exist with `post_type "post"`, else
   `fail("Sorry, you are not allowed to edit this item.")`; a trashed post:
   `fail("You cannot edit this item because it is in the Trash. Please restore it and try again.")`.
2. Absent params take the stored values (`visibility` from the stored status/password,
   `sticky` from `sticky_posts`, `category_ids`/`tags` unchanged, `allow_*` from the stored
   statuses). Title, content and excerpt all empty after that →
   `fail("Content, title, and excerpt are empty.")`.
3. `post_content = html::sanitize(post_content)` (questions.md D3).
4. Status: visibility `private` → `private`; then intent `draft` → `draft`, `pending` →
   `pending`, `publish` → `publish` unless already `private`, `update` → `post_status` arg
   (or the stored status), `auto-draft` → `draft`. Visibility `password` keeps the password and
   forces `sticky = false`; `private` forces password `""` and `sticky = false`; `public` forces
   password `""`.
5. `date`: when not empty and different from the stored `post_date`: must parse as a real
   calendar date, else `fail("Invalid date.")`; passes `date_set: true`.
6. `wp::write_post(db, id, changes, ctx)` with `post_title`, `post_content`, `post_excerpt`,
   `post_status`, `post_name` (only when given), `post_password`, `post_author`,
   `comment_status = allow_comments ? "open" : "closed"`, `ping_status` likewise,
   `category_ids`, `tags`, `sticky`, `ctx.user_id = session.user_id`.
7. Message: status `pending` → `submitted`, `future` → `scheduled`, `draft` →
   `draft_updated`, else `published` when intent was `publish`, else `updated`.

### Action `term_add` (`action/term_add.yaml`)
Shared with the Categories and Tags screens: notes/terms.md. The editor's "Add New Category"
calls it once per comma-separated name with `taxonomy: category`, `parent_id`; an existing
name at that level returns the existing id with `existed: true` instead of failing (only when
called with `if_exists: "use"`; the Categories screen keeps WordPress's refusal).

### Desktop
`page/posts.yaml` (prototype binder over `post`) gets toolbar entries "Add New Post"
(`post_new`) and a row action "Save…" opening `post_save` as a form with the record's values,
so every action is reachable without the web app.

### Web (admin)
Routes `/posts/new` (runs `post_new`, then replaces the URL with `/posts/<id>/edit`) and
`/posts/:id/edit`. Visual tab: TipTap producing HTML with `<p>`; Text tab: a textarea with the
raw HTML and buttons b, i, link, b-quote, del, ins, ul, ol, li, code, more. Opening a post whose
content holds `<!-- wp:` block comments in the Visual tab shows the notice "This post was written
with the block editor. Saving from the Visual tab removes its block markup." (Q4). Preview: the
editor stores the unsaved title and content in `sessionStorage` (`press-preview-<id>`) and opens
`/posts/<id>/preview` in a new tab, which shows them as a readable article with a "Preview"
banner (saved values when nothing is stored). View: the public site's URL for the post
(`siteUrl` from the admin app's settings, path from `permalink_structure`; plain: `/?p=<id>`).

## Scenario
tests/scenarios/posts.yaml, scenario `editor` (Add New, publish with default category and tags,
duplicate slug, sticky, schedule, save draft keeps a floating date, update of a published slug
writes `_wp_old_slug`, refusals) and `time-zone`. Display, the boxes' layout and Preview are
checked on the screen, not in scenarios.
