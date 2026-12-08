# Scheduled posts published when due

## What the user sees
A post saved with a future date shows "Scheduled" in the list. When its time comes it becomes
"Published" without anyone saving it, and appears on the public site.

## What the original's code does
- Saving a `future` post fires `future_post` → `_future_post_hook` (post.php 8213): a
  single cron event `publish_future_post` at `post_date_gmt`, stored in the `cron` option.
- WP-Cron runs on page loads (or a real cron hitting `wp-cron.php`). The event calls
  `check_and_publish_future_post` (5482): only a `future` post; if its GMT date is still ahead,
  reschedules and stops; else `wp_publish_post`.
- `wp_publish_post` (5404): gives a post with no category the default category (the
  `default_category` option); sets `post_status = 'publish'` **only** (no `post_modified`
  change, no slug change); then the publish transition: guid filled if empty
  (`_transition_post_status`), term counts recounted, `_pingme`/`_encloseme` added (pings are
  out of scope).

## What the database shows
Post 51 (future, 2027-03-05 09:30) published with `wp_publish_post`: only `post_status` changed
to `publish`; `post_modified` stayed `2026-12-08 02:55:02`; counts of its terms went up; meta
`_pingme`, `_encloseme` added (not by us).

## Anti-patterns
- A schedule kept as a copy in the `cron` option, which goes stale when the post is edited
  (WordPress clears and re-adds it on every transition) and only runs when someone visits the
  site. Ours watches the posts themselves: a post is due when its row says so. We don't write
  the `cron` option. If WordPress's own cron also runs on the shared database it finds the post
  already published and does nothing (`check_and_publish_future_post` checks the status).

## What Vantage already does
- A workflow (`workflow/<name>.yaml`) runs a row action for every record entering a set, on
  the desktop (profile `local: true`) and on the server (`vantage-server workflows …`); the
  action's write takes the record out of the set. Nothing else to build.

## Our design
- `workflow/publish_scheduled.yaml`:
  ```yaml
  source: post
  where: 'table.where("post_type", "post").where("post_status", "future").where("post_date_gmt", "<=", wp_now_gmt_text)'
  action: post_publish_due
  run_as: { user_id: 0, user_login: scheduler, display_name: Scheduler, role: administrator }
  poll: 60s
  ```
  where `wp_now_gmt_text` stands for `now().format("%Y-%m-%d %H:%M:%S")` written inline
  (dates are text: notes/save-rules.md). The implementer checks that the `where` is evaluated
  on every poll (so `now()` moves); if it is evaluated once at start, use instead a query table
  `admin_post_due` (`post_status = 'future' AND post_date_gmt <= UTC_TIMESTAMP()`) as the
  source and give the action `table: admin_post_due`.
  Pages (chunk 02) add `post_type` `page` to the same workflow.
- Action `post_publish_due` (`action/post_publish_due.yaml`), `kind: script`, `table: post`,
  `atomic: true`, `label: Publish scheduled post`, `when: 'row.post_status == "future"'`.
  Body (idempotent): re-read the row; not `future` → return `#{ published: false }`; GMT date
  still ahead → return `#{ published: false }` (can't happen through the workflow); no
  category → the default category; patch `post_status = "publish"` only (no `post_modified`,
  no slug, no `_edit_last`: `wp::write_post` is not used, as WordPress doesn't use
  `wp_update_post` here); guid if empty; recount the post's terms. Returns
  `#{ published: true }`.
- Desktop: the workflow is listed under Services; the action is a row action on
  `page/posts.yaml` ("Publish scheduled post").

## Scenario
tests/scenarios/posts-schedule.yaml, scenario `publish-due`: before the time nothing changes;
after the clock passes the GMT date the workflow publishes the post, its terms count it,
`post_modified` is unchanged; a post with no category gets the default one; a draft with a past
date is never touched.
