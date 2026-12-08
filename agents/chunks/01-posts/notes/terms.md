# Categories and Tags screens (list, add, Quick Edit, edit screen, delete)

## What the user sees
`edit-tags.php?taxonomy=category` ("Categories"), two columns:
- Left, "Add Category": "Name" ("The name is how it appears on your site."), "Slug" ("The
  “slug” is the URL-friendly version of the name. It is usually all lowercase and contains only
  letters, numbers, and hyphens."), "Parent Category" (None + the tree, children indented with
  `—`; help "Categories, unlike tags, can have a hierarchy. You might have a Jazz category, and
  under that have children categories for Bebop and Big Band. Totally optional."),
  "Description" ("The description is not prominent by default; however, some themes may show
  it."), button "Add Category". The new row appears at the top of the list; errors show above
  the form.
- Right: "Search Categories" box; Bulk actions (Delete) + Apply; "N items" and paging; table
  "Name | Description | Slug | Count" in tree order (children under their parent with `— `),
  checkboxes (none for the default category); row actions "Edit | Quick Edit | Delete | View"
  (no Delete on the default category); Count links to the Posts list filtered by the category;
  sortable Name, Description, Slug, Count. Under the table: "Deleting a category does not delete
  the posts in that category. Instead, posts that were only assigned to the deleted category are
  set to the default category Uncategorized. The default category cannot be deleted."
- Quick Edit: "Name", "Slug", "Update Category", "Cancel".
- Delete asks (browser confirm) "You are about to permanently delete these items from your
  site. This action cannot be undone. 'Cancel' to stop, 'OK' to delete."
- Notices: "Category added.", "Category updated.", "Category deleted.", "Categories deleted.",
  "Category not added.", "Category not updated." (`edit-tag-messages.php`).

`term.php?taxonomy=category&tag_ID=N` ("Edit Category"): Name, Slug, Parent Category (the term
and its descendants not offered), Description, "Update" and "Delete" (not for the default),
"← Go to Categories" after a save.

Tags (`taxonomy=post_tag`): the same without Parent, headings "Add Tag", "Tags", "Edit Tag",
"Update Tag" in Quick Edit, list sorted by name, notices "Tag added." etc.

## What the original's code does
- `wp-includes/taxonomy.php:wp_insert_term` (2458): name trimmed and stripped of tags; empty →
  "A name is required for this term."; parent must exist → "Parent term does not exist.";
  slug = `sanitize_title(slug or name)`; a term with the same name (case-insensitive) at the
  same level (same parent; for tags anywhere in the taxonomy) → "A term with the name provided
  already exists with this parent." (categories) / "A term with the name provided already
  exists in this taxonomy." (tags), unless a different, free slug was given;
  `wp_unique_term_slug` (3136): a slug taken in the same taxonomy gets, for a child category,
  `-<parent slug>` (then the grandparent's…), then `-2`, `-3`; the same slug in another
  taxonomy is allowed. Inserts `wp_terms` (name, slug, `term_group` 0) and `wp_term_taxonomy`
  (term_id, taxonomy, description, parent = parent's **term_id**, count 0).
- `wp_update_term` (3262): name required; slug empty → from the name, made unique; a given slug
  used by another term of the taxonomy → "The slug “%s” is already in use by another term.";
  parent: itself → none; a loop is broken (`wp_check_term_hierarchy_for_loops`).
- Quick Edit (`wp_ajax_inline_save_tax`): name and slug only; description kept.
- `wp_delete_term` (2057): the default category (option `default_category`, a term_id) is never
  deleted (returns 0); children move to the deleted term's parent; every post in the term loses
  it, and a post left with no category gets the default one; termmeta deleted; the
  `wp_term_taxonomy` row deleted, then the `wp_terms` row when no other taxonomy uses it;
  counts recounted. Tags: posts just lose the tag. Bulk delete silently skips the default.
- Counts are `_update_post_term_count` (published posts only).

## What the database shows
Terms 28–32 (questions.md "Test records"): parent "Test 01: Parent Cat" (slug
`test-01-parent-cat`, description `d`); child "Test 01: Child Ünïcode" → `test-01-child-unicode`,
parent 28; same name as the parent at the same level refused; the same name under the child →
slug `test-01-parent-cat-test-01-child-unicode`; the same name as a **tag** → slug
`test-01-parent-cat` (allowed across taxonomies); tag "test 01: parent cat" refused (case);
renaming the child's slug to `test-01-parent-cat` refused with the slug message. Deleting the
child (count 2): its children moved to parent 28; post 68 (only that category) → Uncategorized;
post 69 (also News) → News only. Deleting category 1 (default) → nothing.

## Anti-patterns
- A loop in the category tree is silently "fixed" by WordPress moving another term. Ours
  refuses: "A category can't be moved under one of its own sub-categories." (better; the screen
  doesn't offer it anyway).
- None else: the counts are kept as WordPress keeps them (save-rules.md).

## What Vantage already does
- The list, search, sorting and paging: API entities `categories` / `tags` with `filter`,
  `sortable` and windows; nothing to build server-side.
- Writes: `atomic: true` script actions; the desktop's binder pages over `term`,
  `term_taxonomy` stay as they are (raw admin).

## Our design
- Tables: `admin_category` (extended: `term_id`, `description`, `parent_id` = parent's tt id,
  plus `depth` and `path` (names from the root joined with ` › `) for tree order) and
  `admin_tag` (notes/editor.md). Entities `categories`, `tags` with `filter: [name, slug,
  parent_id]` (search by `name` like) and `sortable: [name, description, slug, posts]`.
- Action `term_add` (`kind: script`, `atomic: true`, `label: Add term`), params `taxonomy`
  (`category` | `post_tag`), `name`, `slug` (optional), `parent_id` (tt id, optional, 0/absent
  = none; tags ignore it), `description` (optional), `if_exists` (optional, `use` = return the
  existing term instead of failing: the editor's Add New Category). Returns
  `#{ id: int (tt id), term_id: int, existed: bool }`. Errors as WordPress's texts above.
- Action `term_update` (`kind: script`, `atomic: true`, `label: Update term`), params `id`
  (tt id), `name`, `slug`, `parent_id`, `description` (each optional: absent keeps the stored
  value; Quick Edit sends name and slug). Returns `#{ id }`.
- Action `term_delete` (`kind: script`, `atomic: true`, `label: Delete`), params `ids` (comma
  tt ids). Skips the default category (`default_category` option compares with the row's
  **term_id**); when every id was the default: `fail("The default category cannot be deleted.")`.
  Returns `#{ deleted }`.
- Lib: `wp::term_insert(db, taxonomy, name, slug, parent_term_id, description)`,
  `wp::unique_term_slug(db, slug, taxonomy, parent_term_id, term_id)`,
  `wp::term_delete(db, tt_id)` (the steps above, then `recount_terms` on the default category).
  `tag_ids` (save-rules.md) uses `term_insert`.
- `term_add`, `term_update`, `term_delete` in `api/admin.yaml` `actions:`; on the desktop as
  toolbar / row actions on `page/term_taxonomies.yaml`.
- Web: routes `/categories`, `/categories/:id/edit`, `/tags`, `/tags/:id/edit`. "View" goes to
  the public archive (chunk 07; plain permalinks `/?cat=<term_id>`, `/?tag=<slug>`). Count
  links to `/posts?category=<id>` (categories) or `/posts?tag=<id>` (tags; the list filters by
  `tag_ids`).

## Scenario
tests/scenarios/posts-terms.yaml: `terms` (add with parent, refused duplicate, slug with parent
suffix, same name allowed as tag, update with taken slug refused, quick edit), `delete-category`
(posts moved to default, children reparented, counts, default refused), `tags` (add, case
duplicate refused, delete removes from posts).
