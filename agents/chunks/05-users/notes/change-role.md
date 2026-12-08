# Change role (bulk "Change role to…")

## What the user sees
On the Users list, above the table: select "Change role to…" (Subscriber, Contributor, Author,
Editor, Administrator, "— No role for this site —") and "Change". Ticked users get the role.
Notices: "Changed roles."; when you were among them and the new role can't manage users:
"You cannot change your own role to one that does not allow managing other users. Your role
was not changed."; choosing no role for yourself stops with "Sorry, you cannot remove your own
role.". Nothing ticked: nothing happens.

## What the original's code does
- `wp-admin/users.php` case `promote` (`changeit` button): needs `promote_users` ("Sorry, you
  are not allowed to edit this user."), the role must be an editable role or `none`
  ("Sorry, you are not allowed to give users that role."), `none` -> `''`.
- For each id: `promote_user` check; your own id: `''` dies with "Sorry, you cannot remove your
  own role."; a role with `promote_users` is skipped silently (nothing to change), any other
  role sets `err_admin_role` and skips you; others: `WP_User::set_role($role)`.
- `WP_User::set_role` (`wp-includes/class-wp-user.php`): returns at once when the person
  already has exactly that one role; removes every role key from `wp_capabilities`, adds the new
  one (`true`), keeps the person's own capability entries, writes the meta, then
  `update_user_level_from_caps` writes `wp_user_level`.
- Sessions are not touched by WordPress (capabilities are read on every request).

## What the database shows
Role change of test05_ann author -> editor (via Edit User, same `set_role` path):
`wp_capabilities` `a:1:{s:6:"author";b:1;}` -> `a:1:{s:6:"editor";b:1;}` (row patched),
`wp_user_level` `2` -> `7`. No role: `a:0:{}` and `0` (code, `set_role('')`).

## Anti-patterns
- WordPress kills the request half-way ("Sorry, you cannot remove your own role.") after it
  may already have changed users earlier in the list. Ours checks the whole list first and
  writes nothing on that refusal. The rest (others changed, your own kept with a notice) stays
  as WordPress does it.

## What Vantage already does
- Ending a person's sessions so their new capabilities apply: `session.end_all(id)` (the role
  and caps are copied into the session at sign-in).
- Atomic writes: `atomic: true`.

## Our design
- **Action `user_set_role`** (`action/user_set_role.yaml`, `kind: script`, `atomic: true`),
  params `ids` (comma-separated text, as chunk 01's bulk actions) and `role` (`""` = no role).
  Body: `wp::can(caps, "promote_users")` else "Sorry, you are not allowed to edit this user.";
  role must be `""` or a key of `wp_user_roles`; for each id: own id and `""` -> refuse the whole
  call "Sorry, you cannot remove your own role." (as WordPress, before anything is written);
  own id and a role without `promote_users` -> skip, remember `own_role_kept`; own id otherwise
  -> skip; others -> `wp::set_role(...)` (no write when unchanged) then `session.end_all(id)`.
  Returns `#{ changed, own_role_kept }`; the web app shows "Changed roles." and, with
  `own_role_kept`, the "You cannot change your own role…" notice.
- Web: the select and Change button on `/users` (users-list.md).

## How it is checked
Scenario `tests/scenarios/users.yaml`, scenario `change-role` (tom and leo -> editor:
`wp_capabilities`, `wp_user_level` 7; unchanged user writes nothing) with what-ifs
`own-role-to-author` (demo among the ids: others change, demo stays administrator,
`own_role_kept`), `remove-own-role` (fails), `no-role` (sam -> `a:0:{}`, level `0`),
`editor-cannot-promote` (fails).
