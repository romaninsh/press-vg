# Site identity: title, tagline, logo, icon

## What the user sees
WordPress 7.1 spreads these over three places: Settings > General (Site Title, Tagline, Site
Icon with "Choose a Site Icon" / "Change Site Icon" / "Remove Site Icon" and a browser-tab and
phone preview), and the Site Editor's Site Logo block / Styles (logo). The classic Customizer's
"Site Identity" panel gathered them; block themes don't have it.

Ours, `/appearance/identity` (Appearance > Site identity), one form like the Customizer panel:
- **Site Title** and **Tagline** text fields, with "In a few words, explain what this site is
  about." under the tagline.
- **Logo**: the current logo image (medium size) or "No logo selected"; buttons
  **Select logo** / **Change logo** (opens chunk 03's media picker, images only) and
  **Remove**. A note: "Twenty Twenty-Five's default header shows the site title, not the logo;
  the logo appears where a Site Logo block is used."
- **Site Icon**: preview as a browser tab (16 px with the site title) and an app icon; text
  "The Site Icon is what you see in browser tabs, bookmark bars, and within the WordPress
  mobile apps. It should be square and at least 512 by 512 pixels." (our wording may differ);
  **Choose a Site Icon** / **Change Site Icon** / **Remove Site Icon**.
- **Save Changes** → notice "Settings saved." (Logo and icon are saved with the form.)
- Settings > General (chunk 06) keeps its own Title, Tagline and Site Icon fields; both screens
  call the same actions.

## What the original's code does
- `blogname`, `blogdescription`: `options.php` → `update_option` → `sanitize_option`:
  invalid UTF-8 stripped, then `esc_html` (`&` → `&amp;` unless already an entity, `<` `>`
  `"` `'` → `&lt;` `&gt;` `&quot;` `&#039;`). Stored escaped.
- `site_icon`: `sanitize_option` → `absint`. `js/site-icon.js`: an image exactly 512×512 is
  used as is; any other is cropped to a square in the media modal, which creates a new cropped
  attachment (context `site-icon`); Remove sets the field to `false` → `0`.
- `site_logo` (REST setting registered by `blocks/site-logo.php`): `update_option('site_logo',
  id)`; setting it to null deletes the option, and `_delete_custom_logo_on_remove_site_logo`
  then removes the `custom_logo` theme mod; setting the theme mod `custom_logo` syncs
  `site_logo` (`_sync_custom_logo_to_site_logo`).
- Rendering: site title block = `blogname`; tagline block = `blogdescription`;
  `wp_site_icon()` prints `<link rel="icon">` (32, 192), `apple-touch-icon` (180),
  `msapplication-TileImage` (270) from the icon's sizes, the full image when a size is missing.

## What the database shows
`blogname` "demo", `blogdescription` "" , `site_icon` "0" (autoload `on`), no `site_logo`
row, `theme_mods_twentytwentyfive` `a:1:{s:18:"custom_css_post_id";i:-1;}`. Through the REST
settings route: `site_logo` = 40 inserted a row `site_logo` = `40`, autoload `auto`; null
deleted the row; the theme mods were untouched (no `custom_logo` key). `site_icon` = 40 then
null deleted the `site_icon` row; WordPress's General form instead stores `0`. (We put
`site_icon` back to `0`; the row was re-created with autoload `auto`.)

## Anti-patterns
- Three screens for one site identity: ours gathers them in one form and keeps General's
  fields too (both call the same actions, one rule).
- Cropping that silently creates extra attachments: ours asks for a square image instead
  (Vantage can't crop; FEEDBACK.md only if the user asks for cropping later).

## What Vantage already does
- The media picker is chunk 03's; upserting option rows from an action; nothing new.

## Our design
- **`wp::esc_html(s)`** in `lib/wp.rhai`: WordPress's `esc_html` for option text (`&` not
  followed by an entity → `&amp;`; `<` `>` `"` `'` → `&lt;` `&gt;` `&quot;` `&#039;`). Chunk 06
  uses it for the same options.
- **`wp::set_option(db, name, value)`**: patch the row when it exists, else insert with
  `autoload "auto"`; **`wp::delete_option(db, name)`**.
- **Action `site_identity_save`** (`action/site_identity_save.yaml`, `kind: script`,
  `atomic: true`, label "Save Changes", params `blogname: string`, `blogdescription: string`,
  `site_logo: int` (0 = none), `site_icon: int` (0 = none); returns `#{ saved: bool }`):
  - administrators only (`manage_options`; until 05 = role administrator);
  - `blogname`, `blogdescription`: trimmed, `wp::esc_html`, `wp::set_option` (only when
    changed);
  - `site_logo`: > 0 → must be an `attachment` with `post_mime_type` starting `image/`, else
    `fail("The logo must be an image from the Media Library.")`; `wp::set_option("site_logo",
    id)`. 0 → `wp::delete_option("site_logo")` and, when `theme_mods_<stylesheet>` holds a
    `custom_logo` key, remove that key (re-serialize with `php::serialize`);
  - `site_icon`: > 0 → an image attachment whose `_wp_attachment_metadata` width equals its
    height, else `fail("The Site Icon must be a square image. Choose or upload a square image,
    at least 512 by 512 pixels.")`; `wp::set_option("site_icon", id)`. 0 →
    `wp::set_option("site_icon", "0")` (as General does).
- **API**: `admin_site` (01's query table) gets `blogdescription`, `site_logo`, `site_icon`
  (and chunk 06's fields); the screen shows the images through chunk 03's media routes.
- **Contract for chunk 07**: the site's head uses `site_icon` (the full image, or the 32/192/
  180/270 sizes when the metadata has them) and the header shows `blogname`; the logo is shown
  only where TT5 uses a Site Logo block (none in the default header).

## How it is checked
- Scenario `tests/scenarios/11-appearance.yaml`, scenario `identity`: escaped title, logo set
  and removed (option row gone, `custom_logo` mod removed), icon set and removed (`0`), a
  non-square icon refused, an editor refused.
- Live: save in ours, open `http://localhost:8080/`: the title in the header and the tab icon
  match; `/wp-admin/options-general.php` shows the same values.
