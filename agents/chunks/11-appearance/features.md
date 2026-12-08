# 11 Appearance: themes, styles, site identity: features

Only as far as the Twenty Twenty-Five look needs (chunks.md Q3). Our public site (07) renders
TT5 only, so there is no theme switching.

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Appearance > Themes: the active theme's card (name, version, author, description) and links to Styles, Menus, Site identity | /appearance/themes | themes.php, wp_prepare_themes_for_js | options `stylesheet`, `template` | built | (display) | themes-screen.md |
| Appearance > Styles: Default and the 8 TT5 style variations as cards with colour and font previews; the active one marked | /appearance/styles | WP_Theme_JSON_Resolver::get_style_variations, REST global-styles variations | wp_posts `wp_global_styles` | built | (display) | style-variations.md |
| Apply a style variation (writes the user global styles post as the Site Editor does) | /appearance/styles | REST global-styles update, prepare_item_for_database | wp_posts.post_content, revision | built | 11-appearance.yaml#apply | style-variations.md |
| Back to Default (reset) | /appearance/styles | Site Editor "Reset" | wp_posts.post_content | built | 11-appearance.yaml#apply | style-variations.md |
| Warn before replacing customisations made in WordPress's Site Editor ("Custom" state) | /appearance/styles | none | read only | built | (display) | style-variations.md |
| Create the user global styles post when missing (with its `wp_theme` term) | /appearance/styles | WP_Theme_JSON_Resolver::get_user_data_from_wp_global_styles | wp_posts, wp_terms, wp_term_taxonomy, wp_term_relationships | built | 11-appearance.yaml#create-styles-post | style-variations.md |
| Site identity: Site Title and Tagline | /appearance/identity | options.php, sanitize_option (esc_html) | options `blogname`, `blogdescription` | built | 11-appearance.yaml#identity | site-identity.md |
| Site identity: Logo (choose from the Media Library, remove) | /appearance/identity | REST settings `site_logo`, blocks/site-logo.php | option `site_logo`, theme mod `custom_logo` | built | 11-appearance.yaml#identity | site-identity.md |
| Site identity: Site Icon (square image, remove) | /appearance/identity (also on Settings > General, chunk 06) | options-general.php, js/site-icon.js | option `site_icon` | built | 11-appearance.yaml#identity | site-identity.md |
| The public site follows the active variation and the site identity (contract for 07) | site | global styles, site-title, site-logo blocks | read only | partly | (display) | style-variations.md; palette, body/heading fonts, text/background colours and the Site Icon applied; per-block styles of a variation (button shapes, duotone, uppercase site title) not |
| Widgets screen | none | widgets.php | sidebars_widgets | won't | | Block themes have no widget areas; left out by the user's answer to chunks.md Q3 |
| Theme switching, installing, the Site Editor, Fonts | none | themes.php, site-editor.php, font-library.php | | won't | | Out of scope per chunks.md "Around the request" (Site Editor, Global Styles editor, Fonts library left out) |
