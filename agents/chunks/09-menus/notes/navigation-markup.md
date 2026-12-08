# Menu items and the block markup we write (`navigation_save`)

## What the user sees
On `/menus/:id` (menus-screen.md), the menu's items as an indented list, each row: the label, a
small type tag (Page, Post, Category, Tag, Custom link, All pages, or "Other block: Search"),
and when the target can't show on the site a warning tag ("Draft", "In the Trash", "Deleted").
- **Add menu items** panel (left, like the classic Menus screen): accordion sections Pages,
  Posts, Custom Links, Categories, Tags. Pages/Posts/Categories/Tags: tabs "Most Recent" /
  "View All" / "Search", checkboxes, **Add to Menu**. Pages also offers "All pages (list of
  every published page)". Custom Links: URL (placeholder `https://`), Link Text, Add to Menu.
- **Item settings** (row expands): Navigation Label; URL (custom links only; for others the
  "Original: <title>" link); "Open link in a new tab" checkbox; Remove; Move up one / Move down
  one / Move under <previous> / Move out from under <parent> / To the top.
- Drag to order and nest (nesting = submenu); at most 5 levels.
- "All pages" row: **Edit as links** replaces it with one link per published page, nested as
  the pages are (what the block editor's "Edit" on a Page List does).
- **Save Menu** (primary). After save: "Menu saved." Unsaved changes warn on leave.

## What the original's code does
- The header's Navigation block renders the inner blocks of the `wp_navigation` post
  (`blocks/navigation.php:block_core_navigation_get_fallback_blocks`, `parse_blocks`).
  Allowed inner blocks (`navigation/block.json`): navigation-link, navigation-submenu,
  page-list, search, social-links, spacer, home-link, icon, site-title, site-logo, loginout,
  buttons.
- `navigation-link/block.json` attribute schema, in this order: `label`, `type`, `description`,
  `rel`, `id`, `opensInNewTab` (default false), `url`, `title`, `kind`, `isTopLevelLink`.
  `navigation-submenu` the same with `isTopLevelItem` and `isParentSubmenu` (default true).
  The editor serializes attributes in schema order and omits defaults
  (`js/dist/blocks.js:getCommentDelimitedContent`, `serializeAttributes`).
- Picking a target (`block-library.js:updateAttributes`): `label` = the title HTML-escaped
  (`escapeHTML`: `&` → `&amp;` unless it starts an entity, `<` → `&lt;`); `type` = `post`,
  `page`, `category`, `tag` (`post_tag` becomes `tag`); `kind` = `post-type` / `taxonomy` /
  `custom`; `id` = post ID or term_id; `url` = the permalink, `encodeURI`d. A custom link has
  no `type` and no `id`.
- `serialize_block_attributes` (PHP) / `serializeAttributes` (JS): JSON without escaped slashes
  or unicode, then `\\` → `\`, `--` → `--`, `<` → `<`, `>` → `>`,
  `&` → `&`, `\"` → `"`.
- Blocks are joined with `"\n\n"`; a block with inner blocks is
  `<!-- wp:name {attrs} -->` + `"\n"` + inner blocks + `"\n"` + `<!-- /wp:name -->`; a block
  without content is `<!-- wp:name {attrs} /-->` (`<!-- wp:name /-->` with no attributes).
- Rendering (`navigation-link.php:render_block_core_navigation_link`): `href` = `url` as stored;
  `target="_blank"` when `opensInNewTab`; label through `wp_kses_post`; an item whose `kind` is
  `post-type` (or type post/page) with an `id` renders only when that post exists and is
  `publish` (`navigation-link/shared/item-should-render.php`); an empty label renders nothing.
  A submenu renders its children in a `<ul class="wp-block-navigation__submenu-container">`.
- `page-list.php`: every published page, ordered `menu_order, post_title`, nested by parent.
- REST update of `wp_navigation` = `wp_update_post` → a revision (the type supports revisions).

## What the database shows
- Today: post 7 "Navigation", `post_name navigation`, `publish`, content `<!-- wp:page-list /-->`,
  comment/ping `closed`, `guid http://localhost:8080/?p=7` (created by WordPress's fallback on
  first visit, `create_default_fallback`).
- A REST create of a draft "Test 09 menu" (id 76): `post_name ''`, `post_date_gmt 0000-00-00
  00:00:00`, closed/closed, guid `?p=76`, no revision; a REST update of its content added
  revision 77 `76-revision-v1` with the new content.
- Rendering this markup with `do_blocks` in the reference (Test 09 check) gave: the page link
  (`?page_id=34`), a "News" submenu (`?cat=3`) holding a custom link with `target="_blank"`,
  the link to the missing page 999999 left out, and the page list expanded:

```
<!-- wp:navigation-link {"label":"Home page","type":"page","id":34,"url":"http://localhost:8080/?page_id=34","kind":"post-type"} /-->

<!-- wp:navigation-submenu {"label":"News","type":"category","id":3,"url":"http://localhost:8080/?cat=3","kind":"taxonomy"} -->
<!-- wp:navigation-link {"label":"Example","opensInNewTab":true,"url":"https://example.com","kind":"custom"} /-->
<!-- /wp:navigation-submenu -->

<!-- wp:page-list /-->
```

## Anti-patterns
- Menu links store a copy of the URL that goes stale when the permalink structure or a slug
  changes (WordPress 7 papers over it with block bindings on new links). We write the URL as
  WordPress does (so WordPress shows it), and our public site resolves `id` + `kind` to the
  current link at render time (header-contract.md), so ours never shows a stale URL.
- None else carried over: no classic menu tables.

## What Vantage already does
- Reading the post and its content: an entity over `wp_posts`; nothing to build.
- One transaction for the content, `post_modified` and the revision: `atomic: true`.

## Our design
- **Item model** (the JSON the screen sends as `items`, an array; order = menu order):
  - `{ "kind": "link", "type": "page"|"post"|"category"|"tag"|"custom", "id": int?,
    "label": string, "label_is_html": bool?, "url": string?, "new_tab": bool?,
    "extra": [[key, raw_json_value], …]?, "children": [...] }`.
    `label_is_html: true` means the label is the stored attribute value, unchanged (written
    verbatim); otherwise the label is plain text the user typed or picked and is escaped with
    `nav::escape_label`. `extra` holds the attributes we don't edit, as found, each as its key
    and its value's raw JSON text (`[["description","\"Our news\""],["className","\"x\""]]`).
  - `{ "kind": "raw", "markup": "<!-- wp:page-list /-->" }` for the page list and any other
    block, kept verbatim (also its inner blocks).
- **Parsing** (display, web): `web/admin/src/lib/blocks.ts` parses `post_content` with
  WordPress's block grammar (comment delimiters `<!-- wp:name {json} /-->` and
  `<!-- wp:name {json} -->…<!-- /wp:name -->`, nested; text between blocks that is only
  whitespace is dropped). `core/navigation-link` and `core/navigation-submenu` become `link`
  items (submenu children recursively; `type`, `id`, `label`, `url`, `opensInNewTab` read; all
  other attributes into `extra` in their original order, each value kept as its raw JSON text
  by a small tokenizer, never re-serialized); everything else becomes `raw` with its exact
  source text. An untouched label is sent back as stored with `label_is_html: true`; the row
  shows it decoded (`&amp;` → `&`, tags stripped). Editing the label switches the item to plain
  text (`label_is_html` false).
- **Lib `lib/navigation.rhai`** (module `nav`), the business rules:
  - `nav::json_string(s)`: a JSON string literal as WordPress writes it: `"` → `"`,
    `\` → `\`, `<` → `<`, `>` → `>`, `&` → `&`, each pair `--` (left to
    right) → `--`, `\n` `\r` `\t` `\b` `\f` as JSON escapes, other control characters
    `\u00XX`, everything else (including `/` and non-ASCII) as is.
  - `nav::escape_label(s)`: `&` → `&amp;` unless it starts an entity (`&name;`, `&#123;`,
    `&#x1F;`), `<` → `&lt;`. Applied only to labels typed or picked in our editor; a label read
    from existing markup is sent back as it was.
  - `nav::link_attrs(item, is_submenu)`: the attribute object in the block's schema order:
    `label`, `type` (omitted for custom), `description`*, `rel`*, `id` (omitted for custom),
    `opensInNewTab` (`true` only when `new_tab`; never written as false), `url`, `title`*,
    `kind` (`post-type` for page/post, `taxonomy` for category/tag, `custom`),
    `isTopLevelLink`* (link) or `isTopLevelItem`*, `isParentSubmenu`* (submenu), then every
    other `extra` pair in the order received. Starred keys come from `extra` and are written
    only when present. Values: strings through `nav::json_string`, ints as digits, `extra`
    values verbatim (they are already WordPress-encoded JSON).
    Example: `{"label":"About","type":"page","id":34,"url":"http://localhost:8080/?page_id=34","kind":"post-type"}`.
  - `nav::serialize(items)`: each item → a `link` with no children:
    `<!-- wp:navigation-link <attrs> /-->`; with children:
    `<!-- wp:navigation-submenu <attrs> -->\n` + children serialized and joined by `"\n\n"` +
    `\n<!-- /wp:navigation-submenu -->`; `raw` → its markup. Top-level joined by `"\n\n"`, no
    trailing newline. An empty list → `""`.
  - `nav::url_for(db, type, id)`: the target's permalink at save time, from chunk 07's permalink
    helper when it exists (`wp::post_link`, `wp::term_link`); until then the plain forms
    WordPress uses with plain permalinks: page `<home>/?page_id=<ID>`, post `<home>/?p=<ID>`,
    category `<home>/?cat=<term_id>`, tag `<home>/?tag=<slug>`.
  - Custom URL: trimmed; when it has no scheme and doesn't start with `/`, `#`, `?` or `.`,
    `http://` is prepended (`@wordpress/url` `prependHTTP`); `mailto:` and `tel:` kept.
- **Action `navigation_save`** (`action/navigation_save.yaml`, `kind: script`, `atomic: true`,
  label "Save Menu", params `id: int`, `items: string` (JSON), `title: string` (optional
  rename, see menus-screen.md); returns `#{ id: int, content: string }`):
  - administrators and editors only (`edit_theme_options`; until 05);
  - the post must be a `wp_navigation` row not in the Trash, else `fail("Invalid menu.")`;
  - validation, each with its own message: a link without label → `fail("Every menu item
    needs a Navigation Label.")`; a custom link without URL → `fail("Enter a URL for
    \"<label>\".")`; a page/post/category/tag `id` that doesn't exist → `fail("\"<label>\"
    links to something that no longer exists. Remove it or pick another target.")` (only for
    items added or changed in this save, i.e. without `url` sent); depth > 5 →
    `fail("Menus can be nested at most 5 levels deep.")`; a `raw` item whose markup doesn't
    start with `<!-- wp:` → `fail("Invalid block in the menu.")`;
  - `url` filled with `nav::url_for` for non-custom items sent without one (new or retargeted);
    a link read from the post keeps its stored `url` untouched;
  - write `post_content = nav::serialize(items)`, `post_modified(_gmt)` now
    (`wp::modified_now`), and the title when given;
  - `wp::save_revision(db, id, session.user_id)` (chunk 08);
  - no `_edit_last` (the REST route doesn't write it).
- **Pickers' data** (API entities, read only): `posts` (01) for Posts (publish only),
  `pages` (02) for Pages (publish only), `categories` (01), `tags` (01). "Most Recent" = sort
  `-post_date` window 10; "View All" = paged list; Search = `post_title` like.
- **Target status** for the warning tags: the screen reads the targets' rows by id (`posts`,
  `pages` entities `.where("ID", "in", ids)`): not `publish` → "Draft"/"Pending"/"Private"/
  "Scheduled"/"In the Trash"; missing → "Deleted". Terms missing → "Deleted".
- **"Edit as links"** on an All pages row (web): replaces the `raw` page-list item with links
  for every published page (from `pages`, ordered `menu_order, post_title`, nested by
  `post_parent`), labels = escaped titles, urls left empty (filled on save).

## How it is checked
- Scenario `tests/scenarios/09-menus.yaml`: `save` (exact markup for page, post, category, tag,
  custom with new tab, a submenu, page list kept; revision written), `keep-unknown` (a search
  block and unknown link attributes round-trip byte for byte), `escaping` (label and URL with
  `&`, `<`, `"`, `--`), refusals.
- Live: save a menu in ours, open `http://localhost:8080/` (the reference's TT5): the header
  shows the same links; open the Site Editor > Navigation: the same items, no "block contains
  unexpected or invalid content" warning.
