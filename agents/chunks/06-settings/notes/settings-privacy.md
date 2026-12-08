# Privacy Settings (privacy policy page)

## What the user sees
`/wp-admin/options-privacy.php` (`manage_privacy_options` = `manage_options`), heading
"Privacy", tabs Settings / Policy Guide. Settings tab:
- explanatory paragraphs (privacy laws, "If you already have a Privacy Policy page, please
  select it below. If not, please create one.", "After your Privacy Policy page is set, you
  should edit it.");
- when the chosen page exists: "Edit or view your Privacy Policy page content." (preview
  instead of view when it isn't published) and "Need help putting together your new Privacy
  Policy page? Check out the privacy policy guide…";
- "Create a new Privacy Policy page" + **Create** (or "There are no pages." with Create);
- "Change your Privacy Policy page" / "Select a Privacy Policy page": page select ("— Select
  —" `0`, draft and published pages) + **Use This Page**.
Notices: "Privacy Policy page updated successfully." (or "Privacy Policy page setting updated
successfully. Remember to update your menus!" for a published page when the theme supports
menus), "Privacy Policy page removed.", "No Privacy Policy page is currently set." (info),
errors "The currently selected Privacy Policy page does not exist. Please create or select a
new page." and "The currently selected Privacy Policy page is in the Trash. Please create or
select a new Privacy Policy page or restore the current page." (link to the Pages Trash).

## What the original's code does
- `wp-admin/options-privacy.php:50-122`:
  - `set-privacy-page`: `update_option('wp_page_for_privacy_policy', (int) page)` and the
    notices above;
  - `create-privacy-page`: `wp_insert_post` of a `page`, title "Privacy Policy", status
    `draft`, content `WP_Privacy_Policy_Content::get_default_content()` (WordPress's long
    suggested text in block markup), sets the option, opens the editor on it.
- Checks on display: page missing / in the Trash -> the errors above.
- Elsewhere: editing or deleting that page needs `manage_options` (`map_meta_cap`, chunk 05);
  the Pages list labels it "Privacy Policy Page" (chunk 02); Reading warns when it is also the
  front page or posts page.
- Policy Guide tab: suggested policy texts from core and plugins
  (`WP_Privacy_Policy_Content`).

## What the database shows
Read only. `wp_page_for_privacy_policy` = 3, the installer's draft page "Privacy Policy".

## Anti-patterns
- None.

## What Vantage already does
- Form and page select over the `pages` entity (chunk 02): nothing to build.

## Our design
- `admin_settings` / `admin_site` column `wp_page_for_privacy_policy`; `admin_settings`
  also `privacy_page_status` (the page's `post_status`, '' when missing) and
  `privacy_page_title`, for the notices.
- **Action `settings_privacy_set_page`**, param `page_id` (int, 0 = none). Body: common check;
  a non-zero id must be a `page` row with status `draft` or `publish`, else "Invalid page.";
  write the option; return `#{ message }` with the WordPress notice for the case (updated /
  removed / none set; the "update your menus" variant when published).
- **Action `settings_privacy_create_page`**, no params. Body: common check; insert a draft page
  titled "Privacy Policy" through chunk 02's page insert (the shared `lib/wp.rhai` post insert:
  slug, dates, guid as every new page), content: a short starter text of our own (not
  WordPress's suggested policy: we don't copy its text), e.g. headings "Who we are", "What
  personal data we collect and why", "How long we keep your data", "Your rights", each with one
  sentence asking the owner to write it; set `wp_page_for_privacy_policy` to the new id;
  return `#{ id }`; the web app opens `/pages/:id/edit`.
- **Web screen `/settings/privacy`**: Settings content as WordPress (our wording for the
  explanatory paragraphs, same structure), errors from `privacy_page_status`. The Policy Guide
  tab is not built (postponed: it shows WordPress's and plugins' suggested texts).

## How it is checked
Scenario `tests/scenarios/settings.yaml`, scenario `privacy` (set Sample Page; remove; create
a new draft page and the option points at it) with what-if `published-post-refused` (a post,
not a page).
