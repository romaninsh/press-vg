# Sessions: "Log Out Everywhere Else" (Profile) and "Log Out Everywhere" (Edit User)

## What the user sees
Account Management, row "Sessions":
- Profile with one session: disabled button "Log Out Everywhere Else", "You are only logged in
  at this location.";
- Profile with more: "Log Out Everywhere Else", "Did you lose your phone or leave your account
  logged in at a public computer? You can log out everywhere else, and stay logged in here.";
- Edit User (someone else) with sessions: "Log Out Everywhere", "Log <name> out of all
  locations.". Nothing shown when they have none.
The button works in place; messages "You are now logged out everywhere else." / "<name> has
been logged out." / "Could not log out user sessions. Please try again.".

## What the original's code does
- Sessions are the usermeta `session_tokens` (serialized map: sha256 of the token ->
  `expiration`, `ip`, `ua`, `login`), `wp-includes/class-wp-user-meta-session-tokens.php`;
  demo has 6 on the reference install.
- `wp-admin/includes/ajax-actions.php:wp_ajax_destroy_sessions`: `edit_user` on the person;
  yourself -> `destroy_others(current token)`, someone else -> `destroy_all()`, which deletes
  the `session_tokens` row (`update_sessions([])` -> `delete_user_meta`).

## What the database shows
Read only here: `wp_usermeta` `session_tokens` of user 1, serialized, 6 entries (the browser
and the curl sign-ins of this study). Our own sign-ins are rows of our SQLite `session` table,
not WordPress's.

## Anti-patterns
- None.

## What Vantage already does
- Sessions, their rows, expiry and revocation: the `session` table; `session.end_all(id)` ends
  every session of a person.
- There is no "end the others, keep mine" step, and a signed-in web session can't read the
  session table to count its sessions (only the `session` built-ins reach it).

## Our design
- **Action `user_sessions_end`** (`action/user_sessions_end.yaml`, `kind: script`), param `id`.
  Body: allowed when `id == session.user_id` or `wp::can(caps, "edit_users")`, else "Sorry, you
  are not allowed to edit this user."; deletes the person's WordPress `session_tokens` meta row
  (so the reference WordPress signs them out too, as `destroy_all` does; we never hold a
  WordPress token, so "everywhere else" in WordPress terms is all of them); then:
  - someone else: `session.end_all(id)`; result "<display name> has been logged out.";
  - yourself: `session.end_all(id)` then `session.create(id, <the current session's fields>)`
    and return `#{ token }`; the web app swaps its stored token and shows "You are now logged
    out everywhere else.". Workaround for the missing step: FEEDBACK candidate
    "`session.end_others()`: end every session of the caller but the current one" (for the
    coordinator to add to FEEDBACK.md; analysts don't edit it). If `session.create` is refused
    after `end_all` in the same run, the implementer stops and returns the question.
- **Web**: the Sessions row on `/profile` always shows the "Log Out Everywhere Else" button
  with the longer description (we can't count sessions without reading the session table); on
  `/users/:id` "Log Out Everywhere" with "Log <name> out of all locations.".

## How it is checked
Not a scenario (sessions are built-ins; a scenario test has no session table). Checked live:
sign in twice as tom (two tokens), press "Log Out Everywhere Else" on one: the other token is
refused on its next re-check, the pressing client keeps working; as demo, "Log Out Everywhere"
on tom ends both; `session_tokens` meta of tom gone in WordPress.
