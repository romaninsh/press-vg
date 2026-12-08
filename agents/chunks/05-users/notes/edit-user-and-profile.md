# Edit User and Profile

## What the user sees
`/wp-admin/user-edit.php?user_id=<id>` ("Edit User <display name>", "Add User" button, needs
`edit_users`) and `/wp-admin/profile.php` ("Profile", your own record; every role). One form,
sections in this order:

- **Personal Options**: Administration Color Scheme (9 radios: Default `modern`, Fresh, Light,
  Blue, Coffee, Ectoplasm, Midnight, Ocean, Sunrise), Keyboard Shortcuts ("Enable keyboard
  shortcuts for comment moderation."), Toolbar ("Show Toolbar when viewing site", `admin_bar_front`),
  Infinite Scrolling ("Disable infinite scrolling in the Media Library grid view"), Language
  (Site Default / installed languages).
- **Name**: Username (read-only, "Usernames cannot be changed."), Role (Edit User only, with
  `promote_user`; the five roles plus "— No role for this site —"), First Name, Last Name,
  Nickname (required), "Display name publicly as" (select).
- **Contact Info**: Email (required), Website.
- **About the user** / **About Yourself**: Biographical Info (textarea, "Share a little
  biographical information to fill out your profile. This may be shown publicly."), Profile
  Picture (Gravatar).
- **Account Management**: New Password ("Set New Password"), Password Reset ("Send Reset Link",
  Edit User only), Sessions (sessions.md).
- **Application Passwords** (a note that HTTPS is required on this install).
- Button "Update User" / "Update Profile". After saving: "User updated." with "← Go to Users"
  (when opened from the list) / "Profile updated."

"Display name publicly as" lists, without duplicates: nickname, username, first name, last
name, "First Last", "Last First" (the name ones only when filled), and the current display name
first when it is none of these. Seen for tom: tom, Tom, Becker, Tom Becker (selected),
Becker Tom.

## What the original's code does
- `wp-admin/user-edit.php` (`update` action) -> `wp-admin/includes/user.php:edit_user($id)` ->
  `wp-includes/user.php:wp_update_user` -> `wp_insert_user` (update).
- Who: `edit_user` (yourself always; others need `edit_users`). Role only with `promote_user`,
  never on your own profile screen; an editable role ("Sorry, you are not allowed to give users
  that role."); changing your own role to one without `promote_users` is silently ignored.
- Sanitising as add-user.md (names, email, URL); `description`: `trim`, then `wp_filter_kses`
  with the `pre_user_description` allow-list (`a` href/title/rel/target, `abbr`, `acronym`,
  `b`, `blockquote` cite, `cite`, `code`, `del`, `em`, `i`, `q`, `s`, `strike`, `strong`); tags
  outside it are dropped, their text kept (`<script>x</script>` -> `x`).
- Errors: "Error: Please enter a nickname." (empty nickname), "Error: The email address is not
  correct.", "Error: Please enter an email address.", "Error: This email is already registered.
  Please choose another one." (another user's address).
- On update `display_name` is what the select sent (empty -> the login); `user_nicename` and
  `user_login` never change.
- Meta written on every save: `nickname`, `first_name`, `last_name`, `description`,
  `rich_editing`, `syntax_highlighting`, `infinite_scrolling`, `comment_shortcuts`
  (`true` checked, else `false`), `admin_color` (posted value, `modern` when
  missing), `use_ssl`, `show_admin_bar_front` (`true` checked, `false` unchecked), `locale`
  (`site-default` -> `''`).
- Email changed by an admin on someone else: written at once; `user_activation_key` cleared;
  an e-mail goes to the old address (`send_email_change_email`).
- Email changed on your own Profile: not written; `_new_email` usermeta
  (`hash`, `newemail`) and a confirmation e-mail
  (`wp-includes/user.php:send_confirmation_on_profile_email`, hooked on
  `personal_options_update`); the link `profile.php?newuseremail=<hash>` applies it.
- Password: `pass1`/`pass2` must match, no `\`; a new hash signs the person out of other
  sessions.

## What the database shows
Edited `test05_ann` (id 7) as demo: first Anne, last Tester, nickname annie, display annie,
email test05_ann2@example.com, website cleared, bio `Hello <b>bio</b> <script>x</script>`,
role editor, toolbar unchecked:
- `wp_users`: `user_email` test05_ann2@example.com, `user_url` '', `display_name` annie,
  `user_activation_key` '' (unchanged nicename test05_ann).
- `wp_usermeta`: same 15 rows patched in place (no new rows): nickname annie, first_name
  Anne, last_name Tester, description `Hello <b>bio</b> x`, show_admin_bar_front `false`,
  wp_capabilities `a:1:{s:6:"editor";b:1;}`, wp_user_level `7`; the rest unchanged.

## Anti-patterns
- The confirmation e-mail for your own address change, kept only by a hidden meta row: no
  e-mails here (Around the request), so our Profile writes the new address at once (default
  taken, questions.md). An admin changing it for someone else already works that way.
- Writing every preference meta on every save even when untouched: we patch only the fields the
  form shows; the rest keep their stored value (WordPress would rewrite them with the same
  values, so the rows end the same).

## What Vantage already does
- The form, its validation messages and the "Profile updated." notice: the web form calls the
  action and shows its result; nothing to build.
- Sanitising rich text: `html::sanitize(text, #{ tags: [...] })` with the description allow-list.
- Signing a person out after their role changes: `session.end_all(id)`.

## Our design
- **Action `user_update`** (`action/user_update.yaml`, `kind: script`, `atomic: true`), params
  `id` (int), `first_name`, `last_name`, `nickname`, `display_name`, `email`, `url`,
  `description`, `show_admin_bar_front` (bool), `role` (optional; `()` = leave as is, `""` = no
  role). Body:
  1. `me = session.user_id`; allowed when `id == me` or `wp::can(session.caps, "edit_users")`,
     else "Sorry, you are not allowed to edit this user.";
  2. `role` given: only when `id != me` and `wp::can(caps, "promote_users")`, else ignored (as
     WordPress); a role that isn't a key of `wp_user_roles` refuses "Sorry, you are not allowed
     to give users that role.";
  3. sanitise with `lib/wp_user.rhai` (add-user.md); `description` with
     `html::sanitize(description, #{ tags: ["a","abbr","acronym","b","blockquote","cite","code","del","em","i","q","s","strike","strong"], attributes: ["href","title","rel","target","cite"] })`
     then trimmed;
  4. refusals: nickname empty "Error: Please enter a nickname."; email empty, invalid, or used
     by another user (case-insensitive) with the messages above;
  5. `table("user").patch(id, #{ user_email, user_url, display_name })` (empty display name ->
     login); when the email changed, also `user_activation_key: ""`;
  6. patch the meta rows `first_name`, `last_name`, `nickname`, `description`,
     `show_admin_bar_front` (`"true"` / `"false"`); insert a missing one;
  7. role changed: `wp::set_role(...)` and `session.end_all(id)` (the person signs in again with
     the new capabilities; multi-tenant.md "The people table").
  Returns `#{ id }`.
- **Admin colour scheme**: not shown (default only, BRIEF/Answers). New users get `modern`;
  existing values are never rewritten.
- **Not shown, values kept** (postponed, questions.md): Keyboard Shortcuts, Infinite
  Scrolling, Language, Application Passwords, Set New Password, Send Reset Link.
- **Profile Picture**: the initials avatar (Answers: no Gravatar) with no link.
- **Web screens** `/users/:id` (`UserEdit.tsx`) and `/profile` (same component, `self` mode):
  reads the `users` entity row (the rule lets everyone read their own row); title "Edit User
  {display_name}" / "Profile"; Role select only on `/users/:id` with `promote_users`; the
  display-name select built from the current form values as WordPress lists it (recomputed as
  the names are typed); Sessions row (sessions.md); success notices as above, "← Go to Users"
  when opened from the list.
- An admin opening `/users/<own id>` is sent to `/profile` (WordPress links its own row to
  Profile).

## How it is checked
Scenario `tests/scenarios/users.yaml`, scenario `edit-user` (names, display name, email, bio
sanitised, role change writes `wp_capabilities` and `wp_user_level` and ends the sessions) with
what-ifs `empty-nickname`, `email-taken`, `author-edits-other`; scenario `own-profile`
(a subscriber updates his own names and toolbar flag; the role argument is ignored). Access:
`admin_user` read cases in roles-and-capabilities.md.
