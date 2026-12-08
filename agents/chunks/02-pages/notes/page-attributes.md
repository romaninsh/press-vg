# Add/Edit Page and the Page Attributes box (parent, template, order; save rules)

## What the user sees
Add Page / Edit Page is the editor of chunk 01 (title, permalink, content with Visual/Text,
Publish box, Discussion, Slug, Author, Featured image) with these differences:

- No Categories, Tags, Excerpt or Format boxes; no Sticky in the Publish box.
- Discussion box: "Allow comments" only (pages don't support pings, so no "Allow trackbacks
  and pingbacks").
- A **Page Attributes** box (side column):
  - **Parent**: a dropdown "(no parent)" plus every **published** page, as a tree (children
    indented by three non-breaking spaces per level), ordered by menu order then title. The page
    itself and its descendants are not offered.
  - **Template**: "Default template" (value `default`) and the theme's templates. With Twenty
    Twenty-Five the only one is "Page No Title" (`page-no-title`).
  - **Order**: a number field (`menu_order`), default 0.
  - "Need help? Use the Help tab above the screen title." (left out: no help tabs, chunks.md).
- Headings and labels: "Add Page", "Edit Page", "Page published.", "Page updated.",
  "Page draft updated.", "Page scheduled for: …", "Page submitted.", button "Publish"/"Update".
- The permalink for a child page includes the parent's path (`/about/history/`) once pretty
  permalinks are on (chunk 07/06); with plain links it is `?page_id=N`.

## What the original's code does
- `wp-admin/includes/meta-boxes.php:page_attributes_meta_box`: `wp_dropdown_pages` with
  `exclude_tree = post ID`, `sort_column = 'menu_order, post_title'`, `show_option_none =
  '(no parent)'`; `get_pages` lists only `post_status = 'publish'`
  (`wp-includes/post.php:get_pages`).
- `wp-includes/post.php:wp_insert_post`:
  - `menu_order` cast to int, default 0; `post_parent` cast to int, then filter
    `wp_insert_post_parent` → `wp_check_post_hierarchy_for_loops`.
  - `wp_check_post_hierarchy_for_loops`: parent = self → 0; if the new parent chain loops back
    to the page → parent 0 (silently); a loop not containing the page is broken by setting
    each loop member's parent to 0.
  - `page_template` given: when not `default` and not one of the theme's page templates, the
    save fails with "Invalid page template."; otherwise `update_post_meta(_wp_page_template)`.
    Pages saved without a template get no `_wp_page_template` row (the two install pages have
    `default`).
  - `guid` of a new page: `http://localhost:8080/?page_id=N`.
- `wp_unique_post_slug` for a hierarchical type: the slug must be unique among pages **and
  attachments with the same `post_parent`**; also refused: `feed`, `rdf`, `rss`, `rss2`,
  `atom`, `embed`, and slugs matching `^(page)?\d+$`; on a clash `-2`, `-3`… is appended.
  Drafts keep an empty `post_name` until published (chunk 01's rule, unchanged).
- `wp-admin/includes/theme.php:get_page_templates` → for TT5: `['Page No Title' =>
  'page-no-title']`; posts get none.

## What the database shows
Creating "Test 02: Child" with parent 57 and template `page-no-title`:
`wp_posts` row `post_type page`, `post_parent 57`, `menu_order 0`, `guid
http://localhost:8080/?page_id=58`; `wp_postmeta` `_wp_page_template = page-no-title`.
A later update also wrote a `revision` row (chunk 08).
Setting page 57's parent to its own grandchild: saved with `post_parent = 0`, no error.
`page_template = 'nope'`: refused, "Invalid page template.", nothing written.

## Anti-patterns
- A loop in the parent silently becomes "no parent" (a save that quietly does something else):
  ours refuses with "A page can't be a sub-page of itself or of one of its sub-pages." The
  dropdown never offers those pages, so only an API client meets the message.
- Repairing a loop elsewhere by rewriting other pages' parents: we refuse the save instead;
  our actions never create a loop, so there is nothing to repair.

## What Vantage already does
- The editor, its Publish box, slug and dates: chunk 01's `post_save` action and editor
  screen; pages reuse them.
- A refusal message reaches the web client whole from `fail("…")`.
- Desktop: `post` table form edits `post_parent` and `menu_order` (raw; the rules below are in
  the actions, so the desktop form is for data review).

## Our design
- **`lib/wp.rhai`**:
  - `page_templates()` → `#{ "default": "Default template", "page-no-title": "Page No Title" }`
    (the copy's own theme list; one place).
  - `check_page_parent(posts, id, parent)` → `()` or fails: parent 0 is fine; parent = id or a
    descendant of id (walk `post_parent` up from `parent`, at most 100 steps) →
    `fail("A page can't be a sub-page of itself or of one of its sub-pages.")`; parent not a
    page → `fail("Choose a page as the parent.")`.
  - `unique_page_slug(posts, slug, id, parent)`: the hierarchical rule above (pages and
    attachments with the same parent; reserved words and `^(page)?\d+$` get `-2`…). Chunk 01's
    slug helper calls it when `post_type = page`.
- **Action `post_save`** (chunk 01's editor save) accepts, for `post_type = page`:
  `post_parent` (int), `menu_order` (int, blank → 0), `page_template` (string). Rules:
  `check_page_parent`; `page_template` not in `page_templates()` →
  `fail("Invalid page template.")`; when given, upsert `_wp_page_template` in `postmeta`
  (one row per post); when not given, leave meta alone. Categories, tags and sticky are ignored
  for pages; `ping_status` is left as stored.
- **Action `page_templates`** (`kind: script`, no params, listed in the API's `actions:`)
  returns `#{ templates: [#{ slug, label }…] }` from `wp::page_templates()` for the Template
  dropdowns (editor, quick edit, bulk edit).
- **Web**: `/pages/new` and `/pages/:id/edit` reuse the post editor component with a
  `postType="page"` prop: hides Categories, Tags, Excerpt, Sticky, pings; shows the
  `PageAttributesBox` (Parent from `pages` where `post_status = publish` ordered by `tree_key`,
  indented by `depth`, leaving out rows whose `tree_key` starts with the edited page's
  `tree_key`; Template from `page_templates`; Order). "Add Page" makes the auto-draft as
  chunk 01 does, with `post_type = page` and `guid` `?page_id=N`.

## Scenario
`tests/scenarios/pages.yaml`: `attributes` (parent, order and template saved; loop refused;
invalid template refused).
