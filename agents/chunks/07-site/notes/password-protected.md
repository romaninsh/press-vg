# Password-protected posts and pages (without cookies)

## What the user sees
Post 33 "Password protected notes" on the home list and on its own page: the title
"Protected: Password protected notes", then "This content is password-protected. To view it,
please enter the password below.", a field "Password:" and a button "Enter". The right
password reloads the page with the content and the comments. The unlock lasts 10 days in that
browser and unlocks every post that has the same password. A wrong password shows the form
again, with no message.

## What the original's code does
- wp-includes/post-template.php:get_the_password_form (the form posts to
  `wp-login.php?action=postpass`); wp-login.php `postpass`: sets cookie
  `wp-postpass_<COOKIEHASH>` = phpass hash of the entered password, 10 days, then redirects
  back.
- post-template.php:post_password_required: required when `post_password` is not empty and
  the cookie's hash doesn't verify against it. One cookie for the whole site: the last
  password entered.
- While required: the content and excerpt are replaced, comments_template shows no comments
  ("This post is password protected. Enter the password to view comments." in classic
  themes; the block theme shows nothing), and wp_handle_comment_submission refuses a comment
  (`comment_on_password_protected`, silently).
- Titles get "Protected: " (get_the_title, `protected_title_format`).
- `post_password` is stored in plain text in `wp_posts` (max 255).

## What the database shows
Read only (`post_password` of post 33 is set; the cookie lives only in the browser).

## Anti-patterns
- A wrong password gives no feedback: ours says "That password is incorrect." under the field.
- The password travels through a full page reload and a redirect: ours is one action call.

## What Vantage already does
- Action `rate_limit` per session and per address, so guessing is slow.
- `fail()` messages reach the page whole.

## Our design
- `site_post` / `site_page` / `site_search` serve `protected = 1` and blank `content`,
  `excerpt`; `site_comment` leaves out comments of protected posts (site-api.md). The
  password never leaves the database.
- Action `site_post_unlock(post_id, password)` (script, `site` API, `rate_limit: { per_second:
  0.2, burst: 5 }`): reads the post through `post` (must be a published post or page with a
  non-empty `post_password`, else "There is nothing to unlock."); compares the password
  exactly (no trimming, as WordPress); wrong → `fail("That password is incorrect.")`; right →
  `#{ content, excerpt, comments }` where `comments` are the approved comments of that post
  with the same columns and order as the `comments` entity (at most 500).
- The SPA (`web/site/src/lib/postpass.ts`): keeps the last correct password in
  `localStorage` (`postpass`, with an expiry 10 days after it was entered); on every protected
  post it shows, it first tries that stored password through `site_post_unlock` (silently;
  the form shows on failure), which reproduces "one password unlocks every post that uses it".
  The unlocked content is kept in memory only, never stored.
- Comment form on an unlocked post sends the password along (`post_password` arg of
  `site_comment_submit`, comments.md).
- `PasswordForm` component with WordPress's words (above) and our error line.

## Scenario
`tests/scenarios/site.yaml#unlock-protected-post` (right, wrong, not protected) and the
comment what-if `comment-on-protected-post`.
