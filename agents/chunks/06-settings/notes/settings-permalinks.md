# Permalink Settings

## What the user sees
`/wp-admin/options-permalink.php`, "Permalink Settings": an introduction with a link to the
available tags; **Common Settings** radios with a sample URL each:

| label | `selection` value | sample |
|---|---|---|
| Plain | '' | `http://localhost:8080/?p=123` |
| Day and name | `/%year%/%monthnum%/%day%/%postname%/` | `/2026/12/08/sample-post/` |
| Month and name | `/%year%/%monthnum%/%postname%/` | `/2026/12/sample-post/` |
| Numeric | `/archives/%post_id%` | `/archives/123` |
| Post name | `/%postname%/` | `/sample-post/` |
| Custom Structure | `custom` + text `permalink_structure` after the site URL, with tag buttons `%year%` `%monthnum%` `%day%` `%hour%` `%minute%` `%second%` `%post_id%` `%postname%` `%category%` `%author%` | |

**Optional**: "Category base" (`category_base`) and "Tag base" (`tag_base`), "If you leave these
blank the defaults will be used." (`category`, `tag`). Save Changes -> "Permalink structure
updated." On Apache without a writable `.htaccess`, the rules to paste are shown.

## What the original's code does
- `wp-admin/options-permalink.php:101-147` (posts to itself, not `options.php`):
  - structure = `selection` unless `custom`, then the text;
  - non-empty: `#` removed, a leading `/` added, repeated `/` collapsed; prefixed with
    `/index.php` when the server has no URL rewriting (not here: Apache, `got_url_rewrite`), or
    `/blog` on a multisite main site (not here);
  - `sanitize_option('permalink_structure')`: `sanitize_url` then `http://` removed; a
    non-empty value without a `%tag%` refuses: "A structure tag is required when using custom
    permalinks. Learn more" (the old value is kept);
  - `WP_Rewrite::set_permalink_structure` writes the option when different;
  - category / tag base: non-empty -> `#` removed, leading `/`, `/` collapsed (`topics/` ->
    `/topics/`), `sanitize_option` (`sanitize_url`, `http://` removed), written when different.
- Side effect: `flush_rewrite_rules()` (`class-wp-rewrite.php:flush_rules`): `rewrite_rules`
  rebuilt (refreshed on `wp_loaded`), and `.htaccess` rewritten (hard flush) when writable.
- Readers: every link WordPress prints (`get_permalink`, term and author links), the public
  site (chunk 07, Q8: plain, day and name, month and name, numeric, post name and custom).

## What the database shows
Saved "Post name" with category base `topics/` (2026-12-08): `permalink_structure`
`/%postname%/`, `category_base` `/topics/`, `tag_base` '' unchanged, `rewrite_rules` `''`
right after the save, rebuilt by WordPress on the next page view (8,484 bytes, 94 rules);
`/?p=71` then redirected to `/test05-reassigned-post/`. Put back to Plain and empty bases
(`rewrite_rules` rebuilt by WordPress). `.htaccess` (261 bytes, standard WordPress block)
exists in the reference install and wasn't changed.

## Anti-patterns
- None. (WordPress writing its own `.htaccess` is the original's server; the copy serves its
  own routes and never touches the original's files.)

## What Vantage already does
- Form; nothing to build. Routing on the public site is chunk 07's.

## Our design
- `admin_settings` / `admin_site` columns: `permalink_structure`, `category_base`, `tag_base`,
  `home` (for the samples).
- **Action `settings_permalink_save`**, params `selection` (one of the five values or
  `custom`), `permalink_structure` (custom text), `category_base`, `tag_base`. Body: common
  check; structure as WordPress builds it (above, no `/index.php` or `/blog` prefixes); a
  non-empty structure without `%…%` refuses "A structure tag is required when using custom
  permalinks."; unknown tags are allowed (WordPress allows them); bases normalised; each
  written only when different; when any of the three changed:
  `wp_options::clear_rewrite_rules` (WordPress rebuilds its rules on its next request; the
  reference install's `.htaccess` already routes everything to `index.php`). Returns
  `#{ saved, permalink_structure }`; the screen shows "Permalink structure updated.".
- **Web screen `/settings/permalinks`**: as WordPress; sample URLs from `home` and today's
  date; the custom field filled with the chosen preset; tag buttons insert/remove the tag at
  the cursor (WordPress toggles them); the Optional section with `topics` example. No
  `.htaccess` block (the copy doesn't serve PHP).

## How it is checked
Scenario `tests/scenarios/settings.yaml`, scenario `permalinks` (Post name preset; custom
`blog/%postname%` -> `/blog/%postname%`; `topics/` -> `/topics/`; `rewrite_rules` cleared;
unchanged save writes nothing) with what-if `custom-without-tag`. After the first real save:
open a post in the reference WordPress by its new pretty URL.
