# Postponed and left-out user features (one note, so nothing is dropped silently)

## What the user sees
- Users list: bulk and row action "Send password reset" ("Password reset link sent.").
- Add User: Password with "Generate password", strength meter, "Confirm use of weak password";
  "Send User Notification".
- Edit User / Profile: "Set New Password" (New Password, Repeat), "Send Reset Link", Keyboard
  Shortcuts, Infinite Scrolling, Language, Administration Color Scheme (9 schemes),
  Application Passwords.

## What the original's code does
- Reset links: `retrieve_password()` writes `user_activation_key` (`<time>:<hash>`) and e-mails
  a link (`wp-login.php?action=rp`).
- Passwords: `wp_hash_password` (bcrypt over HMAC-SHA-384, `$wp$2y$10$…`); a new password on
  someone ends their other sessions (`wp_update_user` + `wp_set_auth_cookie`).
- Notifications: `wp_send_new_user_notifications`, `send_email_change_email`,
  `send_password_change_email`.
- Language: `locale` meta (`site-default` -> `''`), downloads language packs.
- Keyboard shortcuts `comment_shortcuts`, infinite scrolling `infinite_scrolling`, colour
  scheme `admin_color` (default `modern` in 7.x).
- Application passwords: `_application_passwords` meta, needs HTTPS ("The application password
  feature requires HTTPS, which is not enabled on this site.").

## What the database shows
Not exercised (no e-mail, no password writes allowed: FEEDBACK.md).

## Anti-patterns
- None.

## What Vantage already does
- `session.set_password` / `change_password` exist but write only the schemes Vantage knows
  (`argon2id`, `pbkdf2_sha512`), which WordPress can't read: FEEDBACK.md "password_schemes".

## Our design
- Not on our screens; every stored value kept as it is (we never rewrite those meta rows).
- New users get `modern`, `false`/`true` defaults exactly as add-user.md lists, so WordPress
  shows them its defaults.
- Passwords (set, generate, reset, notify): postponed until Vantage writes WordPress hashes
  (FEEDBACK.md) and e-mails exist (Around the request). Application passwords: left out (the
  user's "Around the request" answer). Language and the colour schemes: left out with the
  defaults taken (questions.md).

## How it is checked
Nothing to check beyond add-user.md's defaults.
