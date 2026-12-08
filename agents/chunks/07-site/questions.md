# 07 Public site: questions

## Open
(none: every question took its recommended default, below)

## Answered (default taken, 2026-12-08; the user asked to proceed without stopping)
- A1 (site-api.md, how visitors connect): `api/site.yaml` with `auth: none` under every
  profile, not `session: { anonymous: true }` (which is project-wide and would admit
  tokenless callers to the `admin` API). Consequence for chunk 05: no `wp` datasource rule
  may read `session.*` for the `site` app. → specced
- A2 (password-protected.md): no cookie; an unlock action returns the content, the SPA keeps
  the last password for 10 days in localStorage and retries it on every protected post (same
  effect as WordPress's single `wp-postpass` cookie). A wrong password says so (WordPress says
  nothing). → specced
- A3 (comments.md): comments only as guests; the site has no sign-in, so "Logged in as …" and
  auto-approval of the post's author on the site are left out (authors approve their own in
  the admin, chunk 04). With `comment_registration` on, the form is replaced by "You must be
  logged in to post a comment." with no link. → specced
- A4 (comments.md): private/trashed/draft/missing posts and a wrong post password answer with
  a message instead of WordPress's blank page. → specced
- A5 (lists.md, sticky): sticky posts at the top of home page 1 only, never repeated on
  later pages (WordPress repeats them at their date position on page 2+). → specced
- A6 (lists.md, search): results ordered by date, not by WordPress's relevance (title matches
  first); the API can't order by a per-search score without a parameterised query the client
  can't pass. Protected posts are found by title only. → specced
- A7 (look.md, footer): no placeholder links and no theme/platform credit; "© year site
  title" instead. The 404 text is our own words. → specced
- A8 (routing.md): canonical redirects become `history.replaceState`; unknown URLs show the 404
  screen with HTTP 200 (an SPA can't set the status). → specced as `partly`
- A9 (content-rendering.md): smilies not converted. → `won't`
- A10 (look.md): avatars are initials (chunks.md "Around the request": no Gravatar). → specced
- A11 (comments.md, blocklist): a comment sent to the trash by `disallowed_keys` is reported
  to the visitor as "held", like a moderated one. → specced

## Postponed
(none)

## For the implementer to verify first (not questions for the user)
- V1: a scenario `session: { app: site }` with no fields for an `auth: none` API; if the
  runner wants `desktop` or fields, use `desktop` (the actions read no session).
- V2: fixture keys in `tests/fixtures/site.json` use each table's id column name
  (`ID`, `comment_ID`, `option_id`); re-freeze with `test_freeze` if the runner wants `id`.
- V3: `html::sanitize` drops `<script>` with its text, where WordPress keeps the text; the
  scenario only asserts the tag is gone.

## Implementer decisions (2026-12-08)
- I1 V1–V3 checked: `session: { app: site }` with no fields works for the `auth: none` API; the
  fixture's id column keys load as written; `html::sanitize` drops `<script>` and its text.
  `site.yaml` 30/30 steps green on the first run; every other built chunk stays green.
- I2 Site tables are `table/site_*.yaml` (read-only query tables, `deny:` on every write), each
  wrapped in a derived table so filters on computed columns work. `site_settings` also serves
  `default_category` (a term_id, for `%category%` links of uncategorised posts). `site_term` ids
  are term_ids (what `?cat=` uses); `category_tree_ids` / `tag_ids` hold term_ids, ancestors up
  to 6 levels. `site_attachment.sizes` is only the `sizes` part of the metadata (EXIF-like
  `image_meta` never served), parsed in the page.
- I3 The site serves its own `media:` route over the same `upload_file_served` table as the
  admin (`/wp-content/uploads/2026~12~x.jpg`, chunk 03 I1); the API's `rate_limit` is
  `{ per_second: 50, burst: 200 }` so a gallery page's images don't hit 429.
- I4 `site_comment_submit` and `site_post_unlock` live in `lib/comments.rhai` (`submit`,
  `approval`, `count_links`, `matches_any_key`, `clean_author`, `clean_url`, `clean_content`,
  `rel_ugc`, `flood_check`); 04's `insert` now shares `kept_parent` / `duplicate_check`, so the
  duplicate rule runs before the flood rule (WordPress's order). The author name is escaped as
  WordPress's `_wp_specialchars` default (`& < >`, quotes kept), not quotes too as the note said.
- I5 A client's `like` already matches anywhere (the server adds `%`); search words are one
  chained `.where()` each (ANDed). `-word` exclusion can't be expressed (no "not like"):
  ignored, feature `partly`, FEEDBACK.md.
- I6 Look, matched side by side with the reference: buttons are pills (the reference renders
  them rounded; look.md said square), the home list shows the visible "Blog" heading as the
  reference does, the password form sits on one line, comment rows show the date (link) above
  the author name. "More posts" shows 6 items, sticky first, as the reference does (the note
  said 4).
- I7 Category names in "Written by … in …" are ordered by name (as the reference prints
  them). Comment dates show the date only (time in the tooltip), as TT5's comment-date block.
- I8 Comment paging (`page_comments` on) is not built: every approved comment shows on one page
  (`partly`; the option is off on this site).
- I9 Fonts come from `@fontsource/manrope` and `@fontsource/fira-code` bundled by Vite (no
  third-party request). DOMPurify 3.5.1 sanitizes every body, comment and title.
- I10 `/gallery` is the components page; a WordPress page with the slug `gallery` would be
  shadowed by it under pretty permalinks (none exists).
- I11 The admin's `siteUrl` (`web/admin/public/config/settings.json`) is the site API's local
  address `http://127.0.0.1:51650`; Vantage may move the port when the project reopens, then
  this value must follow (a deploy sets its own file). View links checked: `?p=51` etc. open the
  copy's post.
- I12 Live check 2026-12-08: home → post 1 → category Travel (`?cat=4`, includes Europe) →
  search "lisbon" → page About, side by side with the reference (shots/). A comment through
  the site form on post 78 became row 48: `comment_approved` 0 (new author, "previously
  approved" on), IP empty, agent from the browser, url `http://example.org`, `comment_count` 78
  unchanged; it shows held in the admin's Comments (pending) and as a preview to its writer.
- I13 Not checked live: the mobile menu overlay at 390 px (resizing would change the user's
  window), other permalink structures (unit tests only; switching the structure is a live
  settings change), a protected post unlocked in the browser (scenarios cover the action).

## Around the request (met while studying; for chunks.md, not specced here)
- Comment notification emails to the post author and moderators (`comments_notify`,
  `moderation_notify`): part of "Emails", left out.
- RSS feeds linked from the head, oEmbed discovery links: left out (chunks.md).
- Attachment pages (`wp_attachment_pages_enabled` = 1): off by default; would need an
  attachment template. Left out.
- Theme style variations (12 colour/font sets): chunk 11.

## Test records (in the original, "anything may change")
- post 78 "Test 07 more and shortcodes" (published, dated 2026-01-15, more tag, caption,
  gallery of attachments 40 and 42, `[unknown_code]`), made with wp_insert_post
- comment 45 on post 39 by "Test 07 Visitor" (held, `comment_approved` 0)
- comment 47 on post 39 by "Jane Doe", "Test 07 Jane again" (approved; post 39
  `comment_count` 1)
- comment 48 on post 78 by "Test 07 Live Visitor" (held), written by the copy's site form
  (implementer's live check)

## FEEDBACK.md entry text (for the coordinator to add; not written by the analyst)

```markdown
## An action can't read the caller's IP address
- **Wanted:** store the commenter's IP in `wp_comments.comment_author_IP` as WordPress does,
  match moderation and blocklist words against it, and refuse a second comment from the same
  address within 15 seconds (WordPress's flood rule, by IP or email).
- **Tried:** looked for the client address in an action body (`session`, `args`, the run
  vocabulary in vantage-rhai/references/action-bodies.md); `rate_limit` knows the address
  but doesn't expose it.
- **Happened:** no function or field gives the address (or the request headers) to a script.
- **Workaround:** `rate_limit: { per_second: 0.0667, burst: 2 }` on `site_comment_submit` for
  the flood rule by address; the email half of the rule in the body; `comment_author_IP`
  stored as `''`; the user agent sent by the page as an argument.
- **What would remove it:** `request.ip` (after `trust_forwarded`) and `request.user_agent`
  in action bodies run through an API.
```
