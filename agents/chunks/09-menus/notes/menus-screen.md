# Appearance > Menus: choose, create, rename and delete menus

## What the user sees
WordPress 7.1 with a block theme has no Appearance > Menus; menus live in the Site Editor
(Appearance > Editor > Navigation: a list of menus, each with Rename / Duplicate / Delete, and
the block list). Our screen keeps the classic place and words, built on the block data:
- Admin menu: **Appearance > Menus** (`/menus`). Title "Menus".
- Top bar: "Select a menu to edit:" dropdown (every `wp_navigation` post that is `publish` or
  `draft`, by title; drafts tagged "(Draft)") and **Select**, or "create a new menu".
  Under it, a line on the menu in use: "This menu appears in your site's header." on the
  header's menu; on another: "Your site's header shows “<title>”. The newest published menu
  is the one the header shows."
- Menu editor (`/menus/:id`): "Menu Name" field, the items (navigation-markup.md), **Save Menu**,
  and the link **Delete Menu**: confirm "You are about to permanently delete this menu.
  'Cancel' to stop, 'OK' to delete." → deleted, back to `/menus`, notice "Menu deleted.".
- **Create a new menu**: "Menu Name" (prefilled "Navigation", or "Navigation 2", "Navigation 3"
  when taken) and **Create Menu** → the new, empty menu opens. Because it is now the newest
  published menu, the header uses it; the notice says so: "Menu created. Your site's header now
  shows this menu."
- With no `wp_navigation` post at all: the screen shows the header's fallback state ("Your
  site's header lists all published pages.") and Create Menu, which starts the menu with the
  "All pages" item, as WordPress's fallback creates it (`<!-- wp:page-list /-->`).

## What the original's code does
- `class-wp-navigation-fallback.php:get_fallback`: the header's Navigation block (no `ref` in
  TT5's `patterns/header.php`) uses the most recently published `wp_navigation`
  (`orderby date DESC`, `post_status publish`, 1); none → convert a classic menu, else
  `create_default_fallback()`: `wp_insert_post` title "Navigation", `post_name navigation`,
  `publish`, content `<!-- wp:page-list /-->`.
- REST `wp/v2/navigation` (`WP_REST_Posts_Controller`): create → `wp_insert_post` (no
  revision); update title → `post_title` only, slug kept; delete from the Site Editor sends
  `force=true` → `wp_delete_post` (revisions deleted too).
- `wp_insert_post` for `wp_navigation`: `post_name` = `sanitize_title(title)` made unique among
  `wp_navigation` posts (`wp_unique_post_slug`: `-2`, `-3`, …) when published; empty for a
  draft; `comment_status`/`ping_status` `closed`; `guid` `<home>/?p=<ID>`; `post_author` current
  user; dates now (`post_date_gmt` zero for a draft).

## What the database shows
See navigation-markup.md: post 7 as created by the fallback; the REST draft create (76) and
update (revision 77); deleting 76 for good removed 77 too.

## Anti-patterns
- Which menu the header shows is decided silently by "newest published" (creating a menu
  anywhere changes the header): kept, because the reference WordPress decides the same way on
  the same rows, but our screen says it out loud instead of hiding it.

## What Vantage already does
- Listing the menus: an entity over `wp_posts` filtered by type; nothing to build.
- Refusals and notices: `fail()` text shown by the screen.
- Desktop: `wp_navigation` rows are on the existing `post` binder page (filter `post_type`).

## Our design
- **Query table `admin_navigation`** (`table/admin_navigation.yaml`, read only, `id_column:
  ID`): `wp_posts` where `post_type = 'wp_navigation'` and `post_status IN ('publish',
  'draft')`; columns `ID`, `post_title`, `post_name`, `post_status`, `post_content`,
  `post_date`, `post_modified`, `in_header` (int: 1 for the newest `publish` by `post_date`
  DESC, `ID` DESC). API entity `navigations`
  (deny writes; filter `ID`, `post_status`, `in_header`; default sort `post_title`).
- **Action `navigation_create`** (`kind: script`, `atomic: true`, label "Create Menu", params
  `title: string`; returns `#{ id: int }`): admins/editors; title trimmed, empty → "Navigation"
  numbered as above (first free of "Navigation", "Navigation 2", …); insert `wp_navigation`:
  `post_title`, `post_name` = 01's `wp::unique_post_slug(db, wp::slugify(title), id,
  "publish", "wp_navigation", 0)` (insert with an empty slug first, then patch, since the
  helper takes the row's id), `post_status publish`, `post_content` = `"<!-- wp:page-list /-->"` when
  no other `wp_navigation` exists, else `""`, `post_author session.user_id`, `post_date`/
  `post_date_gmt`/`post_modified`/`post_modified_gmt` now, `comment_status closed`,
  `ping_status closed`, `post_parent 0`, `menu_order 0`, other text columns `""`, then `guid`
  `<home>/?p=<ID>`. No revision (an insert).
- **Rename**: `navigation_save` with `title` (non-empty, else `fail("Enter a menu name.")`);
  `post_name` unchanged.
- **Action `navigation_delete`** (`kind: script`, `atomic: true`, label "Delete Menu", params
  `id: int`): admins/editors; must be a `wp_navigation` post else `fail("Invalid menu.")`;
  chunk 01's `wp::delete_post(db, id)` (the row, its revisions, its meta).
- **Web**: `/menus` and `/menus/:id` (`web/admin/src/pages/Menus.tsx`), Appearance submenu
  entry "Menus" in `Shell.tsx`. The confirm before delete uses the shell's confirm dialog.

## How it is checked
- Scenario `tests/scenarios/09-menus.yaml`: `create` (columns, slug `navigation-2`, header
  flag moves), `rename` (slug kept), `delete` (row and revisions gone).
- Reads: `run_data_script` on `admin_navigation` returns post 7 with `in_header 1`.
