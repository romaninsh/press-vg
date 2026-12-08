# Quick Edit (Posts list)

## What the user sees
`edit.php`, row action "Quick Edit": the row turns into a form (heading "Quick Edit"):
- left: "Title", "Slug", "Date" (month select `01-Jan`…`12-Dec`, day, year, "at" hour : minute),
  "Author" (select, `Display Name (login)`), "Password" input "–OR–" checkbox "Private";
- middle: "Categories" checklist (tree), "Tags" textarea ("Separate tags with commas");
- right: "Allow Comments", "Allow Pings", "Status" select (Published, Scheduled, Pending
  Review, Draft; Published/Scheduled only offered when the post has that status or can be
  published), checkbox "Make this post sticky" (not for password-protected or private);
- buttons "Update" (primary) and "Cancel". Errors show in red under the buttons. The row comes
  back updated; there is no page notice.

## What the original's code does
- `wp-admin/includes/ajax-actions.php:wp_ajax_inline_save` (2099):
  - refuses when someone else holds the edit lock: "Saving is disabled: %s is currently editing
    this post." (locks are chunk 08; ignored in 01);
  - keeps the stored content and excerpt;
  - "Private" checked → `visibility private`, status `private`; else status = the select;
  - unchecked comments/pings → `closed`;
  - a slug given for a **draft or pending** post is made unique as if published (the "hack"
    at 2185), so Quick Edit can't give a draft a taken slug;
  - then `edit_post()`: `_edit_last`, date only when changed (gmt from it), categories
    (`post_category[]`, none ticked → default category), tags replace the post's tags,
    sticky set or cleared (`edit_post` 483: the checkbox unticked unsticks).
- The form is filled from hidden data in each row (`get_inline_data`): title, slug, date parts,
  author, password, status, comment/ping status, sticky, category ids, tag names.

## What the database shows
Same writes as an editor save (notes/save-rules.md): `wp_posts` columns, relationships and
counts, `_edit_last`, `sticky_posts`. `post_modified` moves.

## Anti-patterns
- None worth changing. The row's hidden copy of every field is a WordPress rendering detail; we
  read the same values from the list's API entity.

## What Vantage already does
- The list's rows come from the `posts` entity (`admin_post`); nothing to build for reading.
- The save is one `atomic: true` script action; refusals arrive as the action's error text.

## Our design
- `admin_post` (extend): add to the query table and the `posts` entity `columns`: `post_name`,
  `post_password`, `comment_status`, `ping_status`, `post_excerpt`, `summary` (see
  notes/posts-list.md). `post_date` is already there as text.
- Action `post_quick_edit` (`action/post_quick_edit.yaml`), `kind: script`, `atomic: true`,
  `label: Quick Edit`. params: `id` (int), `post_title`, `post_name`, `date` (local
  `YYYY-MM-DD HH:MM:SS`; the client sends the row's date when the fields weren't touched),
  `post_author` (int), `post_password`, `private` (bool), `category_ids` (comma tt ids),
  `tags` (comma names), `allow_comments`, `allow_pings` (bool), `post_status`, `sticky` (bool).
  Only `id` is required; a param left out keeps the stored value (chunk 02 calls it with
  `{ id, post_parent, menu_order, page_template, comment_status }` and adds those params).
  Returns `#{ id, post_status, post_name }`.
  Body: `can_edit_posts`; post of type `post`, not in the Trash (else
  `fail("Sorry, you are not allowed to edit this item.")`); status = `private` when `private`,
  else `post_status`; `sticky` forced false for private or a non-empty password; for a stored
  draft/pending post with a non-empty `post_name`, the slug is made unique as if published
  (`unique_post_slug(..., "publish", ...)`); invalid date → `fail("Invalid date.")`; then
  `wp::write_post` with `date_set` when `date` differs from the stored `post_date`,
  `ctx.user_id = session.user_id`. Content and excerpt untouched.
- `api/admin.yaml`: `post_quick_edit` in `actions:`.
- Desktop: row action "Quick Edit" on `page/posts.yaml` opening the action's form.
- Web: the inline form in `PostList.tsx`, replacing the disabled "Quick Edit" button.

## Scenario
tests/scenarios/posts.yaml, scenario `quick-edit` (rename, change slug of a draft to a taken
one gets `-2`, private clears password and sticky, untick all categories → default, tags
replaced, `_edit_last`).
