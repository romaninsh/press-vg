# 01 Posts: features

Frontend = where it is in WordPress (`wp-admin/...`); backend = the WordPress code that does it;
database = what it writes. Scenario files are under `tests/scenarios/` (posts*.yaml: 61/61
steps green). Code: api/admin.yaml, action/*.yaml, lib/wp.rhai, lib/php_serialize.rhai,
table/admin_*.yaml, table/site_clock.yaml, table/post.yaml hooks, workflow/publish_scheduled.yaml,
web/admin/src (gallery at /gallery). Implementer decisions: questions.md.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Sign in (username or email, password `demo`, admins and editors only) | wp-login.php | wp-login.php, wp_signon | session (own SQLite) | built | | FEEDBACK.md (hashes) |
| Sign out | admin bar, howdy menu | wp_logout | session | built | | |
| Admin shell: sidebar menu, admin bar (site name, + New, howdy) | every wp-admin screen | menu.php, admin-bar.php | wp_options blogname | built | | |
| Posts list: Title, Author, Categories, Tags, Comments, Date columns | edit.php | class-wp-posts-list-table.php | reads | built | | |
| Status views with counts (All, Mine, Published, Drafts, Pending, Private, Scheduled, Trash) | edit.php subsubsub | WP_Posts_List_Table::get_views | reads | built | | |
| Filter by month and category, search, sort by title/date | edit.php tablenav | wp_edit_posts_query | reads | built | | |
| Paging (fixed 20 per page) | edit.php tablenav-pages | | reads | built | | per page from Screen Options |
| Row action Trash (with Undo notice) and bulk Move to Trash | edit.php row actions | wp_trash_post | wp_posts, wp_postmeta, wp_term_taxonomy | built | posts-trash.yaml#trash | notes/trash.md |
| Row action Restore and bulk Restore | edit.php?post_status=trash | wp_untrash_post | wp_posts, wp_postmeta | built | posts-trash.yaml#trash | Restore gives a draft, Undo the old status (D5) |
| Row action Delete Permanently and bulk Delete | edit.php?post_status=trash | wp_delete_post | wp_posts, wp_postmeta, wp_comments, wp_commentmeta, wp_term_relationships | built | posts-trash.yaml#delete | notes/trash.md |
| Desktop: a binder page over each WordPress table | desktop app | | all | built | | |
| Sticky view in the list, "— Sticky" state | edit.php?show_sticky=1 | WP_Posts_List_Table::get_views | reads sticky_posts | built | | notes/posts-list.md |
| View / Preview row actions | edit.php row actions | WP_Posts_List_Table::handle_row_actions | reads | partly | | Preview works; View is greyed out until the public site (chunk 07) sets `siteUrl` in web/admin/public/config/settings.json |
| Extended view (excerpt under the title) | Screen Options, View mode | WP_Posts_List_Table::column_title | wp_usermeta wp_user-settings | built | posts.yaml#screen-options | notes/posts-list.md, notes/screen-options.md |
| Add New: an auto-draft row is created when the editor opens | post-new.php | get_default_post_to_edit | wp_posts | built | posts.yaml#editor | notes/editor.md |
| Title and permalink (slug editable with pretty permalinks) | post.php #titlediv | get_sample_permalink_html | wp_posts.post_name | built | posts.yaml#editor | notes/editor.md |
| Content with Visual and Text tabs | post.php #postdivrich | wp_editor | wp_posts.post_content | built | | notes/editor.md (Q4: TipTap) |
| Publish box: Save Draft, Save as Pending, Publish, Update, Status | post.php #submitdiv | edit_post, _wp_translate_postdata, redirect_post | wp_posts | built | posts.yaml#editor | notes/editor.md |
| Visibility: Public (+ sticky), Password protected, Private | post.php #submitdiv | edit_post | wp_posts.post_password, post_status, sticky_posts | built | posts.yaml#editor | notes/editor.md |
| Publish date and scheduling (Publish immediately, Schedule for, Published on) | post.php #timestampdiv | _wp_translate_postdata, wp_insert_post | wp_posts dates, post_status future | built | posts.yaml#editor | notes/editor.md |
| Move to Trash from the editor | post.php #delete-action | wp_trash_post | as Trash | built | posts-trash.yaml#trash | notes/editor.md |
| Categories box (All / Most Used, + Add New Category with parent) | post.php #categorydiv | post_categories_meta_box, _wp_ajax_add_hierarchical_term | wp_terms, wp_term_taxonomy, wp_term_relationships | built | posts-terms.yaml#terms, posts.yaml#editor | notes/editor.md |
| Tags box (add, remove, choose from the most used) | post.php #tagsdiv-post_tag | post_tags_meta_box, wp_ajax_get_tagcloud | wp_terms, wp_term_taxonomy, wp_term_relationships | built | posts.yaml#editor | notes/editor.md |
| Excerpt box | post.php #postexcerpt | post_excerpt_meta_box | wp_posts.post_excerpt | built | posts.yaml#editor | notes/editor.md |
| Discussion box (allow comments, allow pings) | post.php #commentstatusdiv | post_comment_status_meta_box | comment_status, ping_status | built | posts.yaml#editor | notes/editor.md |
| Slug box and Author box | post.php #slugdiv, #authordiv | post_slug_meta_box, post_author_meta_box | post_name, post_author | built | posts.yaml#editor | notes/editor.md |
| Featured image box (placeholder until 03) | post.php #postimagediv | post_thumbnail_meta_box | _thumbnail_id (03) | built | | notes/editor.md |
| Save notices and "Last edited by" line | post.php ?message= | edit-form-advanced.php $messages | reads _edit_last | built | | notes/editor.md |
| Preview (unsaved changes) and View post | post.php #preview-action | post_preview | none in 01 (autosave is 08) | partly | | Preview built (sandboxed); "View post" links wait for the public site's `siteUrl` (chunk 07) |
| Quick Edit | edit.php inline-edit | wp_ajax_inline_save | wp_posts, terms, sticky_posts, _edit_last | built | posts.yaml#quick-edit | notes/quick-edit.md |
| Bulk Edit | edit.php bulk-edit | bulk_edit_posts | wp_posts, terms, sticky_posts, _edit_last | built | posts.yaml#bulk-edit | notes/bulk-edit.md |
| Screen Options on the Posts list (columns, per page, view mode) | edit.php #screen-options-wrap | set_screen_options, wp_ajax_hidden_columns | wp_usermeta | built | posts.yaml#screen-options | notes/screen-options.md |
| Screen Options in the editor (boxes shown, layout) | post.php #screen-options-wrap | wp_ajax_hidden_columns, closed-postboxes | wp_usermeta metaboxhidden_post | built | posts.yaml#screen-options | notes/screen-options.md |
| Screen Options on Categories and Tags | edit-tags.php | set_screen_options | wp_usermeta | built | posts.yaml#screen-options | notes/screen-options.md |
| Trashing a post also trashes its comments (post-trashed) | edit.php Trash | wp_trash_post_comments | wp_comments.comment_approved, _wp_trash_meta_comments_status | built | posts-trash.yaml#trash | notes/trash.md |
| Restore to draft (WordPress 5.6+), comments restored | edit.php Restore | wp_untrash_post, wp_untrash_post_comments | wp_posts, wp_comments, wp_postmeta | built | posts-trash.yaml#trash | notes/trash.md |
| Delete Permanently, complete clean-up | edit.php Delete Permanently | wp_delete_post | + revisions, sticky_posts, children | built | posts-trash.yaml#delete | notes/trash.md |
| Empty Trash | edit.php?post_status=trash "Empty Trash" | edit.php delete_all | as Delete Permanently | built | posts-trash.yaml#delete | notes/trash.md |
| Scheduled posts published when due | (cron) | _future_post_hook, check_and_publish_future_post, wp_publish_post | wp_posts.post_status | built | posts-schedule.yaml#publish-due | notes/scheduled-publish.md |
| Categories screen: tree list, search, add form, Quick Edit, Delete, bulk Delete | edit-tags.php?taxonomy=category | wp_insert_term, wp_ajax_inline_save_tax, wp_delete_term | wp_terms, wp_term_taxonomy | built | posts-terms.yaml#terms | notes/terms.md |
| Edit Category screen | term.php?taxonomy=category | wp_update_term | wp_terms, wp_term_taxonomy | built | posts-terms.yaml#terms | notes/terms.md |
| Deleting a category: its posts move to the default, children move up, default protected | edit-tags.php Delete | wp_delete_term | wp_term_relationships, wp_term_taxonomy, wp_terms, wp_termmeta | built | posts-terms.yaml#delete-category | notes/terms.md |
| Tags screen: list, search, add form, Quick Edit, Delete, bulk Delete | edit-tags.php?taxonomy=post_tag | as categories | wp_terms, wp_term_taxonomy | built | posts-terms.yaml#tags | notes/terms.md |
| Edit Tag screen | term.php?taxonomy=post_tag | wp_update_term | wp_terms, wp_term_taxonomy | built | posts-terms.yaml#tags | notes/terms.md |
| Dashboard: At a Glance | index.php #dashboard_right_now | wp_dashboard_right_now | reads | built | | notes/dashboard.md |
| Dashboard: Quick Draft | index.php #dashboard_quick_press | post.php post-quickdraft-save | wp_posts, terms | built | posts.yaml#quick-draft | notes/dashboard.md |
| Save rule: unique slug per type (and parent), trashed posts give up their slug | every save | wp_unique_post_slug, wp_add_trashed_suffix_to_post_name_for_trashed_posts | wp_posts.post_name, _wp_desired_post_slug | built | posts.yaml#editor | notes/save-rules.md |
| Save rule: local and GMT dates from timezone_string / gmt_offset, floating draft dates | every save | wp_resolve_post_date, get_gmt_from_date, wp_update_post | wp_posts dates | built | posts.yaml#time-zone | notes/save-rules.md |
| Save rule: guid, default category, term counts, _edit_last, _wp_old_slug, _wp_old_date | every save | wp_insert_post, _update_post_term_count, edit_post, wp_check_for_changed_slugs/dates | wp_posts, wp_postmeta, wp_term_taxonomy | built | posts.yaml#editor | notes/save-rules.md |
| Save rule: sticky_posts option kept PHP-serialized | every save that sticks | stick_post, unstick_post | wp_options.sticky_posts | built | posts.yaml#editor | notes/save-rules.md |
| PHP serialization helper (lib/php_serialize.rhai) | | serialize / maybe_unserialize | every serialized value | built | posts-serialize.yaml#round-trips | notes/php-serialize.md |
