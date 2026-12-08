// Menus (chunk 09): the block markup of a `wp_navigation` post, written byte for byte as
// WordPress's block editor writes it. Import as `navigation` (`import "navigation" as nav;`).
// Spec: agents/chunks/09-menus/notes/navigation-markup.md, menus-screen.md.
//
// Item model (the `items` JSON an action receives; order = menu order):
//   #{ kind: "link", type: "page"|"post"|"category"|"tag"|"custom", id, label, label_is_html,
//      url, new_tab, extra: [[key, raw_json], ...], children: [...] }
//   #{ kind: "raw", markup: "<!-- wp:page-list /-->" }   (any other block, verbatim)
// db: #{ post, term, tax, option }.

import "wp" as wp;

// A backslash, built at run time (a literal unicode escape in this file would be read as the
// character it names by some editors).
fn bs() { "\\" }

// A JSON escape for a code point below 0x100: "\" + "u00" + two hex digits.
fn uesc(n) {
    let h = "0123456789abcdef";
    bs() + "u00" + h[(n / 16) % 16] + h[n % 16]
}

// A JSON string literal as serialize_block_attributes writes it: JSON without escaped slashes
// or unicode, then backslash, "--", "<", ">", "&" and quote as unicode escapes.
fn json_string(s) {
    let cs = wp::text(s).to_chars();
    let out = "\"";
    let i = 0;
    let n = cs.len();
    while i < n {
        let c = cs[i];
        let code = c.to_int();
        if c == '-' && i + 1 < n && cs[i + 1] == '-' {
            out += uesc(45) + uesc(45);
            i += 2;
            continue;
        }
        if c == '"' { out += uesc(34); }
        else if c == '\\' { out += uesc(92); }
        else if c == '<' { out += uesc(60); }
        else if c == '>' { out += uesc(62); }
        else if c == '&' { out += uesc(38); }
        else if code == 10 { out += bs() + "n"; }
        else if code == 13 { out += bs() + "r"; }
        else if code == 9 { out += bs() + "t"; }
        else if code == 8 { out += bs() + "b"; }
        else if code == 12 { out += bs() + "f"; }
        else if code < 32 { out += uesc(code); }
        else { out += c; }
        i += 1;
    }
    out + "\""
}

fn is_alpha(c) { (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') }
fn is_digit(c) { c >= '0' && c <= '9' }
fn is_hexdigit(c) { is_digit(c) || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F') }

// Does an entity (&name; &#123; &#x1F;) start at cs[i] (an "&")?
fn entity_at(cs, i) {
    let n = cs.len();
    let j = i + 1;
    if j >= n { return false; }
    if cs[j] == '#' {
        j += 1;
        let hex = j < n && (cs[j] == 'x' || cs[j] == 'X');
        if hex { j += 1; }
        let start = j;
        while j < n && j - start < 10 && (if hex { is_hexdigit(cs[j]) } else { is_digit(cs[j]) }) { j += 1; }
        return j > start && j < n && cs[j] == ';';
    }
    if !is_alpha(cs[j]) { return false; }
    let start = j;
    while j < n && j - start < 32 && (is_alpha(cs[j]) || is_digit(cs[j])) { j += 1; }
    j < n && cs[j] == ';'
}

// escapeHTML of a label typed or picked in our editor: "&" (not starting an entity) and "<".
fn escape_label(s) {
    let cs = wp::text(s).to_chars();
    let out = "";
    for i in 0..cs.len() {
        let c = cs[i];
        if c == '&' { out += if entity_at(cs, i) { "&" } else { "&amp;" }; }
        else if c == '<' { out += "&lt;"; }
        else { out += c; }
    }
    out
}

fn kind_of(t, id) {
    if t == "page" || t == "post" { "post-type" }
    else if t == "category" || t == "tag" { "taxonomy" }
    else if t == "custom" || t == "" { "custom" }
    else if id != () && id != 0 { "post-type" }
    else { "custom" }
}

fn item_id(item) {
    let v = item.id;
    if v == () { return (); }
    let t = type_of(v);
    if t == "i64" { return v; }
    if t == "f64" { return v.to_int(); }
    let s = `${v}`;
    if s == "" { return (); }
    parse_int(s)
}

fn extra_pairs(item) {
    let e = item.extra;
    if e == () { [] } else { e }
}

fn extra_value(pairs, key) {
    for p in pairs { if p[0] == key { return `${p[1]}`; } }
    ()
}

// The attribute object of a navigation-link / navigation-submenu, in the block's schema order.
fn link_attrs(item, is_submenu) {
    let t = wp::text(item.type);
    let id = item_id(item);
    let kind = kind_of(t, id);
    let pairs = extra_pairs(item);
    let parts = [];
    let label = wp::text(item.label);
    let label_out = if item.label_is_html == true { label } else { escape_label(label) };
    parts.push(`"label":` + json_string(label_out));
    if kind != "custom" && t != "" { parts.push(`"type":` + json_string(t)); }
    let d = extra_value(pairs, "description");
    if d != () { parts.push(`"description":` + d); }
    let r = extra_value(pairs, "rel");
    if r != () { parts.push(`"rel":` + r); }
    if kind != "custom" && id != () { parts.push(`"id":${id}`); }
    if item.new_tab == true { parts.push(`"opensInNewTab":true`); }
    let url = wp::text(item.url);
    if url != "" { parts.push(`"url":` + json_string(url)); }
    let ti = extra_value(pairs, "title");
    if ti != () { parts.push(`"title":` + ti); }
    parts.push(`"kind":` + json_string(kind));
    let tail_keys = if is_submenu { ["isTopLevelItem", "isParentSubmenu"] } else { ["isTopLevelLink"] };
    for k in tail_keys {
        let v = extra_value(pairs, k);
        if v != () { parts.push(`"${k}":` + v); }
    }
    let ours = ["label", "type", "description", "rel", "id", "opensInNewTab", "url", "title", "kind",
                "isTopLevelLink", "isTopLevelItem", "isParentSubmenu"];
    for p in pairs {
        if ours.contains(p[0]) { continue; }
        parts.push(json_string(p[0]) + ":" + `${p[1]}`);
    }
    let out = "{";
    for i in 0..parts.len() {
        if i > 0 { out += ","; }
        out += parts[i];
    }
    out + "}"
}

fn children_of(item) {
    let c = item.children;
    if c == () { [] } else { c }
}

fn serialize_item(item) {
    if item.kind == "raw" { return wp::text(item.markup); }
    let kids = children_of(item);
    if kids.len() == 0 {
        return "<!-- wp:navigation-link " + link_attrs(item, false) + " /-->";
    }
    "<!-- wp:navigation-submenu " + link_attrs(item, true) + " -->\n" + serialize_list(kids) +
        "\n<!-- /wp:navigation-submenu -->"
}

fn serialize_list(items) {
    let out = "";
    for i in 0..items.len() {
        if i > 0 { out += "\n\n"; }
        out += serialize_item(items[i]);
    }
    out
}

// The whole post_content for a list of items ("" for none).
fn serialize(items) { serialize_list(items) }

// The `items` JSON text as an array (parse_json wants an object at the top).
fn parse_items(text) {
    let t = wp::text(text);
    t.trim();
    if t == "" { return []; }
    let m = ();
    try { m = parse_json(`{"items":${t}}`); } catch { fail("Invalid menu items."); }
    if type_of(m.items) != "array" { fail("Invalid menu items."); }
    m.items
}

// Does the target of a page/post/category/tag link exist?
fn target_exists(db, t, id) {
    if id == () { return false; }
    if t == "page" || t == "post" {
        let p = db.post.get(id);
        return p != () && p.post_type == t;
    }
    if t == "category" || t == "tag" {
        let tax = if t == "tag" { "post_tag" } else { "category" };
        return db.tax.where("term_id", id).where("taxonomy", tax).count() > 0;
    }
    true
}

// The target's link at save time, in the plain forms WordPress uses with plain permalinks.
fn url_for(db, t, id) {
    let home = wp::option(db, "home", "");
    if t == "page" { return `${home}/?page_id=${id}`; }
    if t == "post" { return `${home}/?p=${id}`; }
    if t == "category" { return `${home}/?cat=${id}`; }
    if t == "tag" {
        let term = db.term.get(id);
        return `${home}/?tag=${if term == () { "" } else { wp::text(term.slug) }}`;
    }
    ""
}

// prependHTTP: trimmed; "http://" added when there is no scheme and it isn't relative or an email.
fn custom_url(u) {
    let s = wp::text(u);
    s.trim();
    if s == "" { return s; }
    let cs = s.to_chars();
    let first = cs[0];
    if first == '#' || first == '?' || first == '.' || first == '/' { return s; }
    let i = 0;
    while i < cs.len() && is_alpha(cs[i]) { i += 1; }
    if i > 0 && i < cs.len() && cs[i] == ':' { return s; }
    if s.contains("@") && !s.contains("/") && !s.contains(" ") { return s; }
    "http://" + s
}

// Checks every item and fills what the save adds (labels trimmed, URLs of new targets).
// Returns the items ready for serialize().
fn prepare(db, items, level) {
    if level > 5 { fail("Menus can be nested at most 5 levels deep."); }
    let out = [];
    for item in items {
        if type_of(item) != "map" { fail("Invalid menu items."); }
        if item.kind == "raw" {
            if !wp::text(item.markup).starts_with("<!-- wp:") { fail("Invalid block in the menu."); }
            out.push(item);
            continue;
        }
        if item.kind != "link" { fail("Invalid menu items."); }
        let it = item;
        let label = wp::text(it.label);
        let trimmed = label;
        trimmed.trim();
        if trimmed == "" { fail("Every menu item needs a Navigation Label."); }
        if it.label_is_html != true { it.label = trimmed; }
        let t = wp::text(it.type);
        let id = item_id(it);
        if kind_of(t, id) == "custom" {
            let u = custom_url(it.url);
            if u == "" { fail(`Enter a URL for "${trimmed}".`); }
            it.url = u;
        } else if wp::text(it.url) == "" {
            if !target_exists(db, t, id) {
                fail(`"${trimmed}" links to something that no longer exists. Remove it or pick another target.`);
            }
            it.url = url_for(db, t, id);
        }
        it.children = prepare(db, children_of(it), level + 1);
        out.push(it);
    }
    out
}

// The next free default name: "Navigation", "Navigation 2", ...
fn next_name(db) {
    let taken = [];
    for r in db.post.where("post_type", "wp_navigation").list() { taken.push(wp::text(r.post_title)); }
    if !taken.contains("Navigation") { return "Navigation"; }
    let n = 2;
    while taken.contains(`Navigation ${n}`) { n += 1; }
    `Navigation ${n}`
}

// The menu row for an action, or fail("Invalid menu.").
fn menu_row(db, id) {
    let p = db.post.get(id);
    if p == () || p.post_type != "wp_navigation" || p.post_status == "trash" { fail("Invalid menu."); }
    p
}

// edit_theme_options (administrators; the desktop has every capability).
fn require_theme_options(caps) {
    if !wp::can(caps, "edit_theme_options") { fail("Sorry, you are not allowed to do that."); }
}
