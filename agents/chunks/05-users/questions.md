# 05 Users: questions

## Open
(none: the user asked to proceed without stopping; defaults below)

## Answered (default taken)
- Q-A1 (New users' password, add-user.md): new users get `user_pass` =
  `$wp$2y$10$eQmci9OquS02CJRmJiXKnecxqeP4KjU81ZOawQmvvv7zhcWgA/sWC`, WordPress's own hash of the
  empty password, i.e. exactly what `wp_insert_user` stores when no password is given: WordPress
  treats it as "must reset", nobody signs in to WordPress with it. Alternatives were `''`
  (also unusable, but not a WordPress-written value) or a hash of a random discarded password.
  Our sign-in accepts `demo` for them as for everyone (FEEDBACK.md). -> specced
- Q-A2 (Who may sign in, roles-and-capabilities.md): every user whose capabilities include
  `read` (all five roles); people with no role are refused with "Sorry, you are not allowed to
  access this page." -> specced
- Q-A3 (Own email change, edit-user-and-profile.md): written at once on the Profile, no
  confirmation e-mail (no e-mails exist; Around the request). WordPress keeps it pending in
  `_new_email` until the link is clicked. -> specced
- Q-A4 (Delete all content, delete-users.md): as WordPress: posts and pages go to the Trash
  still owned by the deleted id; revisions, templates and attachments are deleted; comments keep
  their `user_id`. The screen adds "Posts and pages go to the Trash; other content is
  deleted." -> specced
- Q-A5 (Keyboard Shortcuts, Infinite Scrolling, Language, colour schemes): not on our screens,
  stored values kept; new users get WordPress's defaults. -> postponed
- Q-A6 (Log Out Everywhere Else, sessions.md): also deletes the person's WordPress
  `session_tokens`, so the reference WordPress signs them out too (WordPress's own "everywhere"
  does that). -> specced
- Q-A7 (Role change, change-role.md): ends that person's sessions at once so the new
  capabilities apply (WordPress applies them on the next request; ours copies them at sign-in).
  -> specced

## Postponed
- Passwords (set, generate, reset by e-mail, new-user notification): waiting for a WordPress
  password scheme in Vantage (FEEDBACK.md) and e-mails (Around the request).

## For the coordinator (not for the user)
- FEEDBACK candidate: `session.end_others()` (end the caller's other sessions, keep this one).
  sessions.md uses `end_all` + `create` + token swap meanwhile.
- Cross-chunk: chunk 01's `post_trash` / `post_restore` / `post_delete` and `sign_in` change to
  `session.caps` checks (roles-and-capabilities.md); chunks 02, 03, 04 apply the same read rule
  and `wp::can_edit_post`. Chunk 01's trash and permanent-delete bodies move into `lib/wp.rhai`
  (`wp::trash_post`, `wp::delete_post_rows`) so `user_delete` reuses them.
- Fixture `tests/fixtures/users.json` was written by hand from the database (2026-12-08); if the
  loader wants other key names, re-freeze it with `test_freeze` (users 1-6 with meta, posts 10,
  14, 18, 19, 21, 29, 30 and their term rows, the `wp_user_roles` and `default_role` options).

## Implementer decisions
- I1 Capabilities: `lib/wp.rhai` `who`, `can`, `type_cap`, `post_meta_cap` (`can_edit_post`,
  `can_delete_post`), `can_read_post`, `save_status`, `check_posts`, `role_defs`, `person_caps`,
  `set_role`; `php::unserialize_pairs` keeps serialized key order (Rhai maps sort keys). Every
  01/02/04 action now asks these (`can_edit_posts` / `can_moderate_comments` /
  `can_manage_terms` / role names are gone); `filter_content` takes caps (`unfiltered_html`).
  The session carries `caps` (`application.yaml` field, `session.caps` column in our SQLite,
  added with ALTER TABLE and in `tests/schema.sql`); the desktop and the scheduler workflow carry
  `",*,"`. Old web sign-ins without caps are sent back to the sign-in screen.
- I2 Trash / Restore / Delete Permanently check every id first (`wp::check_posts`) and refuse
  the whole call, no longer gated on `edit_posts` (a subscriber gets WordPress's per-item text).
  Empty Trash needs `edit_others_*` and skips posts the caller may not delete. Bulk Edit skips
  posts the caller may not edit and refuses an author change without `edit_others_posts`.
  Sticky only with `edit_others_posts` + `publish_posts`. Comment actions check `edit_post` of
  the comment's post inside `cm::guard`; Empty Spam/Trash needs `moderate_comments`.
- I3 Read rules on the list tables (never on the `wp` datasource, so 07's `auth: none` site
  API is unaffected): `admin_post`, `admin_page` (no edit_* → none; others' private hidden),
  `admin_post_edit` (own, or others' with edit_others_*), `admin_comment` (without
  edit_others_*: own posts' comments and public non-protected posts' comments; columns
  `post_author`, `post_has_password` added), `admin_user` (own row without list_users),
  `admin_user_role_count` and `admin_settings` (none without list_users / manage_options).
- I4 `session.end_all` can't run inside `atomic` and is refused in scenario tests:
  `user_update`, `user_set_role`, `user_delete` write in an `atomic { }` block and end sessions
  after it (FEEDBACK.md). The sign-out after a role change is therefore not covered by a test.
- I5 Search: `@` → email, `http(s)://` → URL, anything else (digits included) → the
  login/url/email/nicename/display-name haystack; the "ID equals" branch for digits is left out.
- I6 Role views list roles in `wp_user_roles` order; "No role" also counts people whose first
  role key isn't a known role (WordPress counts only `a:0:{}`).
- I7 `user_update` leaves a field the call doesn't send unchanged (first/last name, URL,
  display name, description, toolbar), so API callers and the desktop form can patch a part.
- I8 `user_create` refuses a role from a caller without `promote_users`; `user_set_role`'s
  "none" is accepted as no role.
- I9 Fixture `users.json`: `admin_identity` rows 1-6 added, `user_pass` removed.
  `users-roles.yaml`: `contributor-publish-becomes-pending` and `author-cannot-change-author`
  written (post_save exists).
- I10 Desktop: `page/users.yaml` toolbar Add User / Change role (the actions' own forms), rows
  Edit… (`user_update_form`), Delete… (`user_delete_form`), Log Out Everywhere.
- I11 Access tests written (`tests/access/*.yaml`, identities through `sign_in`) but not run:
  `access_test_run` needs MCP writes, which are off. Counts were checked with
  `run_data_script` as each role instead: tom/leo see 39 of 40 posts (one private), sam none;
  tom lists 1 user; maria reads 0 settings rows. Expectations other than counts stated in the
  files must be captured (`capture: true`) and confirmed.
- I12 Not verified live: no user was created, edited or deleted from the web screens (MCP
  writes off; I didn't press destructive buttons). Sign-in per role and the per-role menus
  were checked in the gallery (`/gallery#menus-per-role`), not by signing in as each.
- I13 Keyboard shortcuts for comments (04's Q4) stay postponed with Q-A5.

## Test records (in the original)
All created 2026-12-08 and removed the same day (WordPress functions, `wp_delete_*`):
- [x] user 7 `test05_ann` (added through Add User, edited through Edit User, role author ->
  editor); deleted, content to demo.
- [x] users 8 `test05_del`, 9 `test05_wipe`, posts 71, 72, page 73, comment 46 (made with
  `wp_insert_user` / `wp_insert_post` / `wp_insert_comment`, then deleted through the Delete
  Users screen); revisions 74, 75 created by that delete; all deleted.
- `wp_users` AUTO_INCREMENT is now 10 (ids 7-9 used and gone).
