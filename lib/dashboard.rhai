// The Dashboard's per-person preferences, stored in wp_usermeta exactly as WordPress's
// postbox.js / index.php write them (serialized arrays). Import as `dash`.
// Spec: agents/chunks/10-dashboard/notes/screen-options.md, welcome-panel.md.
// db: #{ usermeta, option, user }.

import "wp" as wp;
import "php_serialize" as php;

fn known_boxes() { ["dashboard_right_now", "dashboard_activity", "dashboard_quick_press"] }

fn columns() { ["normal", "side", "column3", "column4"] }

// A stored serialized list of ids (closedpostboxes_*, metaboxhidden_*), [] when none/unreadable.
fn stored_list(db, user_id, key) {
    let v = wp::user_meta(db, user_id, key);
    if v == () { return []; }
    let out = [];
    try {
        let a = php::maybe_unserialize(`${v}`);
        if type_of(a) == "array" { for x in a { out.push(`${x}`); } }
        else if type_of(a) == "map" { for k in a.keys() { out.push(`${a[k]}`); } }
    } catch { return []; }
    out
}

fn join(list) {
    let s = "";
    for x in list { if s != "" { s += ","; } s += x; }
    s
}

// Not named `split`: that would shadow the string method below and recurse.
fn split_ids(text) {
    let out = [];
    for p in `${text}`.split(",") { let t = p; t.trim(); if t != "" { out.push(t); } }
    out
}

// Add or remove one id, keeping the others (ids we don't show included) in their order.
fn toggle_in_list(db, user_id, key, box, on) {
    let list = stored_list(db, user_id, key);
    let out = [];
    for x in list { if x != box { out.push(x); } }
    if on { out.push(box); }
    wp::set_user_meta(db, user_id, key, php::serialize(out));
}

// meta-box-order_dashboard as [[column, "a,b"], ...] in column order; [] when never stored.
fn stored_order(db, user_id) {
    let v = wp::user_meta(db, user_id, "meta-box-order_dashboard");
    if v == () { return []; }
    let pairs = [];
    try { pairs = php::unserialize_pairs(`${v}`); } catch { return []; }
    let by = #{};
    for p in pairs { by[p[0]] = `${p[1]}`; }
    let out = [];
    for c in columns() { out.push([c, by[c] ?? ""]); }
    out
}

// The default places (wp_add_dashboard_widget): Site Health only for people who may see it.
fn default_order(caps) {
    let normal = if wp::can(caps, "install_plugins") { "dashboard_site_health,dashboard_right_now,dashboard_activity" }
                 else { "dashboard_right_now,dashboard_activity" };
    [["normal", normal], ["side", "dashboard_quick_press,dashboard_primary"], ["column3", ""], ["column4", ""]]
}

// Remove `box` from every column and insert it at `position` of `column` (clamped).
fn move_box(db, user_id, caps, box, column, position) {
    let order = stored_order(db, user_id);
    if order.len() == 0 { order = default_order(caps); }
    let out = [];
    for c in order {
        let ids = [];
        for x in split_ids(c[1]) { if x != box { ids.push(x); } }
        if c[0] == column {
            let at = position;
            if at < 0 { at = 0; }
            if at > ids.len() { at = ids.len(); }
            ids.insert(at, box);
        }
        out.push([c[0], join(ids)]);
    }
    wp::set_user_meta(db, user_id, "meta-box-order_dashboard", php::serialize_pairs(out));
}

// show_welcome_panel: 1 shown; 2 (multisite site owner) only for the admin_email person.
fn welcome(db, user_id) {
    let v = wp::user_meta(db, user_id, "show_welcome_panel");
    if v == () { return 0; }
    let n = 0;
    try { n = parse_int(`${v}`); } catch { n = 0; }
    if n == 2 {
        let u = if db.user == () { () } else { db.user.get(user_id) };
        return if u != () && wp::text(u.user_email) == wp::option(db, "admin_email", "") { 1 } else { 0 };
    }
    if n == 1 { 1 } else { 0 }
}

// What dashboard_prefs_get and every write action answer.
fn prefs(db, user_id) {
    let out = #{ hidden: join(stored_list(db, user_id, "metaboxhidden_dashboard")),
                 closed: join(stored_list(db, user_id, "closedpostboxes_dashboard")),
                 normal: "", side: "", column3: "", column4: "",
                 welcome: welcome(db, user_id) };
    for c in stored_order(db, user_id) { out[c[0]] = c[1]; }
    out
}

fn check_box(box) {
    if !known_boxes().contains(`${box}`) { fail("Unknown box."); }
}
