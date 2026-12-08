# 02 Pages: features

Sources: `refs/wordpress` (7.1.5), `http://localhost:8080/wp-admin/edit.php?post_type=page`,
the `wordpress` database. Notes in `notes/`, scenarios in `tests/scenarios/pages.yaml`.
Shared with chunk 01: the list-table component, the editor, `post_save`, `post_quick_edit`,
`post_bulk_edit`, `post_trash`, `post_restore`, `post_delete` (generalised, not copied).

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Pages list in tree order (menu order, then title; children under parents, "— " per level) | edit.php?post_type=page | class-wp-posts-list-table.php:_display_rows_hierarchical, _page_rows; post.php:wp_edit_posts_query | wp_posts post_parent, menu_order | built | | pages-list.md |
| Orphan and search rows show " \| Parent Page: X" | same, parent trashed or search | class-wp-posts-list-table.php:column_title | wp_posts | built | | pages-list.md |
| Page labels Front Page, Posts Page, Privacy Policy Page (plus Draft, Pending, Private, Password protected, Scheduled) | same | template.php:get_post_states | wp_options show_on_front, page_on_front, page_for_posts, wp_page_for_privacy_policy | built | | pages-list.md |
| Status views with counts (All, Mine, Published, Drafts, Pending, Scheduled, Private, Trash) | same | class-wp-posts-list-table.php:get_views | wp_posts | built | | pages-list.md (chunk 01's views, post_type page) |
| Date filter, search, sort by Title / Comments / Date (flat when sorted), paging 20 | same | wp_edit_posts_query, get_sortable_columns | wp_posts | built | | pages-list.md |
| Columns Title, Author ("—" for none), Comments bubble, Date | same | get_columns, column_author, comments_bubble | wp_posts, wp_comments | built | | pages-list.md; bubble in chunk 04 |
| Row actions Edit, Quick Edit, Trash, Restore, Delete Permanently, View / Preview | same | handle_row_actions | | built | | pages-list.md |
| Bulk actions Bulk edit, Move to Trash; Restore, Delete permanently; Empty Trash | same | edit.php bulk handling | | built | pages.yaml#trash-front-page | pages-list.md, page-trash-delete.md |
| Add Page / Edit Page in the shared editor (no taxonomies, sticky, excerpt, pings) | post-new.php?post_type=page | edit-form (chunk 01) | wp_posts | built | | page-attributes.md |
| Page Attributes box: Parent (published pages, tree, not self or sub-pages), Template, Order | post.php?post=N&action=edit | meta-boxes.php:page_attributes_meta_box | wp_posts post_parent, menu_order; wp_postmeta _wp_page_template | built | pages.yaml#attributes | page-attributes.md |
| Parent loop refused (ours: a message instead of a silent reset) | editor, quick edit | post.php:wp_check_post_hierarchy_for_loops | wp_posts | built | pages.yaml#attributes | page-attributes.md |
| Template validated ("Invalid page template.") and kept in _wp_page_template | editor, quick edit, bulk edit | post.php:wp_insert_post, theme.php:get_page_templates | wp_postmeta | built | pages.yaml#attributes | page-attributes.md |
| Page slug unique among siblings (pages and attachments with the same parent), reserved slugs | editor | post.php:wp_unique_post_slug | wp_posts post_name | built | pages.yaml#attributes | page-attributes.md |
| Quick Edit for pages (Parent, Order, Template, Allow Comments; pings written closed) | edit.php?post_type=page | class-wp-posts-list-table.php:inline_edit; ajax-actions.php:wp_ajax_inline_save | wp_posts, wp_postmeta | built | pages.yaml#quick-edit | page-quick-edit.md |
| Bulk Edit for pages (Author, Parent, Template, Comments, Status; parent and its ancestors skipped) | same | post.php:bulk_edit_posts | wp_posts, wp_postmeta | built | pages.yaml#bulk-edit-parent | page-quick-edit.md |
| Trash a page: trash meta, comments post-trashed, front page / posts page settings reset | same | post.php:wp_trash_post, _reset_front_page_settings_for_post | wp_posts, wp_postmeta, wp_options, wp_comments | built | pages.yaml#trash-front-page | page-trash-delete.md |
| Restore a page (as draft), its comments back; settings not restored | same | post.php:wp_untrash_post | same | built | pages.yaml#trash-front-page | page-trash-delete.md |
| Delete a page permanently: children and attachments moved up to its parent, revisions deleted, privacy policy setting reset | same | post.php:wp_delete_post, _reset_privacy_policy_page_for_post | wp_posts, wp_postmeta, wp_options, wp_comments | built | pages.yaml#trash-front-page | page-trash-delete.md |
| Desktop: pages in the `post` binder page (parent, children) | desktop | (Vantage) | wp_posts | built | | page-attributes.md, "What Vantage already does" |
