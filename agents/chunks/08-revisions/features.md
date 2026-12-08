# 08 Revisions, autosave, post locks and cleanup: features

Studied 2026-12-08 against WordPress 7.1.5 (`refs/wordpress`) and the shared database. WordPress
7.1 uses the block editor for posts; our editor has the classic shape (README decision), so the
classic screens (`edit-form-advanced.php`, `revision.php`) are the model.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| A revision row on every content change (title, content, excerpt), skipped when unchanged, on auto-drafts and on new rows | editor Save Draft / Publish / Update, Quick Edit | revision.php:wp_save_post_revision, _wp_put_post_revision, _wp_post_revision_data | wp_posts `revision` rows `<id>-revision-v1`, postmeta `footnotes` copy | built | 08-revisions.yaml#saving | revision-on-save.md |
| Revisions limit (WP_POST_REVISIONS, default unlimited), oldest deleted first, autosaves never deleted | none | revision.php:wp_save_post_revision, wp_revisions_to_keep | wp_posts | built | 08-revisions.yaml#limit | revision-on-save.md |
| Revisions on pages, navigation menus (09) and global styles (11) too | other chunks' saves | post types' `revisions` support | wp_posts | partly: pages built; `navigation_save` (09) and `styles_apply` (11) must call `wp::save_revision` when those chunks are built | 08-revisions.yaml#saving | revision-on-save.md |
| Publish box "Revisions: N Browse" | editor, Publish box | meta-boxes.php:post_submit_meta_box | read only | built | (display) | revisions-box.md |
| Revisions box listing every revision (author, time ago, date, [Autosave]) | editor, Revisions box (hidden by default in Screen Options) | post-template.php:wp_list_post_revisions, wp_post_revision_title_expanded | read only | built | (display) | revisions-box.md |
| Compare Revisions screen: slider, Previous/Next, From/To cards, split diff of Title/Content/Excerpt | /revisions/:id | wp-admin/revision.php, includes/revision.php:wp_prepare_revisions_for_js, wp_get_revision_ui_diff | read only | built | (display) | compare-screen.md |
| Compare any two revisions | /revisions/:id?from=&to= | revision.php (`from`, compareTwoMode) | read only | built | (display) | compare-screen.md |
| Restore This Revision / Restore This Autosave | /revisions/:id | revision.php `restore`, wp_restore_post_revision | wp_posts parent updated, new revision, `_edit_last` | built | 08-revisions.yaml#restore | compare-screen.md |
| Autosave every 60 s: own draft overwritten in place; otherwise one autosave per user per post `<id>-autosave-v1` | editor | post.php:wp_autosave, wp_create_post_autosave | wp_posts | built | 08-revisions.yaml#autosave | autosave.md |
| Autosave equal to the post is deleted | editor | wp_create_post_autosave | wp_posts | built | 08-revisions.yaml#autosave | autosave.md |
| "There is an autosave of this post that is more recent than the version below. View the autosave" | editor notice | edit-form-advanced.php | read only | built | (display) | autosave.md |
| "Draft saved at 3:04:12 pm." status line and "Last edited by X on <date> at <time>" | editor footer | misc.php:heartbeat_autosave, edit-form-advanced.php | `_edit_last` | built | (display) | autosave.md |
| Browser backup: "The backup of this post in your browser is different from the version below. Restore the backup" | editor notice | js/autosave.js (sessionStorage) | none | built | (display) | autosave.md |
| Edit lock `_edit_lock` "time:user" set on opening the editor and refreshed while open; released on leaving | editor | post.php:wp_set_post_lock, misc.php:wp_refresh_post_lock, ajax wp_remove_post_lock | postmeta `_edit_lock` | built | 08-revisions.yaml#lock | post-lock.md |
| "X is currently editing this post. Do you want to take over?" dialog: Go back, Preview, Take over | editor | post.php:_admin_notice_post_locked, `get-post-lock` | `_edit_lock` | built | 08-revisions.yaml#lock | post-lock.md |
| "X has taken over and is currently editing." for the one who lost the lock; their unsaved text kept as an autosave | editor | misc.php:wp_refresh_post_lock | autosave row | built | 08-revisions.yaml#lock | post-lock.md |
| Lock shown in the Posts and Pages lists ("X is currently editing", lock icon, no checkbox) | /posts, /pages | class-wp-posts-list-table.php | read only | built | (display) | post-lock.md |
| A locked post can't be trashed by someone else; bulk Trash and Bulk Edit skip locked posts ("1 post not updated, somebody is editing it.") | /posts, /pages | post.php `trash`, edit.php bulk | none | built | 08-revisions.yaml#lock | post-lock.md |
| Delete a post for good also deletes its revisions and their meta (01's `wp::delete_post`; the cleanup's `post_purge` for any post type) | /posts Trash, cleanup | post.php:wp_delete_post | wp_posts, wp_postmeta | built | 08-cleanup.yaml#purge | cleanup-workflow.md |
| Cleanup: auto-drafts older than 7 days deleted | none (workflow) | post.php:wp_delete_auto_drafts | wp_posts | built | 08-cleanup.yaml#auto-drafts | cleanup-workflow.md |
| Cleanup: posts and comments in the Trash for 30 days (EMPTY_TRASH_DAYS) deleted | none (workflow) | functions.php:wp_scheduled_delete | wp_posts, wp_postmeta, wp_comments, wp_commentmeta | built | 08-cleanup.yaml#trash | cleanup-workflow.md |
| Desktop: revisions, autosaves and `_edit_lock` rows visible on the existing `post` and `postmeta` pages | desktop | n/a | n/a | built | (none) | revision-on-save.md |
