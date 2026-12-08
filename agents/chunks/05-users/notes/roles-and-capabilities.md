# Roles and capabilities (who may sign in, and what each role may do across chunks 01-04)

## What the user sees
Five roles, the same menus WordPress shows each (seen signed in as each seed user, 2026-12-08):

| role (seed user) | admin menu |
|---|---|
| Administrator (demo) | Dashboard, Posts, Media, Pages, Comments, Appearance, Plugins, Users, Tools, Settings |
| Editor (maria) | Dashboard, Posts, Media, Pages, Comments, Profile, Tools |
| Author (tom, aisha) | Dashboard, Posts, Media, Comments, Profile, Tools |
| Contributor (leo) | Dashboard, Posts, Comments, Profile, Tools |
| Subscriber (sam) | Dashboard, Profile |

Users without `list_users` get "Profile" as a top-level menu instead of Users. A screen a role
can't use answers "Sorry, you are not allowed to access this page." (`sam` on `edit.php`).

Posts list per role (`edit.php`): authors and contributors see every post of every author in
All / Published / Drafts / Pending / Scheduled / Trash, but not other people's Private posts
(All 31 for tom and leo, 32 for demo and maria; Private view missing). Row actions Edit / Trash
appear only on posts they may edit.

Comments list (`edit-comments.php`): every role with `edit_posts` opens it. Rows of comments on
posts the person can neither edit nor read are hidden (tom and leo see 25 rows, demo 28);
Approve/Unapprove links only where `edit_comment` holds (8 for tom, 0 for leo).

## What the original's code does
- Roles live in the option `wp_user_roles` (PHP serialized): role key -> `name`, `capabilities`
  (cap -> true). Seed value, 3,133 bytes: administrator 61 caps, editor 34, author 10,
  contributor 5, subscriber 2, each including `level_0`..`level_N` legacy caps. Core never edits
  it from the admin (no roles screen); `wp-admin/includes/schema.php:populate_roles` wrote it.
- A person's roles: usermeta `wp_capabilities` (serialized map: role or cap -> bool; seed
  `a:1:{s:6:"author";b:1;}`), `wp-includes/class-wp-user.php:get_role_caps`: keys that are role
  names are the roles; allcaps = union of the roles' caps, then the person's own entries on top
  (a `false` entry removes a cap). `wp_user_level` = highest `level_N` cap
  (`update_user_level_from_caps`): administrator 10, editor 7, author 2, contributor 1,
  subscriber 0, no role 0.
- No role: `wp_capabilities` = `a:0:{}` (`WP_User::set_role('')`).
- Meta capabilities, `wp-includes/capabilities.php:map_meta_cap`:
  - `edit_post` / `delete_post` (same shape, `delete_*` caps for delete): own post -> `edit_posts`
    (draft, pending, auto-draft), `edit_published_posts` (publish, future), trash -> by
    `_wp_trash_meta_status`; someone else's -> `edit_others_posts` plus `edit_published_posts`
    (publish, future) or `edit_private_posts` (private). Pages use the `*_pages` caps. Deleting
    the front page or posts page needs `manage_options`; editing or deleting the privacy policy
    page also needs `manage_options` (`manage_privacy_options`).
  - `read_post`: public status -> `read`; own -> `read`; private -> `read_private_posts`; else
    as `edit_post`.
  - `publish_post` -> `publish_posts`.
  - `edit_comment` -> `edit_post` of the comment's post.
  - `edit_user`: yourself always; others -> `edit_users`. `delete_user` -> `delete_users`;
    `promote_user` -> `promote_users`; `create_users` as is.
  - `edit_term` / `delete_term` -> `manage_categories`; the default category can't be deleted;
    `assign_term` -> `edit_posts`.
- Admin lists: `wp-includes/class-wp-query.php` with `perm = readable`
  (`wp-admin/includes/post.php:wp_edit_posts_query`): others' private rows only with
  `read_private_posts`.
- Saving a post, `wp-admin/includes/post.php:_wp_translate_postdata`: without
  `edit_others_posts` the author can't be changed ("Sorry, you are not allowed to edit posts as
  this user."); without `publish_posts` a Publish becomes `pending` (Submit for Review) and
  Private becomes the previous status or `pending`; a published post re-saved by someone who
  can't publish stays published only if they may edit it.
- `wp-admin/includes/class-wp-comments-list-table.php:single_row`: a comment row is skipped when
  the person can't `edit_post` its post and (the post is password-protected or they can't
  `read_post` it).
- Dashboard needs `read`; everybody with a role has it.

## What the database shows
Read only for this note. `wp_usermeta` per seed user: `wp_capabilities` and `wp_user_level` as
listed above (demo 10, maria 7, tom and aisha 2, leo 1, sam 0). `wp_options.wp_user_roles`
option_id 103, autoload `on`.

## Anti-patterns
- Permissions encoded in the menu: WordPress hides menus and also checks in each handler; we
  keep the menus per role (layout only) and put every decision in the data layer: table rules
  for reads, one capability check in `lib/` for writes, used by every action.
- The same check written in many handlers (`current_user_can` everywhere, slightly different):
  one `wp::can_edit_post` / `wp::can_delete_post` used by every post, page, comment and media
  action.

## What Vantage already does
- Who is signed in and with which fields: `session:` with `fields:`; the sign-in copies role and
  capabilities into the session; nothing else to build.
- Re-checking a session every 30 s and signing out a deleted person: `valid:` and the identity
  row; nothing to build.
- Reads per role: a table's own rule (`invariants: <col>: { script: }`) narrows every build of the
  table (API, MCP, scripts); `explain_access` and access tests check it.
- Writes: API entities stay `deny`-all; actions are the only write path and check in the body
  (`vantage-queries/references/roles.md`, "which actions a role may run").
- The desktop has full access; the rules protect the API.

## Our design
- **Session** (application.yaml, `tests/schema.sql`): add field `caps: {}` and column
  `caps TEXT` to the `session` table (our SQLite, not WordPress's database). `caps` is text:
  every capability the person has, comma-separated with a comma at each end
  (`,read,level_0,edit_posts,...,`), so `session.caps.contains(",edit_others_posts,")` works in
  rule scripts (which can't import `lib/`). `role` stays: the first role key found, `""` for none.
  `desktop:` gets `caps: ",*,"` (the desktop skips rules anyway; `*` means every capability in
  `wp::can`).
- **lib/php_serialize.rhai** (chunk 01, Q2) is used to read `wp_user_roles` and
  `wp_capabilities` and to write `wp_capabilities`. Writes must match PHP `serialize()` byte for
  byte: `a:1:{s:6:"author";b:1;}`, `a:0:{}`.
- **lib/wp.rhai** gains (helpers see only their arguments; pass handles in):
  - `wp::person_caps(options, usermeta, user_id)` -> `#{ role, roles, caps, level }`: reads the
    two serialized values, builds allcaps as `get_role_caps` does (own `false` entries remove),
    `caps` in the comma text form, `level` = highest `level_N`.
  - `wp::can(caps, cap)`: `caps.contains(",*,") || caps.contains(`,${cap},`)`.
  - `wp::type_caps(post_type)`: `post` (and `attachment`, `revision`) -> the `*_posts` caps,
    `page` -> the `*_pages` caps.
  - `wp::can_edit_post(caps, me, post, trash_status, options)` and
    `wp::can_delete_post(...)`: map_meta_cap above, including the front page / posts page /
    privacy page rule. `trash_status` is the post's `_wp_trash_meta_status` (caller reads it).
  - `wp::can_publish(caps, post_type)`.
  - `wp::save_status(caps, post_type, requested, previous, can_edit)`: the
    `_wp_translate_postdata` status rule (publish/future -> pending, private -> previous or
    pending, for people without publish caps).
  - `wp::set_role(usermeta, options, user_id, role)`: writes `wp_capabilities` (role -> true,
    keeps the person's non-role entries) and `wp_user_level`, as `WP_User::set_role` +
    `update_user_level_from_caps` (patch the rows when present, insert when missing).
- **Sign-in** (`action/sign_in.yaml`, change): after the password check read
  `wp::person_caps`; refuse when the caps lack `read`: "Sorry, you are not allowed to access
  this page." (people with no role, `a:0:{}`, or a missing `wp_capabilities` row). Every role
  may sign in. `session.create(id, #{ ..., role, caps })`. The chunk 01 "administrators and
  editors only" refusal goes.
- **Reads, a rule of each list table's own** (rule scripts read only `session.<field>`):
  - `admin_post` and `admin_page` (02): `invariants: post_author: { script: }`:
    - no `edit_posts` (subscribers; for pages no `edit_pages`): `table.where("ID", 0)` (no rows);
    - no `read_private_posts` (`read_private_pages` for pages):
      `table.where(|t| or(t.where("post_status", "in", ["publish","future","draft","pending","trash","auto-draft","inherit"]), t.where("post_author", session.user_id)))`.
    Author on Posts: rows 31 (not 32); editor 32.
  - `admin_user` (this chunk): without `list_users`, `table.where("ID", session.user_id)` (only
    yourself: the Profile).
  - `admin_settings` (chunk 06): without `manage_options`, no rows.
  - Comments (04) and media (03): their list tables take the same shape (rule on their own
    author / post column); chunk 04 applies the `single_row` visibility rule above, chunk 03
    the media one. Named here so every chunk uses `session.caps`, never `session.role`.
- **Writes**: every write action begins with `wp::can(...)` / `wp::can_edit_post(...)` instead of
  the prototype's `session.role == "administrator" || ...`. Change in chunk 01's `post_trash`,
  `post_restore`, `post_delete` (and every later post/page/comment/media action): refuse per
  post with WordPress's words: "Sorry, you are not allowed to move this item to the Trash.",
  "Sorry, you are not allowed to restore this item from the Trash.", "Sorry, you are not
  allowed to delete this item.", "Sorry, you are not allowed to edit this post."
- **Contributors submit for review**: the post save action of chunk 01 runs `wp::save_status`;
  the editor's Publish box shows "Submit for Review" when `!wp::can(caps, "publish_posts")`
  (01's editor).
- **Web shell** (`web/admin/src/shell/Shell.tsx`): menu entries by capability from the signed-in
  result (`caps` returned by `sign_in` and readable from the session): Posts `edit_posts`, Media
  `upload_files`, Pages `edit_pages`, Comments `edit_posts`, Users `list_users` else a
  top-level Profile, Settings `manage_options`, Appearance `edit_theme_options`. Tools and
  Plugins are not built. A route the person lacks the cap for shows "Sorry, you are not allowed
  to access this page." Layout only; the rules above are the boundary.
- The sign-in result returns `caps` (array) so the web app needs no extra read.

## How it is checked
- Access tests (`tests/access/`, the implementer captures, then the coordinator confirms):
  identities `admin.demo`, `editor.maria`, `author.tom`, `contributor.leo`, `subscriber.sam`
  through `sign_in` with password `demo`, plus `norole` (a test user with `a:0:{}`, sign-in
  `refused`).
  - `admin_post`: list count per identity (demo 32, maria 32, tom 31, leo 31, sam 0); tom can't
    read maria's private post.
  - `admin_user`: demo lists 6; tom lists 1 (himself).
  - `admin_settings`: demo 1 row, maria 0.
  - action cases are scenarios (below), since writes go through actions.
- Scenario `tests/scenarios/users-roles.yaml`: an author trashes his own post, is refused on
  another author's, a contributor is refused trashing his published post (needs
  `delete_published_posts`), an editor trashes anyone's; contributor Publish becomes pending
  (named what-if until 01's save action exists).
- Sign-in per role and the menus: manual check on the running web app, side by side.
