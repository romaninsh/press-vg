# Quick Edit and Bulk Edit for pages

## What the user sees
`/wp-admin/edit.php?post_type=page`, row action "Quick Edit" opens the inline form
"Quick Edit":

- Title, Slug; Date (Month select "01-Jan"…, Day, Year, Hour, Minute); Author (select of
  users); Password, "–OR–", [ ] Private;
- **Parent** select: "Main Page (no parent)" (value 0) plus published pages as a tree (the
  page itself and its sub-pages are hidden by the script);
- **Order** text field (`menu_order`);
- **Template** select: "Default template" (`default`), "Page No Title";
- [ ] Allow Comments (no Allow Pings for pages);
- Status select: Published, Scheduled, Pending Review, Draft (Private only through the
  checkbox);
- buttons Update, Cancel.

No Categories, Tags or Sticky (pages have no taxonomies).

Bulk actions "Bulk edit" opens "Bulk Edit" with the selected titles and:
Author ("— No Change —", users), Parent ("— No Change —" -1, "Main Page (no parent)" 0, pages),
Template ("— No Change —" -1, "Default template", "Page No Title"), Comments ("— No Change —",
Allow, Do not allow), Status ("— No Change —", Published, Scheduled, Private, Pending Review,
Draft); Update, Cancel.

## What the original's code does
- `class-wp-posts-list-table.php:inline_edit`: the fields above; Parent dropdown
  `wp_dropdown_pages` with `show_option_none = 'Main Page (no parent)'`, `option_none_value = 0`,
  `sort_column = 'menu_order, post_title'`; Order shown only in Quick Edit; Template shown when
  the theme has page templates.
- `wp-admin/includes/ajax-actions.php:wp_ajax_inline_save`: `post_parent` → `parent_id`;
  `keep_private` → status `private`, else `_status`; **an unchecked box writes `closed`**:
  `comment_status` empty → `closed`, `ping_status` empty → `closed` (so a page's pings become
  closed on every quick edit, since the form has no pings box). Then `edit_post` →
  `wp_update_post` with the same rules as the editor (loop check, template check, slug).
- `wp-admin/includes/post.php:bulk_edit_posts`: when a new parent is chosen, the chosen parent
  and all its ancestors are **skipped** (they can't go under themselves); "-1" means no change
  for parent and template; locked posts are skipped too. Result message (chunk 01's):
  "N pages updated." / "N pages not updated, somebody is editing them." /
  "N pages not updated" for skipped.

## What the database shows
Quick edit writes the same columns as an editor save (`post_title`, `post_name`, `post_date`,
`post_date_gmt`, `post_author`, `post_password`, `post_status`, `comment_status`,
`ping_status = closed`, `post_parent`, `menu_order`, `post_modified(_gmt)`) and
`_wp_page_template`; WordPress also writes a revision when title or content changed
(chunk 08).

## Anti-patterns
- Pings forced to `closed` by a box that isn't on the form: kept as WordPress does, because a
  page's `ping_status` has no visible effect and rows must match what WordPress writes.
  Recorded, not "fixed".
- Bulk edit that silently skips pages: ours returns the skipped titles in the result and the
  notice names them ("Not updated: About (it can't be its own parent)").

## What Vantage already does
- Inline form state, select widgets and the refresh of the row after an action: the web list
  component of chunk 01.
- Refusals as messages from `fail()`.

## Our design
- **Action `post_quick_edit`** (chunk 01's quick edit) takes, for pages, `post_parent`,
  `menu_order`, `page_template` too, and applies the same rules as `post_save`
  (`wp::check_page_parent`, `wp::page_templates()`, `_wp_page_template` upsert). For
  `post_type = page`: `ping_status = 'closed'` always; `comment_status` = `open` when the box is
  ticked, else `closed`; categories, tags and sticky args are ignored.
- **Action `post_bulk_edit`** (chunk 01's bulk edit) takes `post_parent` (-1 = no change),
  `page_template` ("-1" = no change) for pages. With a new parent, the parent itself and its
  ancestors are skipped and listed in the result `#{ updated, skipped: [titles] }`.
- **Web**: the quick-edit and bulk-edit rows of the list-table component render the page
  fields when `postType="page"`, with the Template list from the `page_templates` action and
  Parent from the `pages` entity (`post_status = publish`, `tree_key` order, indented by
  `depth`, without the edited page's subtree).

## Scenario
`tests/scenarios/pages.yaml`: `quick-edit` (parent, order, template, pings closed) and its
what-ifs; `bulk-edit-parent` (the new parent skipped).
