# Press: tests

There are three kinds of test:

- **Scenario tests** (`tests/scenarios/*.yaml`) run actions and workflows on in-memory copies
  of the fixtures in `tests/fixtures/`, never on live data.
- **Access tests** (`tests/access/*.yaml`) sign in as each seed user through the real
  `sign_in` and check what each role may read and write, with every write reverted.
- **Web unit tests** (Vitest) cover the admin and site frontends' pure functions.

The latest full run was green: 300 scenario steps in 17 files, and 20 access cases.

## Totals

| what | count |
|---|---:|
| Scenario files | 17 |
| Scenarios (keys under `scenarios:`, what-ifs included) | 226 |
| Scenario steps | 300 |
| Access test files (plus `identities.yaml`) | 4 (+1) |
| Access cases declared | 16 |
| Access cases run (`as: "*"` runs once per identity: 5) | 20 |
| Web unit test files | 6 (admin 3, site 3) |
| Web unit tests (`it(`) | 48 (admin 22, site 26) |

## Scenario tests

Each table lists the file's scenarios in file order. The label is a short name for what the
scenario checks.

### `08-cleanup.yaml` (fixture `08-revisions`): 4 scenarios, 4 steps

| scenario | label | steps |
|---|---|---:|
| `purge` | purge | 1 |
| `purge-skips-others` | purge-guard | 1 |
| `auto-drafts` | auto-drafts | 1 |
| `trash` | trash-30-days | 1 |

### `08-revisions.yaml` (fixture `08-revisions`): 18 scenarios, 29 steps

| scenario | label | steps |
|---|---|---:|
| `saving` | revision-on-save | 2 |
| `save-actions` | actions-revision | 4 |
| `quick-edit-locked` | lock-refusal | 1 |
| `bulk-edit-skips-locked` | lock-skip | 1 |
| `whitespace-only` | normalize | 1 |
| `auto-draft-skipped` | auto-draft | 1 |
| `page-revisioned` | page-revision | 1 |
| `attachment-not-revisioned` | attachment | 1 |
| `limit` | limit | 1 |
| `restore` | restore | 1 |
| `restore-locked` | restore-lock | 1 |
| `restore-bad-id` | bad-id | 1 |
| `autosave` | autosave | 3 |
| `autosave-trashed` | trashed | 1 |
| `autosave-own-draft` | own-draft | 1 |
| `lock` | lock | 6 |
| `expired-lock` | expiry | 1 |
| `bulk-trash-skips-locked` | lock-skip | 1 |

### `09-menus.yaml` (fixture `09-menus`): 11 scenarios, 12 steps

| scenario | label | steps |
|---|---|---:|
| `save` | markup | 2 |
| `escaping` | escaping | 1 |
| `missing-label` | validation | 1 |
| `missing-target` | validation | 1 |
| `too-deep` | depth | 1 |
| `empty-menu` | empty | 1 |
| `keep-unknown` | round-trip | 1 |
| `create` | create | 1 |
| `rename` | rename | 1 |
| `delete` | delete | 1 |
| `delete-not-a-menu` | guard | 1 |

### `10-dashboard.yaml` (fixture `10-dashboard`): 6 scenarios, 11 steps

| scenario | label | steps |
|---|---|---:|
| `welcome` | welcome | 3 |
| `welcome-editor-refused` | permission | 1 |
| `hide` | hide | 2 |
| `hide-unknown-box` | validation | 1 |
| `collapse` | collapse | 2 |
| `order` | order | 2 |

### `11-appearance.yaml` (fixture `11-appearance`): 8 scenarios, 10 steps

| scenario | label | steps |
|---|---|---:|
| `apply` | apply-style | 2 |
| `apply-unknown` | validation | 1 |
| `apply-editor-refused` | permission | 1 |
| `create-styles-post` | create-post | 1 |
| `identity` | identity | 2 |
| `icon-not-square` | icon-square | 1 |
| `logo-not-image` | logo-type | 1 |
| `identity-editor-refused` | permission | 1 |

### `comments.yaml` (fixture `comments`): 19 scenarios, 32 steps

| scenario | label | steps |
|---|---|---:|
| `moderate` | moderation | 8 |
| `spam-from-trash` | spam-trash-meta | 3 |
| `delete-not-in-trash` | delete-trashes | 1 |
| `empty-spam` | empty | 1 |
| `empty-approved-refused` | empty-guard | 1 |
| `reply` | approve-reply | 1 |
| `reply-on-draft` | draft-guard | 1 |
| `reply-empty` | empty-text | 1 |
| `reply-duplicate` | duplicate | 2 |
| `reply-to-spam` | parent-reset | 1 |
| `edit` | edit | 2 |
| `quick-edit-empty` | empty-text | 1 |
| `parent-self` | parent-rule | 1 |
| `parent-own-reply` | parent-rule | 1 |
| `parent-not-approved` | parent-rule | 1 |
| `edit-trashed-comment` | trash-guard | 1 |
| `spam-from-edit-screen` | no-trash-meta | 1 |
| `post-trashed` | post-trashed | 2 |
| `guard-trashed-post` | post-guard | 2 |

### `media.yaml` (fixture `media`): 26 scenarios, 31 steps

| scenario | label | steps |
|---|---|---:|
| `upload-photo-into-post-month` | upload | 2 |
| `same-name-twice` | unique-name | 1 |
| `name-like-a-size` | size-suffix | 1 |
| `small-png` | sizes | 1 |
| `big-image-scaled` | scaled | 1 |
| `no-imagemagick` | fallback | 1 |
| `pdf-document` | document | 1 |
| `not-really-an-image` | security | 1 |
| `size-mismatch` | size-check | 1 |
| `not-mine` | ownership | 1 |
| `start-checks` | type-check | 1 |
| `too-big` | size-limit | 1 |
| `exe-refused` | type-check | 1 |
| `bad-post` | target-check | 1 |
| `edit-details` | details | 1 |
| `alt-added` | alt | 1 |
| `slug-taken` | slug | 1 |
| `attach-detach` | attach | 2 |
| `attach-to-missing` | target-check | 1 |
| `insert-attaches` | insert | 2 |
| `featured-image` | featured | 2 |
| `featured-not-image` | featured-type | 1 |
| `delete-used-image` | delete | 1 |
| `bulk-with-a-post-id` | delete-guard | 1 |
| `site-icon` | site-icon | 2 |
| `site-icon-not-image` | icon-type | 1 |

### `pages.yaml` (fixture `pages`): 12 scenarios, 17 steps

| scenario | label | steps |
|---|---|---:|
| `trash-front-page` | front-page-reset | 4 |
| `posts-page` | posts-page-reset | 1 |
| `privacy-page` | privacy-reset | 2 |
| `not-a-page-or-post` | type-guard | 1 |
| `attributes` | attributes | 2 |
| `parent-loop` | loop | 1 |
| `parent-self` | loop | 1 |
| `invalid-template` | template | 1 |
| `sibling-slug` | sibling-slug | 1 |
| `quick-edit` | quick-edit | 1 |
| `quick-edit-loop` | loop | 1 |
| `bulk-edit-parent` | bulk-skip | 1 |

### `posts-schedule.yaml` (fixture `posts`): 2 scenarios, 4 steps

| scenario | label | steps |
|---|---|---:|
| `publish-due` | scheduler | 3 |
| `no-category` | default-category | 1 |

### `posts-serialize.yaml` (fixture `posts`): 3 scenarios, 4 steps

| scenario | label | steps |
|---|---|---:|
| `round-trips` | round-trip | 2 |
| `php-object` | object-refused | 1 |
| `wrong-length` | malformed | 1 |

### `posts-terms.yaml` (fixture `posts`): 9 scenarios, 16 steps

| scenario | label | steps |
|---|---|---:|
| `terms` | categories | 6 |
| `duplicate-category` | duplicate | 1 |
| `empty-name` | name-required | 1 |
| `duplicate-tag` | duplicate | 1 |
| `slug-taken` | slug | 1 |
| `parent-loop` | loop | 1 |
| `delete-category` | delete | 2 |
| `delete-default` | default-guard | 1 |
| `tags` | tags | 2 |

### `posts-trash.yaml` (fixture `posts`): 6 scenarios, 11 steps

| scenario | label | steps |
|---|---|---:|
| `trash` | trash-restore | 4 |
| `already-trashed` | idempotent | 1 |
| `trash-draft` | draft | 1 |
| `restore-not-trashed` | guard | 1 |
| `delete` | delete | 3 |
| `delete-published` | guard | 1 |

### `posts.yaml` (fixture `posts`): 13 scenarios, 26 steps

| scenario | label | steps |
|---|---|---:|
| `editor` | editor | 5 |
| `empty-post` | empty | 1 |
| `private-visibility` | visibility | 1 |
| `invalid-date` | date | 1 |
| `time-zone` | time-zone | 3 |
| `quick-edit` | quick-edit | 3 |
| `quick-edit-trashed` | trash-guard | 1 |
| `bulk-edit` | bulk-edit | 2 |
| `bulk-nothing-selected` | empty-selection | 1 |
| `quick-draft` | quick-draft | 1 |
| `quick-draft-empty` | empty | 1 |
| `screen-options` | screen-options | 5 |
| `per-page-out-of-range` | range | 1 |

### `settings.yaml` (fixture `settings`): 24 scenarios, 26 steps

| scenario | label | steps |
|---|---|---:|
| `general` | general | 1 |
| `named-zone` | time-zone | 1 |
| `url-change` | rewrite-rules | 1 |
| `unchanged` | no-op | 1 |
| `bad-email` | email | 1 |
| `bad-url` | url | 1 |
| `bad-timezone` | time-zone | 1 |
| `editor-role-refused` | default-role | 1 |
| `not-admin` | permission | 1 |
| `writing` | writing | 1 |
| `not-a-category` | category | 1 |
| `reading` | reading | 1 |
| `page-without-pages` | front-page | 1 |
| `draft-page-refused` | front-page | 1 |
| `same-pages` | warning | 1 |
| `discussion` | discussion | 1 |
| `bad-depth` | depth | 1 |
| `media` | media | 1 |
| `permalinks` | permalinks | 1 |
| `custom-structure` | normalize | 1 |
| `custom-without-tag` | structure-tag | 1 |
| `unchanged-permalinks` | no-op | 1 |
| `privacy` | privacy | 3 |
| `published-post-refused` | page-type | 1 |

### `site.yaml` (fixture `site`): 28 scenarios, 30 steps

| scenario | label | steps |
|---|---|---:|
| `comment-new-visitor-held` | held | 2 |
| `comment-after-flood-window` | flood | 1 |
| `comment-duplicate` | duplicate | 1 |
| `comment-known-author-approved` | previously-approved | 1 |
| `comment-reply-to-approved` | reply | 1 |
| `comment-reply-to-unapproved` | unapproved-parent | 1 |
| `comment-reply-to-spam-becomes-top-level` | parent-reset | 1 |
| `comment-required-fields` | required | 1 |
| `comment-bad-email` | email | 1 |
| `comment-empty` | empty | 1 |
| `comment-name-too-long` | length | 1 |
| `comment-closed` | closed | 1 |
| `comment-closed-by-age` | closed-by-age | 1 |
| `comment-private-post` | private | 1 |
| `comment-draft-post` | draft | 1 |
| `comment-trashed-post` | trashed | 1 |
| `comment-scheduled-post` | scheduled | 1 |
| `comment-missing-post` | missing | 1 |
| `comment-on-protected-post` | protected | 2 |
| `comment-registration-required` | registration | 1 |
| `comment-moderation-on` | moderation | 1 |
| `comment-too-many-links` | links | 1 |
| `comment-moderation-key` | moderation-key | 1 |
| `comment-disallowed-key` | disallowed-key | 1 |
| `unlock-protected-post` | unlock | 1 |
| `unlock-wrong-password` | wrong-password | 1 |
| `unlock-not-protected` | not-protected | 1 |
| `unlock-private` | private | 1 |

### `users-roles.yaml` (fixture `users`): 9 scenarios, 9 steps

| scenario | label | steps |
|---|---|---:|
| `author-trash` | own-post | 1 |
| `author-trashes-others` | others-post | 1 |
| `mixed-ids` | atomic | 1 |
| `contributor-trashes-published` | published-cap | 1 |
| `contributor-trashes-pending` | own-pending | 1 |
| `editor-trashes-any` | editor | 1 |
| `subscriber-trashes` | subscriber | 1 |
| `contributor-publish-becomes-pending` | submit-for-review | 1 |
| `author-cannot-change-author` | author-change | 1 |

### `users.yaml` (fixture `users`): 28 scenarios, 28 steps

| scenario | label | steps |
|---|---|---:|
| `add-user` | add-user | 1 |
| `duplicate-login` | duplicate | 1 |
| `duplicate-email` | duplicate | 1 |
| `invalid-login` | login | 1 |
| `bad-email` | email | 1 |
| `nicename-taken` | nicename | 1 |
| `default-role` | default-role | 1 |
| `names-escaped` | escaping | 1 |
| `editor-cannot-add` | permission | 1 |
| `edit-user` | edit-user | 1 |
| `empty-nickname` | nickname | 1 |
| `email-taken` | duplicate | 1 |
| `empty-display-name` | display-name | 1 |
| `author-edits-other` | permission | 1 |
| `own-profile` | profile | 1 |
| `subscriber-edits-other` | permission | 1 |
| `change-role` | change-role | 1 |
| `own-role-to-author` | own-role | 1 |
| `remove-own-role` | own-role | 1 |
| `no-role` | no-role | 1 |
| `editor-cannot-promote` | permission | 1 |
| `delete-reassign` | reassign | 1 |
| `delete-self` | self-guard | 1 |
| `no-choice` | choice-required | 1 |
| `reassign-to-self` | reassign-guard | 1 |
| `editor-cannot-delete` | permission | 1 |
| `delete-content` | delete-content | 1 |
| `no-content-user` | no-content | 1 |

## Access tests

The identities (`tests/access/identities.yaml`) are the seed users. Each signs in through the
`sign_in` action with the shared password `demo`: `admin.demo`, `editor.maria`, `author.tom`,
`contributor.leo`, `subscriber.sam`.

### `admin_post.yaml` (app `admin`, table `admin_post`)

| case | identity | expects |
|---|---|---|
| administrators list every post | `admin.demo` | list count 30 |
| editors list every post, private ones included | `editor.maria` | list count 30 |
| authors don't list other people's private posts | `author.tom` | list count 29 |
| contributors don't list other people's private posts | `contributor.leo` | list count 29 |
| subscribers list no posts | `subscriber.sam` | list count 0 |
| an author can't read another person's private post | `author.tom` | private record not visible |

### `admin_settings.yaml` (app `admin`, table `admin_settings`)

| case | identity | expects |
|---|---|---|
| administrators read the settings | `admin.demo` | list count 1 |
| editors read no settings | `editor.maria` | list count 0 |
| subscribers read no settings | `subscriber.sam` | list count 0 |

### `admin_user.yaml` (app `admin`, table `admin_user`)

| case | identity | expects |
|---|---|---|
| administrators list every user | `admin.demo` | list count 6 |
| an author lists only himself | `author.tom` | list count 1 |
| an author can't read another user | `author.tom` | `aisha` not visible |
| an author reads his own row | `author.tom` | `tom` visible |
| a subscriber reads his own row | `subscriber.sam` | `sam` visible |
| the users list is read-only | `admin.demo` | patch refused |

### `sign_in.yaml` (app `admin`, table `admin_site`)

| case | identity | expects |
|---|---|---|
| every role signs in and reads the site row | `*` (all 5 identities) | list count 1 |

16 cases are declared. With `*` expanded to 5 identities, 20 cases run.

## Web unit tests

Vitest, run with `web_run npm test`. The admin tests are under `web/admin/src/lib/`. The site
tests are under `web/site/test/`, not `web/site/src/`, which has no test files.

### `web/admin/src/lib/media.test.ts` (9)

- insertImageHtml: no alignment, no link, medium
- insertImageHtml: left, linked to the media file
- insertImageHtml: center, linked to the attachment page
- insertImageHtml: right, custom URL, full size
- insertImageHtml: with a caption: the [caption] shortcode, align moved out of the class, line breaks as <br />
- other files and galleries: a file link
- other files and galleries: gallery shortcodes
- upload URLs: maps a path to the media route and back
- upload URLs: reads sizes and formats bytes

### `web/admin/src/lib/navmenu.test.ts` (4)

- navmenu: keeps attribute values as raw JSON text in order
- navmenu: parses links, submenus and raw blocks
- navmenu: sends nested items back
- navmenu: moves blocks with their children and keeps depths valid

### `web/admin/src/lib/revisions-dashboard.test.ts` (9)

- wpdate: words time differences as human_time_diff
- wpdate: dates the Activity lines
- wpdate: takes the site's offset, not the browser's zone
- wpdate: trims words
- dashboard layout: uses the default places when nothing is stored
- dashboard layout: moves among visible boxes, skipping ones we don't show
- dashboard layout: drops before a box or at the end
- revisions: normalizes whitespace like normalize_whitespace
- revisions: splits a diff into Removed and Added rows

### `web/site/test/permalinks.test.ts` (9)

- linkTo: plain links
- linkTo: day and name
- linkTo: numeric uses the front and date/
- linkTo: custom with category, bases, static front page
- resolve: query strings under every structure
- resolve: day and name paths
- resolve: post name: pages first, then posts
- resolve: numeric
- resolve: custom structures

### `web/site/test/client-where.test.ts` (1)

- client where: keeps both conditions on the same column when where() is chained

### `web/site/test/lib.test.ts` (16)

- formatDate: PHP letters
- blocks: parses a navigation post
- blocks: empty markup is the page-list fallback
- blocks: strips delimiters, keeps other comments
- content: wpautop
- content: shortcode_unautop
- content: wptexturize
- content: caption
- content: upload URLs and needs
- content: more and nextpage
- content: sanitizes
- content: make_clickable
- comments: threads and flattens past the depth
- comments: titles
- lists: paginate_links numbers
- lists: search terms
