# 09 Menus: questions

## Open
(none: the user asked to proceed without stopping; defaults below)

## Answered (default taken)
- Q1 (Where the screen lives, 2026-12-08): WordPress 7.1 has no Appearance > Menus for a block
  theme (menus are in the Site Editor). Default: Appearance > Menus, classic words and layout,
  over `wp_navigation` posts. → specced (menus-screen.md)
- Q2 (Which menu the header shows): the newest published one, as WordPress decides; our screen
  says which. No "use this menu in the header" switch (it would need a `wp_template_part`
  override). → specced
- Q3 (Item fields): label, URL (custom links), open in new tab. Description, title attribute,
  rel and CSS classes are kept untouched when present but not editable. → specced
- Q4 (Blocks we don't edit: search, social links, buttons, …): kept verbatim, movable and
  removable, not editable. → specced
- Q5 (Delete): for good, as the Site Editor does (with its revisions). → specced
- Q6 (Stale URLs): we write the URL as WordPress does; our public site links by id, so it
  never shows a stale URL. → specced (header-contract.md)

## Notes for other chunks (not questions)
- 07: the header contract in header-contract.md (`site_navigation`, rendering rules).
- 08: `navigation_save` calls `wp::save_revision`.
- 01: `wp::slugify`, `wp::unique_post_slug` (new menus) and `wp::delete_post` (Delete Menu)
  are reused; `wp::delete_post` must work for any post type (it deletes revisions).
- 07: `nav::url_for` should switch to 07's permalink helper when it exists.

## Implementer decisions (2026-12-08)
- I1 Fixture `09-menus.json`: `admin_identity` row 1 added (every step failed with
  "session.assume: no identity 1"), dates as text.
- I2 Spec text lost its unicode escapes (the notes and the `escaping` scenario showed
  `"` → `"`, `<` → `<`, …). Built to WordPress's real `serialize_block_attributes`: `"`, `\`,
  `<`, `>`, `&` become backslash-u escapes 0022/005c/003c/003e/0026 and each `--` becomes two
  002d escapes. The `escaping` assert in `tests/scenarios/09-menus.yaml` was rewritten with the
  escapes (written through a script: some editors turn a typed backslash-u sequence into the
  character it names, which is how the spec lost them). `lib/navigation.rhai` builds the
  backslash at run time for the same reason.
- I3 Rules in `lib/navigation.rhai` (module `navigation`): `json_string`, `escape_label`,
  `link_attrs`, `serialize`, `parse_items` (JSON wrapped in an object: `parse_json` refuses a
  top-level array), `prepare` (checks, trims plain labels, fills URLs), `url_for` (plain
  permalinks; 07 has no Rhai permalink helper, its link builder is TypeScript), `custom_url`
  (prependHTTP; e-mail addresses kept), `next_name`, `menu_row`, `require_theme_options` (also used
  by `styles_apply`).
- I4 The public site's header (chunk 07, `web/site/src/lib/blocks.ts`, `nav.ts`) already followed
  header-contract.md: links by id through 07's link builder, hidden targets, page-list fallback.
  Nothing changed there.
- I5 Admin: `/menus`, `/menus/:id` (pages/Menus.tsx; components/MenuEditor.tsx; lib/navmenu.ts with
  unit tests). The editor keeps a flat list with depths like the classic screen; drag moves an item
  with its children (horizontal position = depth, max 5 levels); keyboard moves "Up one", "Down
  one", "Under …", "Out from under …", "To the top". Removing an item keeps its children (moved up
  one level). Terms' first tab is "Most Used" (terms have no date). Pickers read published posts
  and pages only; "View All" lists the first 100.
- I6 Desktop: page `appearance.yaml` (menus binder with Create / Save / Delete Menu toolbar
  entries, style variations with Apply); `site_identity_save` on the Options toolbar.
- I7 Not checked: WordPress's Site Editor > Navigation showing the saved menu without an "invalid
  content" warning (the front page check passed; the Site Editor wasn't opened).
- I8 Live check: custom link "Test 09 link" (`https://example.com/test-09`) added to "Navigation"
  (post 7) from /menus → post_content `<!-- wp:page-list /-->` + blank line +
  `<!-- wp:navigation-link {"label":"Test 09 link","url":"https://example.com/test-09","kind":"custom"} /-->`,
  revision 90 `7-revision-v1`; the link shows in the header of the reference
  (http://localhost:8080/) and of our site, after the page list.

## Test records added by the implementer (in the shared database)
- [ ] post 7 "Navigation": "Test 09 link" added after All pages; revision 90 (remove the link from
  Appearance > Menus before handover)

## Test records (in the original)
- [x] `wp_navigation` 76 "Test 09 menu" (draft, REST create and update; revision 77), deleted
  2026-12-08. Markup rendering was checked with `do_blocks` without saving anything.
