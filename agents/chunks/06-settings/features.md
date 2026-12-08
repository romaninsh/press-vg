# 06 Settings: features

Studied 2026-12-08 on WordPress 7.1.5. Scenarios in `tests/scenarios/settings.yaml`, fixture
`tests/fixtures/settings.json`. Connectors left out (Around the request).

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Settings menu and access (administrators only) | Settings menu | options.php manage_options | | done | settings.yaml (not-admin) | settings-common.md |
| Save path: one action per screen, sanitise all, unticked = '', "Settings saved." | options.php | options.php, update_option, sanitize_option | wp_options | done | settings.yaml | settings-common.md |
| General: Site Title, Tagline | options-general.php | sanitize_option blogname | blogname, blogdescription | done | settings.yaml#general | settings-general.md |
| General: WordPress Address, Site Address | options-general.php | sanitize_option siteurl/home, update_home_siteurl | siteurl, home, rewrite_rules | done | settings.yaml#general | settings-general.md |
| General: Administration Email Address (applied at once) | options-general.php | update_option_new_admin_email | admin_email, new_admin_email, adminhash | done | settings.yaml#general | settings-general.md, Q-A1 |
| General: Membership, New User Default Role | options-general.php | sanitize_option | users_can_register, default_role | done | settings.yaml#general | settings-general.md |
| General: Timezone (city or UTC offset), effective offset | options-general.php | options.php:282-304 | timezone_string, gmt_offset | done | settings.yaml#general | settings-general.md |
| General: Date Format, Time Format (presets, custom, preview) | options-general.php | options.php:268-280 | date_format, time_format | done | settings.yaml#general | settings-general.md |
| General: Week Starts On | options-general.php | absint | start_of_week | done | settings.yaml#general | settings-general.md |
| General: Site Icon | options-general.php | site icon cropper | site_icon | done | media.yaml#site-icon | settings-general.md; built with chunk 03 (03 questions.md I12: no 512×512 crop) |
| General: Site Language | options-general.php | WPLANG, language packs | WPLANG | postponed | | settings-general.md, Q-A3 (English only) |
| Fix: local times from the effective offset (named zones) | | wp_timezone_override_offset | | done | | settings-general.md (change to chunk 01's wp::modified_now) |
| Writing: Default Post Category | options-writing.php | absint | default_category | done | settings.yaml#writing | settings-writing.md |
| Writing: Default Post Format | options-writing.php | | default_post_format | postponed | | settings-writing.md (post formats out) |
| Writing: Post via email | options-writing.php | wp-mail.php | mailserver_* , default_email_category | postponed | | settings-writing.md (Around the request) |
| Writing: Update Services | options-writing.php | generic_ping | ping_sites | postponed | | settings-writing.md (pings out) |
| Reading: homepage displays posts or a static page; Homepage, Posts page | options-reading.php | sanitize_option, update_home_siteurl | show_on_front, page_on_front, page_for_posts | done | settings.yaml#reading | settings-reading.md |
| Reading: posts per page, feed items, full text or excerpt | options-reading.php | sanitize_option | posts_per_page, posts_per_rss, rss_use_excerpt | done | settings.yaml#reading | settings-reading.md |
| Reading: Search engine visibility | options-reading.php | sanitize_option blog_public | blog_public | done | settings.yaml#reading | settings-reading.md (chunk 07 adds noindex) |
| Reading: same-page and privacy-page warnings | options-reading.php | | | done | settings.yaml#reading | settings-reading.md |
| Discussion: default post settings (pingback flag, pings, comments) | options-discussion.php | sanitize_option | default_* | done | settings.yaml#discussion | settings-discussion.md |
| Discussion: other comment settings, threading, pagination, order | options-discussion.php | | comment options | done | settings.yaml#discussion | settings-discussion.md |
| Discussion: Email me whenever (stored only) | options-discussion.php | | comments_notify, moderation_notify | done | settings.yaml#discussion | settings-discussion.md |
| Discussion: Anyone posts a note | options-discussion.php | | wp_notes_notify | postponed | | settings-discussion.md (no block editor notes) |
| Discussion: Before a comment appears, moderation links, moderation and disallowed keys | options-discussion.php | sanitize_option keys | comment_moderation, comment_previously_approved, comment_max_links, moderation_keys, disallowed_keys | done | settings.yaml#discussion | settings-discussion.md |
| Discussion: Show Avatars | options-discussion.php | | show_avatars | done | settings.yaml#discussion | settings-discussion.md |
| Discussion: Maximum Rating, Default Avatar | options-discussion.php | get_avatar | avatar_rating, avatar_default | postponed | | settings-discussion.md (no Gravatar) |
| Media: image sizes, crop, year/month folders | options-media.php | absint | thumbnail_*, medium_*, large_*, uploads_use_yearmonth_folders | done | settings.yaml#media | settings-media.md |
| Permalinks: common structures, custom structure with tags | options-permalink.php | set_permalink_structure, sanitize_option | permalink_structure, rewrite_rules | done | settings.yaml#permalinks | settings-permalinks.md |
| Permalinks: category base, tag base | options-permalink.php | set_category_base, set_tag_base | category_base, tag_base | done | settings.yaml#permalinks | settings-permalinks.md |
| Permalinks: .htaccess rules to paste | options-permalink.php | save_mod_rewrite_rules | | postponed | | settings-permalinks.md; proposed `won't` (the copy serves no PHP and never writes the original's files): Q-A6 |
| Privacy: select the privacy policy page | options-privacy.php | set-privacy-page | wp_page_for_privacy_policy | done | settings.yaml#privacy | settings-privacy.md |
| Privacy: create a privacy policy page (our starter text) | options-privacy.php | create-privacy-page | wp_posts, wp_page_for_privacy_policy | done | settings.yaml#privacy | settings-privacy.md |
| Privacy: missing / trashed page notices | options-privacy.php | | | done | | settings-privacy.md |
| Privacy: Policy Guide tab | options-privacy.php?tab=policyguide | WP_Privacy_Policy_Content | | postponed | | settings-privacy.md |
| Desktop: options page | desktop | | wp_options | done | | page/options.yaml exists |
