# Bulk Edit (Posts list)

## What the user sees
`edit.php`: tick posts, Bulk actions "Edit", "Apply". A panel opens above the rows,
heading "Bulk Edit":
- left: the chosen titles, each with a remove (×) button;
- middle: "Categories" checklist and "Tags" textarea. A category ticked on every chosen post
  shows ticked, on some of them shows indeterminate ("Some selected posts have this category"),
  on none unticked;
- right: "Author" (— No Change — and the authors), "Comments" (— No Change — / Allow / Do
  not allow), "Pings" (same), "Status" (— No Change — / Published / Scheduled / Private /
  Pending Review / Draft), "Sticky" (— No Change — / Sticky / Not Sticky), ("Format" is left
  out: post formats are not in scope);
- "Update", "Cancel". Afterwards the notice "N posts updated." and, when some were locked,
  "N posts not updated, somebody is editing them." (locks: chunk 08).

## What the original's code does
`wp-admin/includes/post.php:bulk_edit_posts` (514):
- "— No Change —" (`-1` or `''`) fields are dropped.
- Categories: for each post, the new set = (the post's categories that are still
  indeterminate) ∪ (the ticked ones). A category the user unticked is removed; untouched
  indeterminate ones stay where they are. If nothing at all is ticked the categories are left
  alone (`post_category` empty → unset). Observed: posts 49 and 51 (Uncategorized / News) bulk
  edited with only Technology ticked and no indeterminate list → both end with Technology only.
- Tags are **added** to each post's existing tags, never removed.
- Author, comments, pings, status apply to each post; Status Published on a draft or scheduled
  post sets `post_date` = now and clears the GMT so it is recomputed (line 711).
- Sticky: Sticky → `stick_post`, Not Sticky → `unstick_post`.
- `_edit_last` per post. Posts the user may not edit, or locked, are skipped and counted.
- Each post goes through `wp_update_post`, so slugs, dates, counts follow the save rules.

## What the database shows
Posts 49 and 51 (questions.md "Test records"): categories replaced by the ticked set, tag
`bulk-tag` created once and added to both (count 1: 51 is scheduled and only published posts
count), `comment_status closed` on both, `ping_status` unchanged,
`post_modified` moved, `sticky_posts` gained 51, `_edit_last` set.

## Anti-patterns
- None. One action for the whole set instead of one request per post is already what
  WordPress does server-side.

## What Vantage already does
- `atomic: true`: all chosen posts change together or none (WordPress updates them one by one
  and stops half-way on an error; ours is better and needs nothing built).

## Our design
- Action `post_bulk_edit` (`action/post_bulk_edit.yaml`), `kind: script`, `atomic: true`,
  `label: Bulk Edit`. params: `ids` (comma post ids), `category_ids` (comma tt ids ticked),
  `indeterminate_category_ids` (comma tt ids still indeterminate), `tags` (comma names to add),
  `post_author` (string: `""` = no change, else an id), `comment_status` (`""`, `open`,
  `closed`), `ping_status` (same), `post_status` (`""`, `publish`, `future`, `private`,
  `pending`, `draft`), `sticky` (`""`, `sticky`, `unsticky`). Returns `#{ updated, skipped }`
  (ints). Every "no change" value may be `""` or `"-1"` (WordPress's own value, used by chunk
  02's scenarios), and a param left out means no change. Chunk 02 adds `post_parent` and
  `page_template`.
  Body: `can_edit_posts`; `ids` empty → `fail("Please select at least one item to perform this action on.")`
  (the list's wording); for each id: skip (count `skipped`) when missing, not type `post`, or
  in the Trash; categories: when `category_ids` is not empty, new set = (post's tt ids ∩
  indeterminate) ∪ ticked; tags: existing names + new names; `post_status publish` on a stored
  draft/future post → `date_set: true` with `date = now_local` and the GMT recomputed; then
  `wp::write_post(..., ctx.user_id = session.user_id)`; sticky per the select.
- `api/admin.yaml`: `post_bulk_edit` in `actions:`.
- Desktop: toolbar entry "Bulk Edit" on `page/posts.yaml` (its form takes the ids).
- Web: the panel in `PostList.tsx`, replacing "Bulk Edit is not built yet." The client computes
  the ticked / indeterminate sets from the chosen rows' `category_ids`.

## Scenario
tests/scenarios/posts.yaml, scenario `bulk-edit` (categories with indeterminate kept, tags
added, comments closed, publish a draft gets a date, sticky, trashed post skipped).
