# 09 Menus (site navigation): features

Decision (chunks.md Q3, answer (b)): a simple editor over the links of the `wp_navigation` post
that Twenty Twenty-Five's header shows, writing the same block markup WordPress's Site Editor
writes, so links added here also show in the reference WordPress. No classic `nav_menu` terms or
`nav_menu_item` posts (TT5 doesn't read them while a `wp_navigation` post exists).

| feature | frontend | backend | database | status | scenario | notes |
|---|---|---|---|---|---|---|
| Appearance > Menus screen: pick a menu, see which one the site header uses | /menus | class-wp-navigation-fallback.php:get_most_recently_published_navigation | wp_posts `wp_navigation` | built | (display) | menus-screen.md |
| Create a menu ("Navigation", "Navigation 2", …) | /menus | REST navigation create → wp_insert_post | wp_posts | built | 09-menus.yaml#create | menus-screen.md |
| Rename a menu | /menus/:id | REST update (title only, slug kept) | wp_posts.post_title | built | 09-menus.yaml#rename | menus-screen.md |
| Delete a menu (for good, with its revisions) | /menus/:id | REST delete force → wp_delete_post | wp_posts | built | 09-menus.yaml#delete | menus-screen.md |
| Add pages, posts, categories, tags as links | /menus/:id, "Add menu items" | block-library.js updateAttributes | post_content | built | 09-menus.yaml#save | navigation-markup.md |
| Add a custom link (URL + link text) | /menus/:id | updateAttributes (`kind: custom`) | post_content | built | 09-menus.yaml#save | navigation-markup.md |
| "All pages" item (the Page List block) and turning it into separate links | /menus/:id | blocks/page-list.php | post_content | built | 09-menus.yaml#save | navigation-markup.md |
| Edit a link: label, URL (custom only), open in new tab | /menus/:id | navigation-link block attributes | post_content | built | 09-menus.yaml#save | navigation-markup.md |
| Order and nest links (submenus), drag and keyboard buttons, up to 5 levels | /menus/:id | navigation-submenu block, maxNestingLevel 5 | post_content | built | 09-menus.yaml#save | navigation-markup.md |
| Remove a link | /menus/:id | none | post_content | built | 09-menus.yaml#save | navigation-markup.md |
| Blocks the editor doesn't know (search, social links, home link, …) kept untouched | /menus/:id | parse_blocks / serialize_blocks | post_content | built | 09-menus.yaml#keep-unknown | navigation-markup.md |
| Links to drafts, trashed or deleted posts flagged in the editor (hidden on the site) | /menus/:id | navigation-link/shared/item-should-render.php | read only | built | (display) | navigation-markup.md |
| Each save writes a revision | /menus/:id | wp_save_post_revision (wp_navigation supports revisions) | wp_posts `revision` | built | 09-menus.yaml#save | navigation-markup.md |
| The public site's header reads the same post (contract for chunk 07) | site header | blocks/navigation.php fallback | read only | built | (display) | header-contract.md |
| Desktop: wp_navigation rows on the existing `post` page | desktop | n/a | n/a | built | (none) | menus-screen.md |
