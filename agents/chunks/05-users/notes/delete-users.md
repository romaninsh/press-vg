# Delete users (row action and bulk Delete, with "Attribute all content to")

## What the user sees
Row action Delete or bulk Delete -> `users.php?action=delete&users[]=…` "Delete Users":
"You have specified this user for deletion:" / "these users". Per user:
- your own: "ID #1: demo **The current user will not be deleted.**";
- a user without content: "<login> (ID #n): This user does not have any content." (no choice);
- a user with content: fieldset "<login> (ID #n): What should be done with the content owned by
  this user?" with radios "Delete all content." and "Attribute all content to another user." +
  a select "Select a user" listing every other user as "Display Name (login)", the users being
  deleted left out.
Button "Confirm Deletion" (or "There are no valid users selected for deletion."). Without a
choice: "Error: Please select an option.". Result notices: "User deleted." / "%s users
deleted.", "You cannot delete the current user." (+ "Other users have been deleted."),
"Users could not be deleted because no user was selected for content reassignment." (+ "Other
users have been deleted.").

## What the original's code does
- `wp-admin/users.php` cases `delete` (the screen) and `dodelete`: `delete_users` and per id
  `delete_user`; own id skipped (`err_admin_del`); `reassign` without a user skipped
  (`err_missing_reassign`); then `wp-admin/includes/user.php:wp_delete_user($id, $reassign)`.
- "Has content": any `wp_posts` row with `post_author = id` (any type and status) or a
  `wp_links` row with `link_owner = id`.
- `wp_delete_user` with a reassign target: `UPDATE wp_posts SET post_author = <to> WHERE
  post_author = <id>` (every type and status, revisions and attachments included) and the same
  for `wp_links.link_owner`.
- Without one: every post of the types deleted with their user (`delete_with_user`, or author
  support when unset: on this install `post, page, attachment, revision, wp_template,
  wp_template_part`) goes through `wp_delete_post($id)` without force: posts and pages not yet in
  the Trash are **moved to the Trash** (`wp_trash_post`: `_wp_trash_meta_status`,
  `_wp_trash_meta_time`, `_wp_desired_post_slug`, slug `__trashed`, and a revision of the post by
  the current user); posts and pages already in the Trash, revisions and templates are deleted
  for good; attachments go through `wp_delete_attachment` (files removed). Links are deleted.
- Then every usermeta row of the user (`delete_metadata_by_mid`) and the `wp_users` row.
- Comments are not touched: `wp_comments.user_id` keeps the deleted id.
- WordPress's own login sessions (`session_tokens` meta) go with the meta.

## What the database shows
Before: test05_del (8, author) with published post 71 (category 1) and a comment on it by
himself; test05_wipe (9, contributor) with draft post 72 and published page 73. Deleted 8 with
"Attribute all content to" test05_ann (7), 9 with "Delete all content.":
- post 71 `post_author` 8 -> 7, still published, category count unchanged (6);
- post 72 and page 73 `post_status` -> `trash` with `_wp_trash_meta_status`,
  `_wp_trash_meta_time`, `_wp_desired_post_slug`; `post_author` still 9 (no such user any
  more); revisions 74, 75 created (author 1, the person deleting);
- comment 46 keeps `user_id` 8;
- `wp_usermeta` of 8 and 9: 0 rows (28 before); `wp_users` 8, 9 gone.
(Test records removed afterwards; questions.md.)

## Anti-patterns
- "Delete all content" that moves posts and pages to the Trash and leaves them owned by a user
  who no longer exists: kept, because WordPress-compatible rows matter more (the Trash can be
  emptied or restored as usual; WordPress shows them with no author). Ours says it on the
  screen: "Posts and pages go to the Trash; other content is deleted."
- One page per user choice built from radio arrays keyed by id: ours is the same screen, but
  each user's choice is sent as its own call, so one user's refusal doesn't hide the others'.

## What Vantage already does
- Atomic multi-table writes and rollback on refusal: `atomic: true`.
- A deleted person's sessions end: their identity row is gone, so the next load signs them out
  (`valid:` / identity lookup); `session.end_all(id)` makes it immediate.

## Our design
- **Action `user_delete`** (`action/user_delete.yaml`, `kind: script`, `atomic: true`), params
  `id` (int), `content` (`"delete"` | `"reassign"`, required only when the user has content),
  `reassign_to` (int). Body:
  1. `wp::can(caps, "delete_users")` else "Sorry, you are not allowed to delete users.";
  2. `id == session.user_id` -> "You cannot delete the current user.";
  3. user missing -> "Invalid user ID.";
  4. has content and no `content` -> "Please select an option."; `reassign` without a valid
     other user (not `id`, existing) -> "Users could not be deleted because no user was selected
     for content reassignment.";
  5. reassign: patch `post_author` of every `post` row of the user (all types and statuses) and
     `link_owner` of every `link` row;
  6. delete: for each of the user's posts of type `post`/`page` not in the Trash: the shared
     trash step (chunk 01's `post_trash` logic moved into `lib/wp.rhai` as
     `wp::trash_post(...)`, so both actions use it; the revision on trash belongs to chunk 08 and
     is added there); for `post`/`page` already in the Trash, `revision`, `wp_template`,
     `wp_template_part`: the shared permanent delete (`wp::delete_post_rows(...)`, from chunk
     01's `post_delete`: meta, term relationships, comments and their meta, term recount);
     `attachment`: chunk 03's delete (`wp::delete_attachment`, files included; until chunk 03
     exists, the same permanent row delete and a note in the result); `link` rows deleted;
  7. `session.end_all(id)`; delete every `usermeta` row of the user (`wp::delete_rows`), then
     `table("user").delete(id)`.
  Returns `#{ reassigned, trashed, deleted }`.
- **Web screen `/users/delete?ids=…`** (`UserDelete.tsx`): heading "Delete Users", the list as
  WordPress shows it, reading `has_content` and names from `users`; the "Select a user" list
  from `users` minus the ids being deleted, labelled "Display Name (login)". Confirm Deletion
  calls `user_delete` once per user (not own), collects refusals, then goes to `/users` with
  "User deleted." / "%s users deleted." and any error notices above.
- `wp_links`: the `link` table exists (desktop); no screen (Links left out).

## How it is checked
Scenario `tests/scenarios/users.yaml`, scenarios `delete-reassign` (tom's posts to aisha:
every type moved, meta and user gone, his comment keeps `user_id`) and `delete-content`
(leo: published post and pending post trashed with trash meta, author kept; a revision of his
deleted) with what-ifs `delete-self`, `no-choice`, `reassign-to-self`, `editor-cannot-delete`.
After the first real run, check in WordPress that the reassigned posts show the new author and
the trashed ones open from its Trash.
