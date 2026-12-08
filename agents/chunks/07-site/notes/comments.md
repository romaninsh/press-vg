# Comments on the site: the threaded list, the form and the submission rules

## What the user sees
On a single post (not on pages in this theme):
- Heading "Comments" (x-large), then "4 responses to “A weekend in Lisbon”" (or "One response
  to “…”"; nothing when there are none). Each comment: avatar (50 px), date (link to
  `#comment-ID`), author name (a link to their website when given), the text, "Reply".
  Replies are nested under their parent, up to `thread_comments_depth` (5) levels; at the last
  level there is no Reply link. Oldest first (`comment_order` asc). With `page_comments` on,
  "Older Comments" / "Newer Comments" links (off here).
- Then the form: "Leave a Reply" (or "Leave a Reply to Jane Doe" with a "Cancel reply" link
  when replying; the form moves under that comment), "Your email address will not be
  published. Required fields are marked *", fields "Comment *", "Name *", "Email *",
  "Website", the checkbox "Save my name, email, and website in this browser for the next time I
  comment.", button "Post Comment".
- After posting: an approved comment appears in place (anchor `#comment-ID`); a held one
  appears only to its writer, marked "Your comment is awaiting moderation. This is a preview;
  your comment will be visible after it has been approved."
- Errors on a plain WordPress page ("Comment Submission Failure", the message, "« Back"); ours
  shows them above the button, the form keeps its text.
- Comments closed: "Comments are closed." (when the post has comments) and no form.
  `comment_registration` on: "You must be logged in to post a comment." and no form.

## What the original's code does
Submission: wp-comments-post.php → wp-includes/comment.php:wp_handle_comment_submission →
wp_new_comment → wp_allow_comment → wp_check_comment_data → check_comment /
wp_check_comment_disallowed_list → wp_insert_comment → wp_update_comment_count. In order:
1. `comment_parent` given and (missing or `comment_approved = '0'`): "Sorry, replies to
   unapproved comments are not allowed." (403).
2. Post missing, private, trashed: refused with no message; draft/pending/future: "Sorry,
   comments are not allowed for this item." (or no message).
3. comments_open false: "Sorry, comments are closed for this item." (403). Closed means
   `comment_status <> 'open'`, or, for posts only, `close_comments_for_old_posts = 1` and
   `post_date_gmt` older than `close_comments_days_old` days (_close_comments_for_old_post).
4. post_password_required: refused with no message.
5. Not signed in and `comment_registration = 1`: "Sorry, you must be logged in to comment."
6. `require_name_email = 1`: empty name or email → "Error: Please fill the required fields.";
   bad email (is_email) → "Error: Please enter a valid email address."
7. Empty comment: "Error: Please type your comment text."
8. Lengths (wp_get_comment_fields_max_lengths: column size − 10 for byte columns): name 245
   bytes "Error: Your name is too long.", email 90 "Error: Your email address is too long.",
   URL 190 "Error: Your URL is too long.", content 65525 "Error: Your comment is too long."
9. Cleaning (wp_filter_comment and default-filters.php): name `sanitize_text_field` + kses
   (no tags) + special chars (`&` → `&amp;`); email trim + sanitize_email; URL strip tags +
   sanitize_url (adds `http://`, as `example.com` → `http://example.com` in the test); content
   kses with the comment tag list (a href/title, abbr title, acronym title, b, blockquote
   cite, cite, code, del datetime, em, i, q cite, s, strike, strong; everything else removed,
   its text kept), `rel="nofollow ugc"` added to links (wp_rel_ugc), tags balanced; agent cut
   to 254 chars; parent reset to 0 unless the parent is approved or unapproved.
10. Duplicate (same post, parent, author, email when given, content; not trashed):
    "Duplicate comment detected; it looks as though you’ve already said that!" (409).
11. Flood (wp_check_comment_flood, not for moderators): the newest comment in the last hour
    from the same IP **or** the same email, less than 15 s before now →
    "You are posting comments too quickly. Slow down." (429).
12. Approval (wp_check_comment_data): signed-in post author or moderator → 1. Otherwise
    check_comment: `comment_moderation = 1` → 0; number of links (anchors after
    `make_clickable`, so bare URLs count) ≥ `comment_max_links` (2) → 0; any
    `moderation_keys` line found (case-insensitive) in name, email, URL, content, IP or agent
    → 0; `comment_previously_approved = 1` → 1 only if this author name + email already has an
    approved comment (or, when a user has that email, that user has one), else 0; then
    wp_check_comment_disallowed_list: any `disallowed_keys` line in those fields (or the
    content without tags) → `trash` (EMPTY_TRASH_DAYS is 30) instead.
13. Insert with IP (REMOTE_ADDR), agent, `comment_date` (site time) and `comment_date_gmt`,
    karma 0, type `comment`, `user_id` 0 for visitors; if approved, `wp_posts.comment_count`
    = approved comments of the post (type ≠ `note`).
14. Cookies when the box is ticked: `comment_author_…`, `_email_…`, `_url_…` for a year;
    unticked: cleared. Redirect to the post `#comment-ID`, plus `unapproved=ID&moderation-hash=`
    for a held comment so its writer sees the preview.

Display: wp-includes/blocks/comments*.php, comment-template.php (threading walker); comment
text through make_clickable, wptexturize, convert_smilies, wpautop.

## What the database shows
Submitted on post 39 (`Test 03 post with media`) on 2026-12-08:
- "Test 07 Visitor", `test07@example.com`, url `example.com`, content with `<b>`, `<script>`
  and a link → row 45: url `http://example.com`, IP `192.168.160.1`, agent from the header,
  content `Test 07 first comment <b>bold</b> x <a href="http://a.example" rel="nofollow ugc">a</a>`,
  `comment_approved = 0` (new author, `comment_previously_approved` on), type `comment`,
  user_id 0, karma 0; `comment_count` of 39 unchanged; no commentmeta. Redirect carried
  `unapproved=45&moderation-hash=…`; cookies cleared (box not ticked).
- The same visitor again within 1 s: 429 "You are posting comments too quickly." Jane Doe
  (other email, same IP) also 429: the flood check is by IP or email.
- Jane Doe (`jane@example.org`, has approved comments) 16 s later → row 47 approved 1,
  `comment_count` of 39 → 1.
- Reply to 45 (unapproved): 403 "Sorry, replies to unapproved comments are not allowed."
- Empty name/email: "Please fill the required fields."; email `bad`: "Please enter a valid
  email address."; empty text: "Please type your comment text."; page 2 (comments closed):
  403 "Sorry, comments are closed for this item."; private post 26 and protected post 33:
  200 with an empty page and no row.

## Anti-patterns
- Refusals for private, trashed or protected posts are a blank page: ours says "Sorry,
  comments are not allowed for this item." (private/trashed/draft/missing) and "This post is
  password protected." (wrong or missing post password).
- Errors on a separate page that loses what was typed: ours shows the message in the form.
- The "held" preview depends on a URL hash or cookies: ours keeps the writer's own held
  comments in `localStorage` and shows them in place.

## What Vantage already does
- Action `rate_limit` per client address and per session: the IP half of the flood rule.
- `html::sanitize(text, policy)` with an allow-list: the kses step.
- `fail("…")` messages reach the page whole; `atomic: true` for the insert plus the count.
- The new approved comment reaches every open page through the `comments` entity.

## Not possible in Vantage today (FEEDBACK text F2 in questions.md)
- An action body can't read the caller's IP address (or request headers). So
  `comment_author_IP` is stored as `''`, the flood rule's IP half is the action's
  `rate_limit` instead, and `moderation_keys` / `disallowed_keys` are not matched against an
  IP. The user agent comes from the page (`navigator.userAgent`), as WordPress's comes from a
  header the browser sends.

## Our design
- Action `site_comment_submit(post_id, parent, author, email, url, comment, user_agent,
  post_password)` (script, `atomic: true`, `site` API,
  `rate_limit: { per_second: 0.0667, burst: 2 }`), steps 1–13 above in that order with the
  messages above (without the "Error: " prefix and HTML), with our two clearer refusals, and:
  - flood: the newest comment with this email in the last hour, compared by
    `comment_date_gmt` with `now()`: < 15 s → refuse;
  - author name cleaning: strip tags, collapse whitespace, trim, then `&`, `<`, `>`, `"`,
    `'` as entities (`_wp_specialchars`);
  - URL: strip tags, trim, add `http://` when there is no scheme, drop it when the scheme is
    not http/https;
  - content: `html::sanitize(content, #{ tags: [a, abbr, acronym, b, blockquote, cite, code,
    del, em, i, q, s, strike, strong], attributes: [href, title, cite, datetime] })`, then
    `rel="nofollow ugc"` added to every `<a ` (helper `wp::rel_ugc`);
  - link count: anchors plus bare `http(s)://`, `www.` and email addresses in the text;
  - comment_date = site time from `gmt_offset` (`wp::modified_now` pattern; `timezone_string`
    is not resolved yet, as in chunk 01);
  - comment_count recount on approve (helper `wp::recount_comments(post_id)`, shared with
    chunk 04).
  - Returns `#{ id, status: "approved" | "held", comment: #{ id, comment_post_ID,
    comment_parent, comment_author, comment_author_url, comment_date, comment_content } }`.
    `trash` (blocklist) answers `held` too, so a blocked writer learns nothing.
  - Helpers in `lib/comments.rhai` (pure, shared with chunk 04): `is_email`, `count_links`,
    `matches_any_key(lines, fields)`, `clean_author`, `clean_url`, `rel_ugc`.
- SPA: `CommentsSection` (`comments.where({comment_post_ID})` sorted by date asc, threaded in
  the page from `comment_parent` — the server sends the post's comments in order and the page
  nests them; a post has at most `comments_per_page` per page when paging is on),
  `CommentItem`, `CommentForm`. Comment text rendered with wpautop, make_clickable (links get
  `rel="nofollow ugc"`), wptexturize and DOMPurify. "Remember me" in `localStorage`
  (`comment_author`, `comment_author_email`, `comment_author_url`) when the box is ticked,
  cleared when not. Held comments the visitor wrote kept in `localStorage` per post id and
  shown with the moderation note until the entity returns them (approved) or 30 days pass.
- No signed-in commenting on the site (no sign-in there, Answered A3): every comment is a
  guest comment, `user_id` 0.

## Scenario
`tests/scenarios/site.yaml#comment-*` covers every rule above that the action decides.
