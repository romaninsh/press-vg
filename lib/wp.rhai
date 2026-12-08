// Shared WordPress helpers for action bodies and hooks.
// Specs: agents/chunks/01-posts/notes/save-rules.md, trash.md, terms.md, screen-options.md,
// agents/chunks/04-comments/notes/post-trashed-comments.md.
//
// Helpers have no table(): each action builds one map of handles and passes it in:
//   let db = #{ post: table("post"), meta: table("postmeta"), rel: table("term_relationship"),
//               tax: table("term_taxonomy"), term: table("term"), termmeta: table("termmeta"),
//               option: table("option"), comment: table("comment"),
//               commentmeta: table("commentmeta"), usermeta: table("usermeta"),
//               clock: table("site_clock") };
// Dates are text `YYYY-MM-DD HH:MM:SS` (WordPress wall times), the zero date included.

import "php_serialize" as php;

// ---------------------------------------------------------------- who may do what
// WordPress capabilities (chunk 05, notes/roles-and-capabilities.md). The sign-in copies every
// capability of the person into `session.caps` as text with a comma at each end
// (",read,edit_posts,...,"); the desktop's own session carries ",*," (every capability).
// Every action asks these functions; none compares role names.

// #{ caps, me, desktop } for an action body:
//   let who = wp::who(session.is_desktop(), session.user_id, session.caps);
fn who(is_desktop, user_id, caps) {
    let c = if is_desktop { ",*," } else if caps == () { "" } else { `${caps}` };
    let me = if user_id == () { 0 } else { parse_int(`${user_id}`) };
    if is_desktop && me == 0 { me = 1; }
    #{ caps: c, me: me, desktop: is_desktop }
}

// current_user_can for a primitive capability.
fn can(caps, cap) {
    if caps == () { return false; }
    let c = `${caps}`;
    c.contains(",*,") || c.contains(`,${cap},`)
}

// The `*_posts` capability names of a post type: pages use `*_pages`; posts, attachments and
// revisions use `*_posts`.
fn type_cap(post_type, base) {
    if post_type == "page" { let s = base; s.replace("posts", "pages"); s } else { base }
}

fn type_caps(post_type) {
    let out = #{};
    for b in ["edit_posts", "edit_others_posts", "edit_published_posts", "edit_private_posts",
              "publish_posts", "read_private_posts", "delete_posts", "delete_others_posts",
              "delete_published_posts", "delete_private_posts"] {
        out[b] = type_cap(post_type, b);
    }
    out
}

fn can_publish(caps, post_type) { can(caps, type_cap(post_type, "publish_posts")) }

fn option_of(options, name) {
    let r = options.where("option_name", name).first();
    if r == () || r.option_value == () { "" } else { `${r.option_value}` }
}

// map_meta_cap for edit_post / delete_post (kind "edit" or "delete"). post: the stored row;
// trash_status: its _wp_trash_meta_status (only read when the post is in the Trash);
// options: table("option") (front page, posts page, privacy page rules).
fn post_meta_cap(caps, me, post, trash_status, options, kind) {
    if post == () { return false; }
    if can(caps, "*") { return true; }
    let pt = text(post.post_type);
    if pt == "revision" || pt == "nav_menu_item" { pt = "post"; }
    let base = if kind == "delete" { "delete_" } else { "edit_" };
    let need = [];
    let status = text(post.post_status);
    let author = post.post_author ?? 0;
    if me != 0 && author == me {
        let st = status;
        if st == "trash" { st = text(trash_status); }
        if st == "publish" || st == "future" { need.push(type_cap(pt, base + "published_posts")); }
        else { need.push(type_cap(pt, base + "posts")); }
    } else {
        need.push(type_cap(pt, base + "others_posts"));
        if status == "publish" || status == "future" { need.push(type_cap(pt, base + "published_posts")); }
        else if status == "private" { need.push(type_cap(pt, base + "private_posts")); }
    }
    if pt == "page" && options != () {
        let id = `${post.ID}`;
        if option_of(options, "wp_page_for_privacy_policy") == id { need.push("manage_options"); }
        if kind == "delete" && (option_of(options, "page_on_front") == id || option_of(options, "page_for_posts") == id) {
            need.push("manage_options");
        }
    }
    for c in need { if !can(caps, c) { return false; } }
    true
}

fn can_edit_post(caps, me, post, trash_status, options) { post_meta_cap(caps, me, post, trash_status, options, "edit") }

fn can_delete_post(caps, me, post, trash_status, options) { post_meta_cap(caps, me, post, trash_status, options, "delete") }

// A bulk call is refused whole at the first post the caller may not change (wp-admin/edit.php
// wp_die), before anything is written. kind "edit" | "delete". Unknown ids are skipped.
fn check_posts(db, who, ids, kind, message) {
    if can(who.caps, "*") { return; }
    for id in ids {
        let p = db.post.get(id);
        if p == () { continue; }
        let ts = if p.post_status == "trash" { post_meta(db, id, "_wp_trash_meta_status") } else { "" };
        if !post_meta_cap(who.caps, who.me, p, ts, db.option, kind) { fail(message); }
    }
}

// read_post: public statuses and your own posts with `read`; others' private posts need
// read_private_posts; anything else as edit_post.
fn can_read_post(caps, me, post, options) {
    if post == () { return false; }
    let st = text(post.post_status);
    if st == "publish" || st == "inherit" { return can(caps, "read"); }
    if me != 0 && (post.post_author ?? 0) == me { return can(caps, "read"); }
    if st == "private" { return can(caps, type_cap(text(post.post_type), "read_private_posts")); }
    can_edit_post(caps, me, post, "", options)
}

// _wp_translate_postdata's status rule for people without publish_posts: Publish / Schedule
// become pending (Submit for Review) unless the post was already published and they may edit
// it; Private becomes the previous status or pending.
fn save_status(caps, post_type, requested, previous, can_edit) {
    if can_publish(caps, post_type) { return requested; }
    if requested == "private" { return if previous == () || previous == "" || previous == "auto-draft" { "pending" } else { previous }; }
    if requested == "publish" || requested == "future" {
        if !(previous == "publish" || previous == "future") || !can_edit { return "pending"; }
    }
    requested
}

// WordPress's unfiltered_html: content is stored as written. html::sanitize drops HTML
// comments, which would lose block markup and <!--more--> (01 questions.md D3, FEEDBACK.md),
// so it only runs for everyone else.
fn filter_content(content, caps) {
    if can(caps, "unfiltered_html") { content } else { html::sanitize(content) }
}

// ---------------------------------------------------------------- roles (chunk 05)

// wp_user_roles as [[key, #{ name, capabilities }], ...] in stored order.
fn role_defs(options) {
    let raw = option_of(options, "wp_user_roles");
    if raw == "" { return []; }
    let out = [];
    try {
        for p in php::unserialize_pairs(raw) {
            if type_of(p[1]) == "map" { out.push(p); }
        }
    } catch { return []; }
    out
}

fn role_keys(options) {
    let out = [];
    for p in role_defs(options) { out.push(p[0]); }
    out
}

// The person's capability entries (wp_capabilities) as [[key, value], ...]; [] when missing
// or unreadable.
fn cap_entries(usermeta, user_id) {
    let r = usermeta.where("user_id", user_id).where("meta_key", "wp_capabilities").first();
    if r == () || r.meta_value == () { return []; }
    let out = [];
    try { out = php::unserialize_pairs(`${r.meta_value}`); } catch { out = []; }
    out
}

// WP_User::get_role_caps: roles = keys of wp_capabilities that are roles (and true); every
// capability of those roles, then the person's own entries on top (false removes).
// Returns #{ role, roles, caps (",a,b,"), level }.
fn person_caps(options, usermeta, user_id) {
    let defs = role_defs(options);
    let def_of = #{};
    for p in defs { def_of[p[0]] = p[1]; }
    let entries = cap_entries(usermeta, user_id);
    let roles = [];
    let all = #{};
    for e in entries {
        if def_of.contains(e[0]) && e[1] == true && !roles.contains(e[0]) { roles.push(e[0]); }
    }
    let order = [];
    for r in roles {
        let caps = def_of[r].capabilities;
        if type_of(caps) != "map" { continue; }
        for k in caps.keys() {
            if !all.contains(k) { order.push(k); }
            all[k] = caps[k] == true;
        }
    }
    for e in entries {
        if def_of.contains(e[0]) { continue; }
        if !all.contains(e[0]) { order.push(e[0]); }
        all[e[0]] = e[1] == true;
    }
    let ctext = ",";
    let level = 0;
    for k in order {
        if all[k] != true { continue; }
        ctext += k + ",";
        if k.starts_with("level_") {
            let n = 0;
            try { n = parse_int(k.sub_string(6)); } catch { n = 0; }
            if n > level { level = n; }
        }
    }
    #{ role: if roles.len() > 0 { roles[0] } else { "" }, roles: roles, caps: ctext, level: level }
}

// The level WordPress writes in wp_user_level for a role ("" = none): the highest level_N.
fn role_level(options, role) {
    let level = 0;
    for p in role_defs(options) {
        if p[0] != role { continue; }
        let caps = p[1].capabilities;
        if type_of(caps) != "map" { break; }
        for k in caps.keys() {
            if caps[k] == true && k.starts_with("level_") {
                let n = 0;
                try { n = parse_int(k.sub_string(6)); } catch { n = 0; }
                if n > level { level = n; }
            }
        }
    }
    level
}

// WP_User::set_role + update_user_level_from_caps. role "" = no role. Keeps the person's own
// capability entries (the non-role keys), the role first. Patches the rows when present,
// inserts them when missing. Returns true when something was written.
fn set_role(usermeta, options, user_id, role) {
    let keys = role_keys(options);
    let entries = cap_entries(usermeta, user_id);
    let current = [];
    for e in entries { if keys.contains(e[0]) { current.push(e[0]); } }
    if role != "" && current.len() == 1 && current[0] == role
        && usermeta.where("user_id", user_id).where("meta_key", "wp_capabilities").count() > 0 { return false; }
    if role == "" && current.len() == 0
        && usermeta.where("user_id", user_id).where("meta_key", "wp_capabilities").count() > 0 { return false; }
    let pairs = [];
    if role != "" { pairs.push([role, true]); }
    for e in entries { if !keys.contains(e[0]) { pairs.push(e); } }
    let value = php::serialize_pairs(pairs);
    let db = #{ usermeta: usermeta };
    set_user_meta(db, user_id, "wp_capabilities", value);
    // level from the person's caps after the change (role caps + own entries)
    let level = if role == "" { 0 } else { role_level(options, role) };
    for e in entries {
        if keys.contains(e[0]) || e[1] != true || !e[0].starts_with("level_") { continue; }
        let n = 0;
        try { n = parse_int(e[0].sub_string(6)); } catch { n = 0; }
        if n > level { level = n; }
    }
    set_user_meta(db, user_id, "wp_user_level", `${level}`);
    true
}

// ---------------------------------------------------------------- small things

// "3, 7,12" -> [3, 7, 12]; ignores blanks and non-numbers.
fn parse_ids(text) {
    let out = [];
    if text == () { return out; }
    if type_of(text) == "array" {
        for v in text { let n = parse_int(`${v}`); if !out.contains(n) { out.push(n); } }
        return out;
    }
    for part in `${text}`.split(",") {
        let p = part;
        p.trim();
        if p != "" && p != "0" && p != "-1" {
            let n = 0;
            try { n = parse_int(p); } catch { continue; }
            if !out.contains(n) { out.push(n); }
        }
    }
    out
}

// Delete every row of a narrowed handle, one by one (MySQL tables take no delete_all).
// all = the same table without conditions, used for the deletes. Returns how many.
fn delete_rows(narrowed, all) {
    let n = 0;
    let q = narrowed;
    for id in q.ids() {
        let t = all;
        t.delete(id);
        n += 1;
    }
    n
}

fn text(v) { if v == () { "" } else { `${v}` } }

fn option(db, name, dflt) {
    let r = db.option.where("option_name", name).first();
    if r == () || r.option_value == () { dflt } else { `${r.option_value}` }
}

fn set_option(db, name, value) {
    let r = db.option.where("option_name", name).first();
    if r == () {
        db.option.insert(#{ option_name: name, option_value: value, autoload: "on" });
    } else if text(r.option_value) != value {
        db.option.patch(r.option_id, #{ option_value: value });
    }
}

// ---------------------------------------------------------------- dates

fn zero_date() { "0000-00-00 00:00:00" }

fn is_zero_date(v) { v == () || `${v}`.starts_with("0000-00-00") }

fn fmt(dt) { dt.format("%Y-%m-%d %H:%M:%S") }

// What MySQL gives back (`2026-12-08T02:27:42.000000Z`, NULL for the zero date) as
// WordPress text. Used by the `post` table's after_load hook; idempotent.
fn db_date(v) {
    if v == () { return zero_date(); }
    let s = `${v}`;
    if s.len() >= 19 && s[10] == 'T' { return s.sub_string(0, 10) + " " + s.sub_string(11, 8); }
    s
}

fn is_floating_status(s) { s == "draft" || s == "pending" || s == "auto-draft" }

// #{ zone, offset_minutes }: timezone_string (a city) or gmt_offset (hours, may be 5.5 or '').
// With a named zone gmt_offset is '' (WordPress blanks it), so the effective offset comes from
// the site clock (MySQL CONVERT_TZ, today's offset): every fallback below uses it, never 0
// (chunk 06 settings-general.md, "Fix in chunk 01's lib/wp.rhai").
fn site_tz(db) {
    let zone = option(db, "timezone_string", "");
    let off = option(db, "gmt_offset", "0");
    let hours = 0.0;
    if off != "" { try { hours = parse_float(off); } catch { hours = 0.0; } }
    let minutes = (hours * 60.0).round().to_int();
    if zone != "" && db.clock != () {
        let r = db.clock.first();
        if r != () && r.now_local != () && r.now_local != "" && r.now_gmt != () && r.now_gmt != "" {
            try {
                let secs = parse_int(date(`${r.now_local}`).format("%s")) - parse_int(date(`${r.now_gmt}`).format("%s"));
                minutes = (secs.to_float() / 60.0).round().to_int();
            } catch { }
        }
    }
    #{ zone: zone, offset_minutes: minutes }
}

fn now_gmt() { fmt(now()) }

// clock = table("site_clock") (named zones; resolved by MySQL's CONVERT_TZ).
fn now_local(tz, clock) {
    if tz.zone != "" && clock != () {
        let r = clock.first();
        if r != () && r.now_local != () && r.now_local != "" { return `${r.now_local}`; }
    }
    fmt(now().add_minutes(tz.offset_minutes))
}

// A local wall time as GMT. clock = table("site_clock", #{ local: local }) for named zones.
fn local_to_gmt(local, tz, clock) {
    if is_zero_date(local) { return zero_date(); }
    if tz.zone != "" && clock != () {
        let r = clock.first();
        if r != () && r.local_as_gmt != () && r.local_as_gmt != "" { return `${r.local_as_gmt}`; }
    }
    fmt(date(local).add_minutes(-tz.offset_minutes))
}

// clock = table("site_clock", #{ gmt: gmt }) for named zones.
fn gmt_to_local(gmt, tz, clock) {
    if is_zero_date(gmt) { return zero_date(); }
    if tz.zone != "" && clock != () {
        let r = clock.first();
        if r != () && r.gmt_as_local != () && r.gmt_as_local != "" { return `${r.gmt_as_local}`; }
    }
    fmt(date(gmt).add_minutes(tz.offset_minutes))
}

// Prototype name kept: post_modified / post_modified_gmt for "now".
fn modified_now(tz, clock) {
    #{ post_modified: now_local(tz, clock), post_modified_gmt: now_gmt() }
}

// "2026-02-31 10:00:00" -> () when not a real calendar date; also takes "YYYY-MM-DD HH:MM".
fn parse_local(text) {
    if text == () { return (); }
    let s = `${text}`;
    s.trim();
    if s.len() == 16 { s += ":00"; }
    if s.len() != 19 || s[4] != '-' || s[7] != '-' || s[10] != ' ' || s[13] != ':' || s[16] != ':' { return (); }
    let d = ();
    try { d = date(s); } catch { return (); }
    if fmt(d) != s { return (); }
    s
}

// ---------------------------------------------------------------- slugs

fn hex2(n) {
    let digits = "0123456789abcdef";
    `${digits[n / 16]}${digits[n % 16]}`
}

// One char as percent-encoded lowercase UTF-8 octets.
fn pct(c) {
    let cp = c.to_int();
    if cp < 0x80 { return "%" + hex2(cp); }
    if cp < 0x800 { return "%" + hex2(0xC0 + (cp >> 6)) + "%" + hex2(0x80 + (cp & 0x3F)); }
    if cp < 0x10000 {
        return "%" + hex2(0xE0 + (cp >> 12)) + "%" + hex2(0x80 + ((cp >> 6) & 0x3F)) + "%" + hex2(0x80 + (cp & 0x3F));
    }
    "%" + hex2(0xF0 + (cp >> 18)) + "%" + hex2(0x80 + ((cp >> 12) & 0x3F)) + "%" + hex2(0x80 + ((cp >> 6) & 0x3F)) + "%" + hex2(0x80 + (cp & 0x3F))
}

// Base letters for U+00C0..U+00FF (lowercased; × is x, ÷ stays non-ASCII).
fn latin1_table() {
    ["a","a","a","a","a","a","ae","c","e","e","e","e","i","i","i","i",
     "d","n","o","o","o","o","o","x","o","u","u","u","u","y","th","ss",
     "a","a","a","a","a","a","ae","c","e","e","e","e","i","i","i","i",
     "d","n","o","o","o","o","o","","o","u","u","u","u","y","th","y"]
}

// Base letters for U+0100..U+017F, as runs [letters, count].
fn ext_a_table() {
    let runs = [["a",6],["c",8],["d",4],["e",10],["g",8],["h",4],["i",10],["ij",2],["j",2],["k",3],
                ["l",10],["n",9],["o",6],["oe",2],["r",6],["s",8],["t",6],["u",12],["w",2],["y",3],["z",6],["s",1]];
    let out = [];
    for r in runs { for i in 0..r[1] { out.push(r[0]); } }
    out
}

// WordPress's sanitize_title($text, '', 'save'): remove_accents + sanitize_title_with_dashes.
fn slugify(input) {
    if input == () { return ""; }
    let s = `${input}`;
    let l1 = latin1_table();
    let ea = ext_a_table();
    let out = "";
    let cs = s.to_chars();
    let i = 0;
    let n = cs.len();
    while i < n {
        let c = cs[i];
        let cp = c.to_int();
        i += 1;
        if c == '<' {                       // strip tags
            while i < n && cs[i] != '>' { i += 1; }
            i += 1;
            continue;
        }
        if c == '&' {                       // HTML entities removed
            let j = i;
            while j < n && j - i < 10 && cs[j] != ';' && cs[j] != ' ' && cs[j] != '&' { j += 1; }
            if j < n && cs[j] == ';' && j > i { i = j + 1; }
            continue;
        }
        if cp < 0x80 {
            if c >= 'A' && c <= 'Z' { out += `${c}`.to_lower(); }
            else if (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '_' || c == '-' { out += c; }
            else if c == ' ' || c == '\t' || c == '\n' || c == '\r' { out += " "; }
            else if c == '.' || c == '/' { out += "-"; }
            continue;
        }
        if cp >= 0xC0 && cp <= 0xFF {
            let r = l1[cp - 0xC0];
            if r == "" { out += pct(c); } else { out += r; }
            continue;
        }
        if cp >= 0x100 && cp <= 0x17F { out += ea[cp - 0x100]; continue; }
        if cp == 0xA0 || cp == 0x2013 || cp == 0x2014 { out += "-"; continue; }
        if [0xA1, 0xBF, 0xAB, 0xBB, 0x2039, 0x203A, 0x2018, 0x2019, 0x201A, 0x201C, 0x201D, 0x201E,
            0xA9, 0xAE, 0xB0, 0x2026, 0x2122, 0xB4, 0x200B, 0x200C, 0x200D, 0xFEFF, 0x2032, 0x2033].contains(cp) {
            continue;
        }
        out += pct(c);
    }
    // whitespace -> '-', collapse '-', trim '-'
    let res = "";
    let prev_dash = true;
    for c in out.to_chars() {
        let d = if c == ' ' { '-' } else { c };
        if d == '-' {
            if !prev_dash { res += "-"; }
            prev_dash = true;
        } else {
            res += d;
            prev_dash = false;
        }
    }
    while res.ends_with("-") { res.truncate(res.len() - 1); }
    if res.len() > 200 {
        res.truncate(200);
        while res.ends_with("-") { res.truncate(res.len() - 1); }
    }
    res
}

fn is_digits(s) {
    if s == "" { return false; }
    for c in s.to_chars() { if c < '0' || c > '9' { return false; } }
    true
}

fn slug_conflicts_with_date_archive(db, slug) {
    if !is_digits(slug) { return false; }
    let ps = option(db, "permalink_structure", "");
    if ps == "" { return false; }
    let parts = [];
    for p in ps.split("/") { if p != "" { parts.push(p); } }
    let idx = parts.index_of("%postname%");
    if idx < 0 { return false; }
    let num = parse_int(slug);
    if idx == 0 { return true; }
    if parts[idx - 1] == "%year%" && num < 13 { return true; }
    if parts[idx - 1] == "%monthnum%" && num < 32 { return true; }
    false
}

// `^(page)?\d+$`: refused as a page slug (it would read as a paged URL).
fn is_paged_slug(slug) {
    let s = if slug.starts_with("page") { slug.sub_string(4) } else { slug };
    is_digits(s)
}

fn post_slug_taken(db, slug, id, post_type, parent) {
    if ["feed", "rdf", "rss", "rss2", "atom", "embed"].contains(slug) { return true; }
    if post_type == "page" && is_paged_slug(slug) { return true; }
    let q = db.post.where("post_name", slug);
    if post_type == "attachment" {
        // attachments are unique across every type
    } else if post_type == "page" {
        // pages: unique among pages and attachments with the same parent (02 page-attributes.md)
        q = q.where("post_type", "in", ["page", "attachment"]).where("post_parent", parent);
    } else {
        q = q.where("post_type", post_type);
    }
    for r in q.list() {
        if r.ID == id { continue; }
        return true;
    }
    if post_type == "post" && slug_conflicts_with_date_archive(db, slug) { return true; }
    false
}

fn truncate_slug(slug, len) {
    if slug.len() <= len { return slug; }
    let s = slug;
    s.truncate(len);
    while s.ends_with("-") { s.truncate(s.len() - 1); }
    s
}

// wp_unique_post_slug. Drafts, pending posts and auto-drafts keep their slug as is.
fn unique_post_slug(db, slug, id, status, post_type, parent) {
    if slug == "" || is_floating_status(status) { return slug; }
    if !post_slug_taken(db, slug, id, post_type, parent) { return slug; }
    let n = 2;
    loop {
        let alt = truncate_slug(slug, 200 - (`${n}`.len() + 1)) + "-" + n;
        if !post_slug_taken(db, alt, id, post_type, parent) { return alt; }
        n += 1;
    }
}

// Trashed posts (any type, not `id`) holding `slug` give it up.
fn free_trashed_slug(db, slug, id) {
    if slug == "" { return; }
    for r in db.post.where("post_status", "trash").where("post_name", slug).list() {
        if r.ID == id { continue; }
        let base = slug;
        if base.len() > 191 { base.truncate(191); }
        db.meta.insert(#{ post_id: r.ID, meta_key: "_wp_desired_post_slug", meta_value: slug });
        db.post.patch(r.ID, #{ post_name: base + "__trashed" });
    }
}

// ---------------------------------------------------------------- post meta

fn post_meta(db, post_id, key) {
    let r = db.meta.where("post_id", post_id).where("meta_key", key).first();
    if r == () { () } else { r.meta_value }
}

fn set_post_meta(db, post_id, key, value) {
    let r = db.meta.where("post_id", post_id).where("meta_key", key).first();
    if r == () {
        db.meta.insert(#{ post_id: post_id, meta_key: key, meta_value: value });
    } else if text(r.meta_value) != `${value}` {
        db.meta.patch(r.meta_id, #{ meta_value: value });
    }
}

fn add_post_meta(db, post_id, key, value) {
    db.meta.insert(#{ post_id: post_id, meta_key: key, meta_value: value });
}

fn delete_post_meta(db, post_id, key) {
    delete_rows(db.meta.where("post_id", post_id).where("meta_key", key), db.meta)
}

// ---------------------------------------------------------------- user meta

fn user_meta(db, user_id, key) {
    let r = db.usermeta.where("user_id", user_id).where("meta_key", key).first();
    if r == () { () } else { r.meta_value }
}

fn set_user_meta(db, user_id, key, value) {
    let r = db.usermeta.where("user_id", user_id).where("meta_key", key).first();
    if r == () {
        db.usermeta.insert(#{ user_id: user_id, meta_key: key, meta_value: value });
    } else if text(r.meta_value) != `${value}` {
        db.usermeta.patch(r.umeta_id, #{ meta_value: value });
    }
}

// ---------------------------------------------------------------- sticky_posts

fn sticky_ids(db) {
    let v = option(db, "sticky_posts", "");
    if v == "" { return []; }
    let out = [];
    try {
        let a = php::unserialize(v);
        if type_of(a) == "array" {
            for x in a { let n = parse_int(`${x}`); if !out.contains(n) { out.push(n); } }
        } else if type_of(a) == "map" {
            for k in a.keys() { let n = parse_int(`${a[k]}`); if !out.contains(n) { out.push(n); } }
        }
    } catch { return []; }
    out
}

fn is_sticky(db, id) { sticky_ids(db).contains(id) }

fn stick(db, id) {
    let ids = sticky_ids(db);
    if ids.contains(id) && option(db, "sticky_posts", "") != "" { return; }
    if !ids.contains(id) { ids.push(id); }
    set_option(db, "sticky_posts", php::serialize(ids));
}

fn unstick(db, id) {
    let ids = sticky_ids(db);
    if !ids.contains(id) { return; }
    let out = [];
    for x in ids { if x != id { out.push(x); } }
    set_option(db, "sticky_posts", php::serialize(out));
}

// ---------------------------------------------------------------- terms

// The term_taxonomy ids a post belongs to (every taxonomy).
fn post_term_ids(rel, post_id) {
    let out = [];
    for r in rel.where("object_id", post_id).list() { out.push(r.term_taxonomy_id); }
    out
}

// The post's term_taxonomy ids in one taxonomy.
fn post_tax_ids(db, post_id, taxonomy) {
    let all = post_term_ids(db.rel, post_id);
    if all.len() == 0 { return []; }
    let out = [];
    for t in db.tax.where("term_taxonomy_id", "in", all).list() {
        if t.taxonomy == taxonomy { out.push(t.term_taxonomy_id); }
    }
    out
}

fn default_category_tt(db) {
    let tid = parse_int(option(db, "default_category", "1"));
    let t = db.tax.where("term_id", tid).where("taxonomy", "category").first();
    if t == () { 0 } else { t.term_taxonomy_id }
}

// Make the post's relationships in `taxonomy` exactly `tt_ids`. Returns the tt ids added or removed.
fn set_post_terms(db, post_id, taxonomy, tt_ids) {
    let changed = [];
    let current = post_tax_ids(db, post_id, taxonomy);
    for tt in current {
        if !tt_ids.contains(tt) {
            delete_rows(db.rel.where("object_id", post_id).where("term_taxonomy_id", tt), db.rel);
            changed.push(tt);
        }
    }
    for tt in tt_ids {
        if !current.contains(tt) {
            db.rel.insert(#{ object_id: post_id, term_taxonomy_id: tt, term_order: 0 });
            changed.push(tt);
        }
    }
    changed
}

// term_taxonomy.count = published posts of type `post` in the term (_update_post_term_count).
fn recount_terms(db, tt_ids) {
    let seen = [];
    for tt in tt_ids {
        if seen.contains(tt) { continue; }
        seen.push(tt);
        let t = db.tax.get(tt);
        if t == () { continue; }
        let objs = [];
        for r in db.rel.where("term_taxonomy_id", tt).list() { objs.push(r.object_id); }
        let n = if objs.len() == 0 { 0 } else {
            db.post.where("ID", "in", objs).where("post_type", "post").where("post_status", "publish").count()
        };
        if t.count != n { db.tax.patch(tt, #{ count: n }); }
    }
}

// A slug used by another term (not `term_id`) of the taxonomy?
fn term_slug_taken(db, slug, taxonomy, term_id) {
    for t in db.term.where("slug", slug).list() {
        if t.term_id == term_id { continue; }
        if db.tax.where("term_id", t.term_id).where("taxonomy", taxonomy).count() > 0 { return true; }
    }
    false
}

// wp_unique_term_slug: a child category first takes its parents' slugs, then -2, -3, ...
fn unique_term_slug(db, slug, taxonomy, parent_term_id, term_id) {
    if !term_slug_taken(db, slug, taxonomy, term_id) { return slug; }
    let s = slug;
    let p = parent_term_id;
    while p != 0 && p != () {
        let pt = db.term.get(p);
        if pt == () { break; }
        s = s + "-" + pt.slug;
        if !term_slug_taken(db, s, taxonomy, term_id) { return s; }
        let ptax = db.tax.where("term_id", p).where("taxonomy", taxonomy).first();
        if ptax == () { break; }
        p = ptax.parent;
    }
    let n = 2;
    loop {
        let alt = s + "-" + n;
        if !term_slug_taken(db, alt, taxonomy, term_id) { return alt; }
        n += 1;
    }
}

// A term of the taxonomy named `name` (case-insensitive) at `parent_term_id` (any level for
// non-hierarchical taxonomies, parent_term_id = ()). Returns its term_taxonomy row or ().
fn find_term_by_name(db, taxonomy, name, parent_term_id, except_term_id) {
    let lname = name.to_lower();
    for t in db.term.where("name", "like", name).list() {
        if `${t.name}`.to_lower() != lname || t.term_id == except_term_id { continue; }
        let q = db.tax.where("term_id", t.term_id).where("taxonomy", taxonomy);
        if parent_term_id != () { q = q.where("parent", parent_term_id); }
        let tx = q.first();
        if tx != () { return tx; }
    }
    ()
}

fn strip_tags(s) {
    let out = "";
    let inside = false;
    for c in `${s}`.to_chars() {
        if c == '<' { inside = true; } else if c == '>' && inside { inside = false; } else if !inside { out += c; }
    }
    out
}

// wp_insert_term. Returns #{ id: tt id, term_id }. Errors as WordPress's texts.
fn term_insert(db, taxonomy, name, slug, parent_term_id, description) {
    let nm = strip_tags(text(name));
    nm.trim();
    if nm == "" { fail("A name is required for this term."); }
    let parent = if parent_term_id == () { 0 } else { parent_term_id };
    if parent != 0 && db.tax.where("term_id", parent).where("taxonomy", taxonomy).count() == 0 {
        fail("Parent term does not exist.");
    }
    let wanted = slugify(if text(slug) == "" { nm } else { text(slug) });
    let hierarchical = taxonomy == "category";
    let dup = find_term_by_name(db, taxonomy, nm, if hierarchical { parent } else { () }, ());
    if dup != () {
        let dup_term = db.term.get(dup.term_id);
        // a different, free slug given explicitly lets the same name in
        if text(slug) == "" || term_slug_taken(db, wanted, taxonomy, ()) || dup_term.slug == wanted {
            if hierarchical { fail("A term with the name provided already exists with this parent."); }
            fail("A term with the name provided already exists in this taxonomy.");
        }
    }
    let final_slug = unique_term_slug(db, wanted, taxonomy, parent, ());
    let term_id = db.term.insert(#{ name: nm, slug: final_slug, term_group: 0 });
    let tt = db.tax.insert(#{ term_id: term_id, taxonomy: taxonomy, description: text(description),
                              parent: parent, count: 0 });
    #{ id: tt, term_id: term_id }
}

// Tag names ("a, b") to term_taxonomy ids, creating missing tags.
fn tag_ids(db, names) {
    let out = [];
    if names == () { return out; }
    for part in `${names}`.split(",") {
        let nm = part;
        nm.trim();
        if nm == "" { continue; }
        let s = slugify(nm);
        let found = ();
        for t in db.term.where("slug", s).list() {
            let tx = db.tax.where("term_id", t.term_id).where("taxonomy", "post_tag").first();
            if tx != () { found = tx; break; }
        }
        if found == () { found = find_term_by_name(db, "post_tag", nm, (), ()); }
        let tt = if found == () { term_insert(db, "post_tag", nm, "", 0, "").id } else { found.term_taxonomy_id };
        if !out.contains(tt) { out.push(tt); }
    }
    out
}

// The post's tag names, comma-separated.
fn post_tag_names(db, post_id) {
    let names = [];
    for tt in post_tax_ids(db, post_id, "post_tag") {
        let t = db.tax.get(tt);
        let term = db.term.get(t.term_id);
        if term != () { names.push(`${term.name}`); }
    }
    names
}

// wp_delete_term for one term_taxonomy row. The caller refuses the default category.
fn term_delete(db, tt_id) {
    let t = db.tax.get(tt_id);
    if t == () { return false; }
    let taxonomy = t.taxonomy;
    let default_tt = if taxonomy == "category" { default_category_tt(db) } else { 0 };
    // children move up
    for c in db.tax.where("taxonomy", taxonomy).where("parent", t.term_id).list() {
        db.tax.patch(c.term_taxonomy_id, #{ parent: t.parent });
    }
    // posts lose the term; a category's only category becomes the default
    let objs = [];
    for r in db.rel.where("term_taxonomy_id", tt_id).list() { objs.push(r.object_id); }
    let touched = [tt_id];
    for obj in objs {
        let mine = post_tax_ids(db, obj, taxonomy);
        delete_rows(db.rel.where("object_id", obj).where("term_taxonomy_id", tt_id), db.rel);
        if default_tt != 0 && mine.len() == 1 && default_tt != tt_id {
            db.rel.insert(#{ object_id: obj, term_taxonomy_id: default_tt, term_order: 0 });
            if !touched.contains(default_tt) { touched.push(default_tt); }
        }
    }
    delete_rows(db.termmeta.where("term_id", t.term_id), db.termmeta);
    db.tax.delete(tt_id);
    if db.tax.where("term_id", t.term_id).count() == 0 { db.term.delete(t.term_id); }
    if default_tt != 0 { recount_terms(db, [default_tt]); }
    true
}

// Is `ancestor_term` the term itself or one of `term_id`'s ancestors? (loop check)
fn term_is_descendant(db, taxonomy, term_id, of_term_id) {
    let p = term_id;
    let guard = 0;
    while p != 0 && guard < 100 {
        if p == of_term_id { return true; }
        let tx = db.tax.where("term_id", p).where("taxonomy", taxonomy).first();
        if tx == () { return false; }
        p = tx.parent;
        guard += 1;
    }
    false
}

// ---------------------------------------------------------------- posts

fn post_columns() {
    ["post_title", "post_content", "post_excerpt", "post_password", "post_author", "comment_status",
     "ping_status", "post_parent", "menu_order", "post_content_filtered", "post_mime_type", "post_type"]
}

// ctx for write_post: #{ user_id, tz, clock, update_modified, keep_dates, date_gmt }.
fn post_ctx(db, user_id) {
    #{ user_id: user_id, tz: site_tz(db), clock: db.clock, update_modified: true, keep_dates: false, date_gmt: () }
}

// The guid WordPress gives a new row: `?page_id=N` for pages, `?p=N` otherwise.
fn guid_for(db, post_type, id) {
    option(db, "home", "") + (if post_type == "page" { "/?page_id=" } else { "/?p=" }) + id
}

// The auto-draft WordPress inserts when Add New opens (get_default_post_to_edit).
fn insert_auto_draft(db, author, ctx) { insert_auto_draft_of(db, author, ctx, "post") }

// Pages have no pings (02 page-attributes.md); their ping_status still takes the default.
fn insert_auto_draft_of(db, author, ctx, post_type) {
    let local = now_local(ctx.tz, ctx.clock);
    let id = db.post.insert(#{
        post_author: author, post_title: "Auto Draft", post_status: "auto-draft", post_type: post_type,
        post_name: "", post_content: "", post_excerpt: "", post_password: "", to_ping: "", pinged: "",
        post_content_filtered: "", post_mime_type: "", guid: "", post_parent: 0, menu_order: 0,
        comment_count: 0,
        post_date: local, post_date_gmt: zero_date(), post_modified: local, post_modified_gmt: zero_date(),
        comment_status: option(db, "default_comment_status", "open"),
        ping_status: option(db, "default_ping_status", "open"),
    });
    let pid = parse_int(`${id}`);
    db.post.patch(pid, #{ guid: guid_for(db, post_type, pid) });
    pid
}

// ---------------------------------------------------------------- pages (chunk 02)

// The copy's own theme's page templates (Twenty Twenty-Five's list). One place.
fn page_templates() {
    #{ "default": "Default template", "page-no-title": "Page No Title" }
}

fn check_page_template(slug) {
    if slug == () { return; }
    if !page_templates().contains(`${slug}`) { fail("Invalid page template."); }
}

// A page can't go under itself or one of its sub-pages; the parent must be a page.
fn check_page_parent(db, id, parent) {
    if parent == () || parent == 0 { return; }
    if parent == id { fail("A page can't be a sub-page of itself or of one of its sub-pages."); }
    let pp = db.post.get(parent);
    if pp == () || pp.post_type != "page" { fail("Choose a page as the parent."); }
    let p = pp.post_parent ?? 0;
    let guard = 0;
    while p != 0 && guard < 100 {
        if p == id { fail("A page can't be a sub-page of itself or of one of its sub-pages."); }
        let r = db.post.get(p);
        if r == () { break; }
        p = r.post_parent ?? 0;
        guard += 1;
    }
}

// The ids of `id` and its ancestors (for bulk edit's skip rule).
fn page_and_ancestors(db, id) {
    let out = [];
    let p = id;
    while p != 0 && out.len() < 100 && !out.contains(p) {
        out.push(p);
        let r = db.post.get(p);
        if r == () { break; }
        p = r.post_parent ?? 0;
    }
    out
}

// _reset_front_page_settings_for_post (page part). true when an option changed.
fn reset_front_page(db, id) {
    let changed = false;
    if option(db, "page_on_front", "0") == `${id}` {
        set_option_if_present(db, "show_on_front", "posts");
        set_option_if_present(db, "page_on_front", "0");
        changed = true;
    }
    if option(db, "page_for_posts", "0") == `${id}` {
        set_option_if_present(db, "page_for_posts", "0");
        changed = true;
    }
    changed
}

// _reset_privacy_policy_page_for_post (before a permanent delete only).
fn reset_privacy_page(db, id) {
    if option(db, "wp_page_for_privacy_policy", "0") == `${id}` {
        set_option_if_present(db, "wp_page_for_privacy_policy", "0");
    }
}

// A missing option is left missing (it reads as 0 anyway; 02 page-trash-delete.md).
fn set_option_if_present(db, name, value) {
    let r = db.option.where("option_name", name).first();
    if r != () && text(r.option_value) != value { db.option.patch(r.option_id, #{ option_value: value }); }
}

// The common save (wp_update_post + edit_post side effects). save-rules.md "wp::write_post".
fn write_post(db, id, changes, ctx) {
    let stored = db.post.get(id);
    if stored == () { fail("Sorry, you are not allowed to edit this item."); }
    let old_status = stored.post_status;
    let status = changes.post_status ?? old_status;
    if status == "auto-draft" && changes.post_status != "auto-draft" { status = "draft"; }
    let patch = #{};
    for k in post_columns() { if k in changes && changes[k] != () { patch[k] = changes[k]; } }
    if status == "private" { patch.post_password = ""; }

    // dates
    let date = db_date(stored.post_date);
    let gmt = db_date(stored.post_date_gmt);
    let stored_gmt = gmt;
    if changes.date_set == true {
        date = changes.post_date;
        if is_floating_status(status) && is_zero_date(stored_gmt) {
            gmt = zero_date();
        } else {
            gmt = ctx.date_gmt ?? local_to_gmt(date, ctx.tz, ());
        }
    } else if !ctx.keep_dates && is_floating_status(old_status) && is_zero_date(stored_gmt) {
        date = now_local(ctx.tz, ctx.clock);
        gmt = if is_floating_status(status) { zero_date() } else { now_gmt() };
    } else if !is_floating_status(status) && status != "trash" && is_zero_date(gmt) {
        gmt = local_to_gmt(date, ctx.tz, ());
    }

    // status flip
    let soon = fmt(now().add_seconds(60));
    if status == "publish" && !is_zero_date(gmt) && gmt >= soon { status = "future"; }
    else if status == "future" && !is_zero_date(gmt) && gmt < soon { status = "publish"; }
    patch.post_status = status;
    if status == "private" { patch.post_password = ""; }

    // slug
    let title = changes.post_title ?? text(stored.post_title);
    let slug = if "post_name" in changes && changes.post_name != () { slugify(changes.post_name) } else { text(stored.post_name) };
    if slug == "" && !is_floating_status(status) && status != "trash" { slug = slugify(title); }
    if status != "trash" && slug != "" {
        free_trashed_slug(db, slug, id);
        let as_status = changes.unique_as ?? status;
        slug = unique_post_slug(db, slug, id, as_status, stored.post_type, changes.post_parent ?? (stored.post_parent ?? 0));
    }
    if slug != text(stored.post_name) { patch.post_name = slug; }
    if date != db_date(stored.post_date) { patch.post_date = date; }
    if gmt != stored_gmt { patch.post_date_gmt = gmt; }

    if ctx.update_modified {
        patch.post_modified = now_local(ctx.tz, ctx.clock);
        patch.post_modified_gmt = now_gmt();
    }
    db.post.patch(id, patch);

    // terms (posts only; pages and others have no categories)
    let changed = [];
    if stored.post_type == "post" {
        let cats = changes.category_ids;
        if cats != () {
            let want = cats;
            if want.len() == 0 { let d = default_category_tt(db); if d != 0 { want = [d]; } }
            changed += set_post_terms(db, id, "category", want);
        } else if status != "auto-draft" && post_tax_ids(db, id, "category").len() == 0 {
            let d = default_category_tt(db);
            if d != 0 { changed += set_post_terms(db, id, "category", [d]); }
        }
        if changes.tag_ids != () {
            changed += set_post_terms(db, id, "post_tag", changes.tag_ids);
        } else if changes.tags != () {
            changed += set_post_terms(db, id, "post_tag", tag_ids(db, changes.tags));
        }
    }
    if status != old_status || changed.len() > 0 {
        let all = post_term_ids(db.rel, id);
        for c in changed { all.push(c); }
        recount_terms(db, all);
    }

    // guid
    if text(stored.guid) == "" { db.post.patch(id, #{ guid: guid_for(db, stored.post_type, id) }); }

    // page template (pages only; "default" included, as WordPress stores it)
    if changes.page_template != () && stored.post_type == "page" {
        set_post_meta(db, id, "_wp_page_template", changes.page_template);
    }

    // _wp_old_slug / _wp_old_date (published posts only)
    if status == "publish" && stored.post_type != "page" {
        let before = text(stored.post_name);
        if slug != before {
            let olds = [];
            for m in db.meta.where("post_id", id).where("meta_key", "_wp_old_slug").list() { olds.push(text(m.meta_value)); }
            if before != "" && !before.ends_with("__trashed") && !olds.contains(before) { add_post_meta(db, id, "_wp_old_slug", before); }
            if olds.contains(slug) {
                delete_rows(db.meta.where("post_id", id).where("meta_key", "_wp_old_slug").where("meta_value", slug), db.meta);
            }
        }
        let old_day = db_date(stored.post_date).sub_string(0, 10);
        let new_day = date.sub_string(0, 10);
        if old_day != new_day && !is_zero_date(stored.post_date) {
            let olds = [];
            for m in db.meta.where("post_id", id).where("meta_key", "_wp_old_date").list() { olds.push(text(m.meta_value)); }
            if !olds.contains(old_day) { add_post_meta(db, id, "_wp_old_date", old_day); }
            if olds.contains(new_day) {
                delete_rows(db.meta.where("post_id", id).where("meta_key", "_wp_old_date").where("meta_value", new_day), db.meta);
            }
        }
    }

    if ctx.user_id != () { set_post_meta(db, id, "_edit_last", `${ctx.user_id}`); }

    if changes.sticky == true { stick(db, id); }
    else if changes.sticky == false { unstick(db, id); }

    #{ id: id, post_status: status, post_name: slug, post_date: date }
}

// ---------------------------------------------------------------- comments of trashed posts (chunk 04)

fn trash_post_comments(comments, postmeta, post_id) {
    let list = comments.where("comment_post_ID", post_id).sort("comment_ID", "asc").list();
    if list.len() == 0 { return; }
    let statuses = #{};
    for c in list { statuses[`${c.comment_ID}`] = text(c.comment_approved); }
    postmeta.insert(#{ post_id: post_id, meta_key: "_wp_trash_meta_comments_status", meta_value: php::serialize(statuses) });
    for c in list {
        if text(c.comment_approved) != "post-trashed" { comments.patch(c.comment_ID, #{ comment_approved: "post-trashed" }); }
    }
}

fn untrash_post_comments(comments, postmeta, post_id) {
    let rows = postmeta.where("post_id", post_id).where("meta_key", "_wp_trash_meta_comments_status").list();
    if rows.len() == 0 { return; }
    let statuses = #{};
    try { statuses = php::unserialize(text(rows[0].meta_value)); } catch { statuses = #{}; }
    if type_of(statuses) == "map" {
        for k in statuses.keys() {
            let cid = parse_int(k);
            let st = `${statuses[k]}`;
            if st == "post-trashed" { st = "0"; }
            let c = comments.get(cid);
            if c != () && c.comment_post_ID == post_id { comments.patch(cid, #{ comment_approved: st }); }
        }
    }
    delete_rows(postmeta.where("post_id", post_id).where("meta_key", "_wp_trash_meta_comments_status"), postmeta);
}

// ---------------------------------------------------------------- trash, restore, delete

// wp_trash_post. true when trashed; skips a missing post or one already in the Trash.
fn trash_post(db, id, ctx) {
    let p = db.post.get(id);
    if p == () || p.post_status == "trash" { return false; }
    delete_post_meta(db, id, "_wp_trash_meta_status");
    delete_post_meta(db, id, "_wp_trash_meta_time");
    add_post_meta(db, id, "_wp_trash_meta_status", text(p.post_status));
    add_post_meta(db, id, "_wp_trash_meta_time", now().format("%s"));
    let slug = text(p.post_name);
    if slug != "" && !slug.ends_with("__trashed") {
        delete_post_meta(db, id, "_wp_desired_post_slug");
        add_post_meta(db, id, "_wp_desired_post_slug", slug);
        let base = slug;
        if base.len() > 191 { base.truncate(191); }
        db.post.patch(id, #{ post_name: base + "__trashed" });
    }
    let c = ctx;
    c.keep_dates = true;
    c.user_id = ();
    write_post(db, id, #{ post_status: "trash" }, c);
    // wp_trash_post goes through wp_update_post: a revision when the post has none yet (08)
    save_revision(db, id, ctx.user_id);
    trash_post_comments(db.comment, db.meta, id);
    if p.post_type == "page" { reset_front_page(db, id); }
    true
}

// wp_untrash_post. status () = draft (WordPress 5.6+). true when restored.
fn untrash_post(db, id, status, ctx) {
    let p = db.post.get(id);
    if p == () || p.post_status != "trash" { return false; }
    let new_status = if status == () || status == "" { "draft" } else { status };
    delete_post_meta(db, id, "_wp_trash_meta_status");
    delete_post_meta(db, id, "_wp_trash_meta_time");
    let desired = post_meta(db, id, "_wp_desired_post_slug");
    let slug = text(p.post_name);
    if desired != () && text(desired) != "" {
        slug = text(desired);
    } else if slug.ends_with("__trashed") {
        slug.truncate(slug.len() - 9);
    }
    delete_post_meta(db, id, "_wp_desired_post_slug");
    if slug != text(p.post_name) { db.post.patch(id, #{ post_name: slug }); }
    let c = ctx;
    c.keep_dates = true;
    c.user_id = ();
    write_post(db, id, #{ post_status: new_status }, c);
    save_revision(db, id, ctx.user_id);
    untrash_post_comments(db.comment, db.meta, id);
    true
}

// wp_delete_post(id, true): everything that belongs to the post, then the row.
fn delete_post(db, id) {
    let p = db.post.get(id);
    if p == () { return false; }
    unstick(db, id);
    if p.post_type == "page" {
        reset_front_page(db, id);
        reset_privacy_page(db, id);
    }
    // term relationships, counts recounted
    let terms = post_term_ids(db.rel, id);
    delete_rows(db.rel.where("object_id", id), db.rel);
    // revisions and their meta
    for r in db.post.where("post_type", "revision").where("post_parent", id).list() {
        delete_rows(db.meta.where("post_id", r.ID), db.meta);
        db.post.delete(r.ID);
    }
    // attachments and same-type children move to the deleted post's parent
    let parent = p.post_parent ?? 0;
    for c in db.post.where("post_parent", id).where("post_type", "in", ["attachment", p.post_type]).list() {
        db.post.patch(c.ID, #{ post_parent: parent });
    }
    // comments and their meta
    let cids = [];
    for c in db.comment.where("comment_post_ID", id).list() { cids.push(c.comment_ID); }
    if cids.len() > 0 {
        delete_rows(db.commentmeta.where("comment_id", "in", cids), db.commentmeta);
        for cid in cids { db.comment.delete(cid); }
    }
    // nav menu items pointing at the post (chunk 09 owns menus)
    for m in db.meta.where("meta_key", "_menu_item_object_id").where("meta_value", `${id}`).list() {
        let item = db.post.get(m.post_id);
        if item == () || item.post_type != "nav_menu_item" { continue; }
        if text(post_meta(db, m.post_id, "_menu_item_type")) != "post_type" { continue; }
        delete_rows(db.rel.where("object_id", m.post_id), db.rel);
        delete_rows(db.meta.where("post_id", m.post_id), db.meta);
        db.post.delete(m.post_id);
    }
    delete_rows(db.meta.where("post_id", id), db.meta);
    db.post.delete(id);
    recount_terms(db, terms);
    true
}

// check_and_publish_future_post + wp_publish_post: only post_status changes (no
// post_modified, slug or _edit_last); no category -> the default one; guid filled; counts
// recounted. Idempotent: false when the post isn't scheduled or isn't due yet.
fn publish_due(db, id) {
    let p = db.post.get(id);
    if p == () || p.post_status != "future" { return false; }
    if !is_zero_date(p.post_date_gmt) && p.post_date_gmt > now_gmt() { return false; }
    if p.post_type == "post" && post_tax_ids(db, id, "category").len() == 0 {
        let d = default_category_tt(db);
        if d != 0 { db.rel.insert(#{ object_id: id, term_taxonomy_id: d, term_order: 0 }); }
    }
    let patch = #{ post_status: "publish" };
    if text(p.guid) == "" { patch.guid = option(db, "home", "") + "/?p=" + id; }
    db.post.patch(id, patch);
    recount_terms(db, post_term_ids(db.rel, id));
    true
}

// Name chunk 05's user_delete expects.
fn delete_post_rows(db, id) { delete_post(db, id) }

// ---------------------------------------------------------------- constants (chunk 08)
// WordPress's wp-config.php constants, in one place. The reference defines none of them, so
// WordPress's defaults. The cleanup query tables repeat 7 and 30 in SQL: keep them in step.

fn revisions_to_keep() { -1 }   // WP_POST_REVISIONS: -1 unlimited, 0 off, N keep N
fn empty_trash_days() { 30 }    // EMPTY_TRASH_DAYS
fn auto_draft_days() { 7 }      // wp_delete_auto_drafts
fn autosave_interval() { 60 }   // AUTOSAVE_INTERVAL (seconds)
fn lock_window() { 150 }        // wp_check_post_lock_window (seconds)

fn unix_now() { parse_int(now().format("%s")) }

// ---------------------------------------------------------------- revisions (chunk 08)
// Spec: agents/chunks/08-revisions/notes/revision-on-save.md, autosave.md, compare-screen.md.
// db needs post, meta, option (guid); every save action that UPDATES a post, page,
// wp_navigation or wp_global_styles row calls save_revision after its own writes.

// normalize_whitespace(): trim; CR -> LF; runs of LF -> one LF; runs of spaces/tabs -> one space.
fn normalize_ws(v) {
    let s = text(v);
    s.trim();
    s.replace("\r", "\n");
    let out = "";
    let prev = "";
    for c in s.chars() {
        if c == '\n' {
            if prev != "n" { out += "\n"; }
            prev = "n";
        } else if c == ' ' || c == '\t' {
            if prev != "s" { out += " "; }
            prev = "s";
        } else {
            out += c;
            prev = "";
        }
    }
    out
}

fn revision_types() {
    ["post", "page", "wp_navigation", "wp_global_styles", "wp_block", "wp_template", "wp_template_part"]
}

fn revision_fields() { ["post_title", "post_content", "post_excerpt"] }

fn pad_id(id) {
    let s = `${id}`;
    while s.len() < 20 { s = "0" + s; }
    s
}

// Every revision row (autosaves included) of a post, oldest first (post_date, ID).
fn post_revisions(db, post_id) {
    let by = #{};
    let keys = [];
    for r in db.post.where("post_parent", post_id).where("post_type", "revision").list() {
        let k = db_date(r.post_date) + "|" + pad_id(r.ID);
        by[k] = r;
        keys.push(k);
    }
    keys.sort();
    let out = [];
    for k in keys { out.push(by[k]); }
    out
}

fn is_autosave_of(r, post_id) { text(r.post_name).starts_with(`${post_id}-autosave`) }

// The meta values of one key as one comparable text (normalized, in meta_id order).
fn meta_text(db, post_id, key) {
    let out = "";
    for m in db.meta.where("post_id", post_id).where("meta_key", key).sort("meta_id", "asc").list() {
        out += normalize_ws(m.meta_value) + "\u0001";
    }
    out
}

fn fields_differ(a, b) {
    for f in revision_fields() {
        if normalize_ws(a[f]) != normalize_ws(b[f]) { return true; }
    }
    false
}

// _wp_put_post_revision's row: fields copied, the rest as wp_insert_post fills a revision.
fn insert_revision_row(db, fields, parent_id, name, author, date, date_gmt) {
    let id = db.post.insert(#{
        post_author: author, post_date: date, post_date_gmt: date_gmt,
        post_modified: date, post_modified_gmt: date_gmt,
        post_title: text(fields.post_title), post_content: text(fields.post_content),
        post_excerpt: text(fields.post_excerpt),
        post_status: "inherit", post_type: "revision", post_name: name, post_parent: parent_id,
        comment_status: "closed", ping_status: "closed", post_password: "", to_ping: "", pinged: "",
        post_content_filtered: "", post_mime_type: "", menu_order: 0, comment_count: 0, guid: "",
    });
    let rid = parse_int(`${id}`);
    db.post.patch(rid, #{ guid: option(db, "home", "") + "/?p=" + rid });
    rid
}

// wp_save_post_revision. Returns the new revision id, or () when none is written.
fn save_revision(db, post_id, user_id) {
    let p = db.post.get(post_id);
    if p == () { return (); }
    if !revision_types().contains(text(p.post_type)) { return (); }
    if text(p.post_status) == "auto-draft" { return (); }
    let keep = revisions_to_keep();
    if keep == 0 { return (); }
    let revs = post_revisions(db, post_id);
    let latest = ();
    let i = revs.len() - 1;
    while i >= 0 {
        if text(revs[i].post_name).starts_with(`${post_id}-revision`) { latest = revs[i]; break; }
        i -= 1;
    }
    if latest != () {
        let changed = fields_differ(p, latest);
        if !changed && meta_text(db, post_id, "footnotes") != meta_text(db, latest.ID, "footnotes") { changed = true; }
        if !changed { return (); }
    }
    let author = if user_id == () { 0 } else { user_id };
    let rid = insert_revision_row(db, p, post_id, `${post_id}-revision-v1`, author,
                                  db_date(p.post_modified), db_date(p.post_modified_gmt));
    for m in db.meta.where("post_id", post_id).where("meta_key", "footnotes").list() {
        db.meta.insert(#{ post_id: rid, meta_key: "footnotes", meta_value: m.meta_value });
    }
    if keep > 0 { prune_revisions(db, post_id, keep); }
    rid
}

// The revisions limit: of the oldest (count - keep) revisions, every one that is not an
// autosave is deleted (autosaves are skipped, not replaced). Returns how many went.
fn prune_revisions(db, post_id, keep) {
    let revs = post_revisions(db, post_id);
    let n = revs.len() - keep;
    let gone = 0;
    let i = 0;
    while i < n {
        let r = revs[i];
        i += 1;
        if text(r.post_name).contains("autosave") { continue; }
        delete_revision(db, r.ID);
        gone += 1;
    }
    gone
}

// wp_delete_post_revision: the revision's meta, then the row.
fn delete_revision(db, rid) {
    delete_rows(db.meta.where("post_id", rid), db.meta);
    db.post.delete(rid);
}

// wp_get_post_autosave: the newest `<id>-autosave-v1` row (of `user_id`, or anyone's with ()).
fn autosave_of(db, post_id, user_id) {
    let found = ();
    for r in post_revisions(db, post_id) {
        if text(r.post_name) != `${post_id}-autosave-v1` { continue; }
        if user_id != () && (r.post_author ?? 0) != user_id { continue; }
        found = r;
    }
    found
}

// wp_create_post_autosave. fields: #{ post_title, post_content, post_excerpt }.
// Returns #{ kind: "autosave" | "none", id }.
fn upsert_autosave(db, post_id, fields, user_id, tz, clock) {
    let p = db.post.get(post_id);
    let m = modified_now(tz, clock);
    let a = autosave_of(db, post_id, user_id);
    if a != () {
        if !fields_differ(fields, p) {
            delete_revision(db, a.ID);
            return #{ kind: "none", id: 0 };
        }
        db.post.patch(a.ID, #{
            post_author: user_id,
            post_title: text(fields.post_title), post_content: text(fields.post_content),
            post_excerpt: text(fields.post_excerpt),
            post_date: m.post_modified, post_date_gmt: m.post_modified_gmt,
            post_modified: m.post_modified, post_modified_gmt: m.post_modified_gmt,
        });
        return #{ kind: "autosave", id: a.ID };
    }
    let rid = insert_revision_row(db, fields, post_id, `${post_id}-autosave-v1`, user_id,
                                  m.post_modified, m.post_modified_gmt);
    #{ kind: "autosave", id: rid }
}

// ---------------------------------------------------------------- edit lock (chunk 08)
// Spec: agents/chunks/08-revisions/notes/post-lock.md. _edit_lock = "<unix time>:<user id>".

// wp_check_post_lock: the user holding the lock when it is someone other than user_id and
// younger than lock_window(); else (). db needs meta and user.
fn lock_holder(db, post_id, user_id) {
    let v = post_meta(db, post_id, "_edit_lock");
    if v == () { return (); }
    let parts = text(v).split(":");
    let t = 0;
    try { t = parse_int(parts[0]); } catch { return (); }
    let u = 0;
    if parts.len() > 1 {
        try { u = parse_int(parts[1]); } catch { return (); }
    } else {
        let last = post_meta(db, post_id, "_edit_last");
        if last == () { return (); }
        try { u = parse_int(text(last)); } catch { return (); }
    }
    if u == 0 { return (); }
    if db.user != () && db.user.get(u) == () { return (); }
    if t > unix_now() - lock_window() && u != user_id { u } else { () }
}

fn user_name(db, user_id) {
    if db.user == () { return ""; }
    let u = db.user.get(user_id);
    if u == () { "" } else { text(u.display_name) }
}

// wp_set_post_lock.
fn set_lock(db, post_id, user_id) {
    set_post_meta(db, post_id, "_edit_lock", `${unix_now()}:${user_id}`);
}

// ---------------------------------------------------------------- global styles (chunk 11)
// Spec: agents/chunks/11-appearance/notes/style-variations.md. db needs post, rel, tax, term,
// option, clock.

// urlencode for a stylesheet name (letters, digits, "-", "_", "." kept).
fn urlencode(s) {
    let out = "";
    for c in text(s).chars() {
        if (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '-' || c == '_' || c == '.' {
            out += c;
        } else if c == ' ' { out += "+"; } else {
            let p = pct(c);
            out += p.to_upper();
        }
    }
    out
}

// The wp_theme term_taxonomy_id named `stylesheet`, or 0.
fn theme_term_tt(db, stylesheet) {
    for t in db.term.where("name", stylesheet).list() {
        let tt = db.tax.where("term_id", t.term_id).where("taxonomy", "wp_theme").first();
        if tt != () { return tt.term_taxonomy_id; }
    }
    0
}

// get_user_data_from_wp_global_styles: the newest published wp_global_styles post in the
// stylesheet's wp_theme term, or ().
fn find_global_styles_post(db, stylesheet) {
    let tt = theme_term_tt(db, stylesheet);
    if tt == 0 { return (); }
    let best = ();
    for r in db.rel.where("term_taxonomy_id", tt).list() {
        let p = db.post.get(r.object_id);
        if p == () || p.post_type != "wp_global_styles" || p.post_status != "publish" { continue; }
        if best == () || db_date(p.post_date) > db_date(best.post_date)
           || (db_date(p.post_date) == db_date(best.post_date) && p.ID > best.ID) { best = p; }
    }
    best
}

// The user's styles post, created as WordPress creates it on demand (with its wp_theme term).
// Returns its ID.
fn ensure_global_styles_post(db, stylesheet, user_id) {
    let found = find_global_styles_post(db, stylesheet);
    if found != () { return found.ID; }
    let tt = theme_term_tt(db, stylesheet);
    if tt == 0 {
        let tid = parse_int(`${db.term.insert(#{ name: stylesheet, slug: stylesheet, term_group: 0 })}`);
        tt = parse_int(`${db.tax.insert(#{ term_id: tid, taxonomy: "wp_theme", description: "", parent: 0, count: 0 })}`);
    }
    let tz = site_tz(db);
    let local = now_local(tz, db.clock);
    let gmt = now_gmt();
    let nid = db.post.insert(#{
        post_author: user_id, post_title: "Custom Styles", post_status: "publish", post_type: "wp_global_styles",
        post_name: "wp-global-styles-" + urlencode(stylesheet),
        post_content: "{\"version\": 3, \"isGlobalStylesUserThemeJSON\": true }",
        post_excerpt: "", post_password: "", to_ping: "", pinged: "", post_content_filtered: "",
        post_mime_type: "", guid: "", post_parent: 0, menu_order: 0, comment_count: 0,
        post_date: local, post_date_gmt: gmt, post_modified: local, post_modified_gmt: gmt,
        comment_status: "closed", ping_status: "closed",
    });
    let id = parse_int(`${nid}`);
    db.post.patch(id, #{ guid: guid_for(db, "wp_global_styles", id) });
    db.rel.insert(#{ object_id: id, term_taxonomy_id: tt, term_order: 0 });
    db.tax.patch(tt, #{ count: db.rel.where("term_taxonomy_id", tt).count() });
    id
}
