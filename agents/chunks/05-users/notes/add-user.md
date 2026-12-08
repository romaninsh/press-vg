# Add User

## What the user sees
`/wp-admin/user-new.php` (`create_users`: administrators). Heading "Add User", "Create a brand
new user and add them to this site." Form (labels as shown):

| field | name | notes |
|---|---|---|
| Username (required) | `user_login` | |
| Email (required) | `email` | |
| First Name | `first_name` | |
| Last Name | `last_name` | |
| Website | `url` | |
| Password (required) | `pass1`, `pass2`, "Generate password", strength meter, "Confirm use of weak password" | postponed (below) |
| Send User Notification | `send_user_notification`, checked, "Send the new user an email about their account" | postponed (emails) |
| Role | `role` | Subscriber (selected: `default_role` option), Contributor, Author, Editor, Administrator |

Button "Add User". Success: back to the Users list with "New user created. Edit user".
Errors above the form, the form keeps its values:
"Error: Please enter a username.", "Error: This username is invalid because it uses illegal
characters. Please enter a valid username.", "Error: This username is already registered.
Please choose another one.", "Error: Please enter an email address.", "Error: The email address
is not correct.", "Error: This email is already registered. Please choose another one.",
"Error: Please enter a password." (not ours, below).

## What the original's code does
- `wp-admin/user-new.php` -> `wp-admin/includes/user.php:edit_user` (no id) -> `wp_insert_user`.
- Username: `sanitize_user($login, true)` (strip tags, accents, `%xx`, entities; keep only
  `a-z A-Z 0-9 space _ . - @`; collapse spaces; trim); `validate_username` refuses when the
  sanitized value differs from the input or is empty (`José`, `x<y>z`, `" pad "` invalid;
  `john smith`, `Ann.Test@x`, `a_b-c` valid). At most 60 characters ("Username may not be longer
  than 60 characters."). `username_exists` (case-insensitive in MySQL).
- Email: `is_email` (needs `x@y.tld`, tld 2+ letters: `a@b.co` ok, `a@b.c` not), then
  `pre_user_email` filters: trim, `sanitize_email`. `email_exists` refuses a taken address.
- Website: empty or `http://` -> `''`; else `sanitize_url`, and `http://` prepended when no
  allowed protocol prefix (`example.org/ann` -> `http://example.org/ann`). Over 100 characters:
  "User URL may not be longer than 100 characters."
- Names (`first_name`, `last_name`, `nickname`, `display_name`): `sanitize_text_field`
  (strips tags, collapses whitespace, trims), `wp_filter_kses`, then `_wp_specialchars`
  (`Tom & Jerry` stored as `Tom &amp; Jerry`).
- `user_nicename` = `sanitize_title(first 50 chars of the login)` (`Ann.Test@x` -> `ann-testx`,
  `john smith` -> `john-smith`); when taken by another login, `-2`, `-3`, … (base cut to
  `49 - len(suffix)`).
- `display_name` for a new user: "First Last", else first, else last, else the login.
  `nickname` = the login.
- `user_registered` = now in UTC (`gmdate`), `user_activation_key` = `''`, `user_status` 0.
- Usermeta added in this order: `nickname`, `first_name`, `last_name`, `description` (`''`),
  `rich_editing` `true`, `syntax_highlighting` `true`, `infinite_scrolling` `true`,
  `comment_shortcuts` `false`, `admin_color` `modern`, `use_ssl` `0`, `show_admin_bar_front`
  `true`, `locale` `''`, then `set_role(role)`: `wp_capabilities`, `wp_user_level`; then the
  `user_register` hook adds `dismissed_wp_pointers` `''`
  (`WP_Internal_Pointers::dismiss_pointers_for_new_users`).
- Role: `promote_users` needed to pick one; must be an editable role ("Sorry, you are not
  allowed to give users that role."). Without a role in the request, `default_role`.
- Password: the form requires one (`edit_user`: "Please enter a password."); `wp_insert_user`
  hashes it with `wp_hash_password` (`$wp$2y$10$…`). Called without one, `wp_insert_user`
  hashes the empty string: "The user will need to reset their password before logging in."
  An empty password can never sign in: `wp_authenticate_username_password` refuses it first
  ("The password field is empty.").
- Notification e-mails: `edit_user_created_user` -> `wp_send_new_user_notifications`.

## What the database shows
Added `test05_ann` through the form (role Author, Website `example.org/ann`), 2026-12-08:
- `wp_users` ID 7: `user_login` test05_ann, `user_pass` `$wp$2y$10$muWS…`, `user_nicename`
  test05_ann, `user_email` test05_ann@example.com, `user_url` `http://example.org/ann`,
  `user_registered` `2026-12-08 02:55:45` (UTC), `user_activation_key` '', `user_status` 0,
  `display_name` "Ann Test".
- `wp_usermeta` 100-114 in the order listed above; `wp_capabilities`
  `a:1:{s:6:"author";b:1;}`, `wp_user_level` `2`, `dismissed_wp_pointers` ''.
- Nothing else (no option, no post).

## Anti-patterns
- Password strength and "weak password" confirmation done in the browser only: not ours
  (passwords postponed).

## What Vantage already does
- The form, required fields and the error shown under it: the web form calls the action and
  shows its refusal; nothing to build.
- Atomic writes of the user row and its meta: `atomic: true`.
- Desktop: `user` and `usermeta` binder pages; the desktop form for the action comes from its
  `params`.

## Our design
- **Action `user_create`** (`action/user_create.yaml`, `kind: script`, `atomic: true`), params
  `user_login`, `email`, `first_name`, `last_name`, `url`, `role` (all string; `role` empty ->
  `default_role` option). Body:
  1. `wp::can(session.caps, "create_users")` else "Sorry, you are not allowed to create users."
     (desktop passes);
  2. validate and sanitise with `lib/wp_user.rhai` (new, shared with `user_update`):
     `wp_user::sanitize_login`, `valid_login`, `sanitize_email`, `is_email`, `sanitize_url`
     (with the `http://` rule), `text_field` (sanitize_text_field + kses-strip + `&`, `<`, `>`,
     `"`, `'` escaped as `_wp_specialchars` does), `nicename(users, login)` (sanitize_title +
     suffix loop), `display_name(first, last, login)`; refusals with the messages above (one
     message per failed check, first failure wins);
  3. role: must be a key of `wp_user_roles` and, with the desktop excepted, the caller needs
     `promote_users`;
  4. `table("user").insert(#{ user_login, user_pass: <EMPTY_PASSWORD_HASH>, user_nicename,
     user_email, user_url, user_registered: now() (UTC, as text 'Y-m-d H:i:s'),
     user_activation_key: "", user_status: 0, display_name })`;
  5. usermeta in WordPress's order (above), then `wp::set_role(...)`, then
     `dismissed_wp_pointers` ''.
  Returns `#{ id }`. The web app goes to `/users` with "New user created. Edit user".
- **Passwords** (FEEDBACK.md, Q1): `user_pass` is never written with a real hash. A new user
  gets `EMPTY_PASSWORD_HASH` =
  `$wp$2y$10$eQmci9OquS02CJRmJiXKnecxqeP4KjU81ZOawQmvvv7zhcWgA/sWC`, WordPress's own hash of the
  empty password (made with `wp_hash_password('')` on the reference install, 2026-12-08): the
  same thing `wp_insert_user` stores when no password is given, so WordPress treats the person
  as "must reset the password" and nobody can sign in to WordPress with it. Keep it as a
  constant in `lib/wp_user.rhai` with that comment. Our sign-in accepts `demo` for every user,
  new ones included. Password, Generate password, the strength meter and Send User
  Notification are not on our form (postponed until the password scheme and e-mails exist).
- **Web screen `/users/new`** (`web/admin/src/pages/UserNew.tsx`): the fields above minus
  Password and Send User Notification; a note in their place: "Passwords are set later; until
  then this user signs in with the shared demo password." Role select from the roles option
  (`admin_role` entity below), default `default_role`.
- **Query table `admin_role`** (id `role`): `role`, `name`, `editable` from `wp_user_roles`
  (five rows on the seed), read by the role selects of this chunk and chunk 06. Readable by
  everyone signed in (names only, no capabilities).

## How it is checked
Scenario `tests/scenarios/users.yaml`, scenario `add-user` and its what-ifs
(`duplicate-login`, `duplicate-email`, `invalid-login`, `bad-email`, `editor-cannot-add`):
the row, its 15 meta rows, nicename, display name, URL and the password constant. Check the
created user opens in WordPress (`user-edit.php?user_id=<id>`) after the first real run.
