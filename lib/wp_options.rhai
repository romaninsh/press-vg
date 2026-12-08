// Settings: reading and writing wp_options as WordPress's update_option + sanitize_option do
// (chunk 06, notes/settings-common.md). Import as `wp_options`. `options` = table("option").
// Values are text; checkboxes are "1" / "" (WordPress's unticked value).

import "wp" as wp;

fn get(options, name) {
    let r = options.where("option_name", name).first();
    if r == () { () } else if r.option_value == () { "" } else { `${r.option_value}` }
}

// update_option: patch when present and different; insert with autoload "auto" (WordPress's
// default for a new option) when missing. Returns true when it wrote.
fn set(options, name, value) { set_with(options, name, value, "auto") }

fn set_with(options, name, value, autoload) {
    let v = `${value}`;
    let r = options.where("option_name", name).first();
    if r == () {
        options.insert(#{ option_name: name, option_value: v, autoload: autoload });
        return true;
    }
    let cur = if r.option_value == () { "" } else { `${r.option_value}` };
    if cur == v { return false; }
    options.patch(r.option_id, #{ option_value: v });
    true
}

fn delete(options, name) { wp::delete_rows(options.where("option_name", name), options) }

fn checkbox(v) { if v == true || v == "1" || v == 1 { "1" } else { "" } }

// absint
fn absint(v) {
    if v == () { return 0; }
    let s = `${v}`;
    s.trim();
    let n = 0;
    try { n = parse_int(s); } catch {
        try { n = parse_float(s).to_int(); } catch { n = 0; }
    }
    if n < 0 { -n } else { n }
}

// posts_per_page / posts_per_rss: (int), 0 or empty -> 1, below -1 -> its absolute value.
fn int_min1(v) {
    let n = 0;
    if v != () { try { n = parse_int(`${v}`); } catch { n = 0; } }
    if n == 0 { return 1; }
    if n < -1 { return -n; }
    n
}

// esc_html (blogname, blogdescription): & < > " ' as entities, existing entities kept.
fn esc_html(v) {
    let s = if v == () { "" } else { `${v}` };
    s.trim();
    let cs = s.to_chars();
    let out = "";
    let i = 0;
    while i < cs.len() {
        let c = cs[i];
        if c == '&' {
            let j = i + 1;
            while j < cs.len() && j - i < 12 && cs[j] != ';' && cs[j] != '&' && cs[j] != ' ' { j += 1; }
            if j < cs.len() && cs[j] == ';' && j > i + 1 { out += c; } else { out += "&amp;"; }
        } else if c == '<' { out += "&lt;"; }
        else if c == '>' { out += "&gt;"; }
        else if c == '"' { out += "&quot;"; }
        else if c == '\'' { out += "&#039;"; }
        else { out += c; }
        i += 1;
    }
    out
}

// date_format / time_format: strip_tags + wp_kses_data (no tags survive), trimmed.
fn text_kses(v) {
    let s = wp::strip_tags(if v == () { "" } else { `${v}` });
    s.trim();
    s
}

// Lines trimmed, empty and repeated lines dropped, joined with \n (moderation and
// disallowed keys).
fn lines(v) {
    let out = [];
    let s = if v == () { "" } else { `${v}` };
    for l in s.split("\n") {
        let x = l;
        x.trim();
        if x != "" && !out.contains(x) { out.push(x); }
    }
    let r = "";
    for x in out { if r != "" { r += "\n"; } r += x; }
    r
}

// WordPress rebuilds rewrite_rules on its next request when the option is empty
// (WP_Rewrite::wp_rewrite_rules), which is how flush_rewrite_rules leaves it.
fn clear_rewrite_rules(options) {
    if get(options, "rewrite_rules") == () { return false; }
    set(options, "rewrite_rules", "")
}

// The check every settings save starts with.
fn require_manage_options(caps) {
    if !wp::can(caps, "manage_options") { fail("Sorry, you are not allowed to manage options for this site."); }
}
