# 04 Comments: features

Sources: `refs/wordpress` (7.1.5), `http://localhost:8080/wp-admin/edit-comments.php`,
`comment.php?action=editcomment`, the `wordpress` database. Notes in `notes/`, scenarios in
`tests/scenarios/comments.yaml`. Shared with chunk 01: the list-table component, `post_trash`,
`post_restore`, `lib/wp.rhai`, `lib/php_serialize.rhai`.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Comments list: Author (avatar, name, URL, email, IP), Comment ("In reply to X."), In response to (title, View Post, bubble), Submitted on | edit-comments.php | class-wp-comments-list-table.php:column_* | wp_comments, wp_posts | built | | comments-list.md |
| Views with counts: All, Mine, Pending, Approved, Spam, Trash (notes and post-trashed left out) | same | get_views; comment.php:get_comment_count | wp_comments | built | | comments-list.md |
| Filter by comment type (Comments, Pings; shown only when present) | same | comment_type_dropdown | wp_comments.comment_type | built | | comments-list.md |
| Search (author, email, URL, IP, content); IP link searches that IP | same | class-wp-comment-query.php:get_search_sql | wp_comments | built | | comments-list.md |
| Sort by Author, In response to, Submitted on; newest first by default; paging 20 | same | get_sortable_columns | | built | | comments-list.md |
| Comments of one post ("Comments on “X”", from the bubbles) | edit-comments.php?p=N | edit-comments.php | | built | | comments-list.md |
| Pending rows highlighted; row actions by status | same | handle_row_actions | | built | | comment-moderation.md |
| Approve / Unapprove | same | comment.php:wp_set_comment_status | wp_comments, wp_posts.comment_count | built | comments.yaml#moderate | comment-moderation.md |
| Spam / Not Spam with _wp_trash_meta_status and _wp_trash_meta_time | same | wp_spam_comment, wp_unspam_comment | wp_commentmeta | built | comments.yaml#moderate, #spam-from-trash | comment-moderation.md |
| Trash / Restore with the same meta | same | wp_trash_comment, wp_untrash_comment | wp_commentmeta | built | comments.yaml#moderate | comment-moderation.md |
| Delete Permanently (replies move up a level, meta deleted; outside Spam/Trash it trashes) | same | wp_delete_comment | wp_comments, wp_commentmeta | built | comments.yaml#moderate, #delete-not-in-trash | comment-moderation.md |
| Bulk actions per view with notices and Undo | same | edit-comments.php; get_bulk_actions | | built | comments.yaml#moderate | comment-moderation.md |
| Empty Spam / Empty Trash (only comments older than the page load) | same | edit-comments.php delete_all | wp_comments | built | comments.yaml#empty-spam | comment-moderation.md |
| comment_count on posts kept right (approved, not notes, pings included; recounted once per post) | everywhere | comment.php:wp_update_comment_count_now | wp_posts.comment_count | built | comments.yaml (every step) | comment-moderation.md |
| Reply and "Approve and Reply" from the list | same | ajax-actions.php:wp_ajax_replyto_comment; comment.php:wp_new_comment | wp_comments | built | comments.yaml#reply | comment-reply.md |
| Reply rules: not on drafts, not empty, no duplicates, parent only if approved/pending | same | wp_allow_comment, wp_new_comment | | built | comments.yaml#reply-* | comment-reply.md |
| Comments box with Add Comment in the post and page editor | post.php?post=N&action=edit | meta-boxes.php:post_comment_meta_box | wp_comments | built | | comment-reply.md |
| Quick Edit (text, name, email, URL) | edit-comments.php | ajax-actions.php:wp_ajax_edit_comment | wp_comments | built | comments.yaml#edit | comment-edit.md |
| Edit Comment screen (author, content, status, date, parent with its rules, Move to Trash) | comment.php?action=editcomment&c=N | edit-form-comment.php; comment.php:edit_comment, wp_update_comment | wp_comments | built | comments.yaml#edit, parent-* | comment-edit.md |
| Comments of a trashed post become post-trashed and come back on restore | posts list, comments list | post.php:wp_trash_post_comments, wp_untrash_post_comments | wp_comments, wp_postmeta _wp_trash_meta_comments_status | built | comments.yaml#post-trashed | post-trashed-comments.md |
| No action on a comment of a trashed post | comment.php | wp-admin/comment.php | | built | comments.yaml#guard-trashed-post | comment-moderation.md |
| Pending count bubble in the admin menu and admin bar | every admin screen | menu.php; admin-bar.php:wp_admin_bar_comments_menu | wp_comments | built | | comments-list.md |
| Comments column bubble on the Posts and Pages lists (approved + pending) | edit.php | class-wp-list-table.php:comments_bubble | wp_posts.comment_count, wp_comments | built | | comments-list.md |
| Keyboard shortcuts for moderation (j/k/a/s/d/r/q…, off by default, a profile option) | edit-comments.php | edit-comments.js, comment hotkeys | wp_usermeta comment_shortcuts | postponed | | questions.md Q4 |
| Desktop: comment binder page with the moderation actions as row entries, Recount comments | desktop | (Vantage) | | built | | comment-moderation.md |
