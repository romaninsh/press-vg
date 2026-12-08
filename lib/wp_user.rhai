// Users: the checks and sanitising WordPress applies when a user is added or edited
// (chunk 05, notes/add-user.md, edit-user-and-profile.md), shared by user_create and
// user_update, and is_email / url with chunk 06's settings. Import as `wp_user`.
// Helpers get handles passed in (users = table("user")).

import "wp" as wp;

// WordPress's own hash of the empty password ($wp$ bcrypt, made with wp_hash_password('') on
// the reference install, 2026-12-08): what wp_insert_user stores when no password is given.
// WordPress treats the person as "must reset the password" and nobody signs in to WordPress
// with it. Our sign-in accepts the shared demo password for everyone (FEEDBACK.md); user_pass
// is never written otherwise.
fn EMPTY_PASSWORD_HASH() { "$wp$2y$10$eQmci9OquS02CJRmJiXKnecxqeP4KjU81ZOawQmvvv7zhcWgA/sWC" }

fn t(v) { if v == () { "" } else { `${v}` } }

fn is_space(c) { c == ' ' || c == '\t' || c == '\n' || c == '\r' || c.to_int() == 11 || c.to_int() == 0 }

// Collapse every run of whitespace to one space and trim.
fn squash(s) {
    let out = "";
    let sp = false;
    for c in s.to_chars() {
        if is_space(c) { sp = true; continue; }
        if sp && out != "" { out += " "; }
        sp = false;
        out += c;
    }
    out
}

fn is_hex(c) { (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F') }

// Percent-encoded octets (%xx) removed, as sanitize_text_field / sanitize_user do.
fn strip_octets(s) {
    let cs = s.to_chars();
    let out = "";
    let i = 0;
    while i < cs.len() {
        if cs[i] == '%' && i + 2 < cs.len() && is_hex(cs[i + 1]) && is_hex(cs[i + 2]) { i += 3; continue; }
        out += cs[i];
        i += 1;
    }
    out
}

// wp_strip_all_tags: <script>/<style> with their content, then every tag.
fn strip_all_tags(s) {
    let out = "";
    let cs = s.to_chars();
    let n = cs.len();
    let i = 0;
    let low = s.to_lower().to_chars();
    while i < n {
        if cs[i] == '<' {
            // <script ...>...</script>, <style ...>...</style>
            for tag in ["script", "style"] {
                let open = "<" + tag;
                let k = 0;
                let ok = true;
                for ch in open.to_chars() { if i + k >= n || low[i + k] != ch { ok = false; break; } k += 1; }
                if ok {
                    let close = "</" + tag;
                    let j = i + k;
                    let found = -1;
                    while j < n {
                        let m = 0;
                        let hit = true;
                        for ch in close.to_chars() { if j + m >= n || low[j + m] != ch { hit = false; break; } m += 1; }
                        if hit { found = j; break; }
                        j += 1;
                    }
                    if found >= 0 {
                        let e = found;
                        while e < n && cs[e] != '>' { e += 1; }
                        i = e;
                        break;
                    }
                }
            }
            if i < n && cs[i] == '<' {
                let e = i;
                while e < n && cs[e] != '>' { e += 1; }
                if e < n { i = e + 1; continue; }
                out += cs[i];       // a lone '<' stays (escaped later)
                i += 1;
                continue;
            }
            i += 1;
            continue;
        }
        out += cs[i];
        i += 1;
    }
    out
}

// & < > escaped without double-encoding entities (_wp_specialchars, ENT_NOQUOTES) after
// wp_kses has normalised a lone & to &amp;.
fn escape_amp_lt_gt(s) {
    let cs = s.to_chars();
    let out = "";
    let i = 0;
    while i < cs.len() {
        let c = cs[i];
        if c == '&' {
            let j = i + 1;
            while j < cs.len() && j - i < 12 && cs[j] != ';' && cs[j] != '&' && !is_space(cs[j]) { j += 1; }
            if j < cs.len() && cs[j] == ';' && j > i + 1 { out += c; }
            else { out += "&amp;"; }
        } else if c == '<' { out += "&lt;"; }
        else if c == '>' { out += "&gt;"; }
        else { out += c; }
        i += 1;
    }
    out
}

// Names, nickname, display name: sanitize_text_field + wp_filter_kses + _wp_specialchars.
fn text_field(v) {
    let s = t(v);
    s = strip_all_tags(s);
    s = squash(s);
    let prev = "";
    while prev != s { prev = s; s = strip_octets(s); }
    s = squash(s);
    escape_amp_lt_gt(s)
}

// ---------------------------------------------------------------- usernames

fn login_char_ok(c) {
    (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9')
        || c == ' ' || c == '_' || c == '.' || c == '-' || c == '@'
}

// validate_username: the input must already be what sanitize_user(…, true) makes of it.
fn valid_login(login) {
    let s = t(login);
    if s == "" { return false; }
    for c in s.to_chars() { if !login_char_ok(c) { return false; } }
    if squash(s) != s { return false; }
    true
}

// A login taken by another user, without regard to case.
fn login_taken(users, login, except_id) {
    let l = login.to_lower();
    for u in users.where("user_login", "like", login).list() {
        if u.ID != except_id && t(u.user_login).to_lower() == l { return true; }
    }
    false
}

fn email_taken(users, email, except_id) {
    let l = email.to_lower();
    for u in users.where("user_email", "like", email).list() {
        if u.ID != except_id && t(u.user_email).to_lower() == l { return true; }
    }
    false
}

// user_nicename for a new user: sanitize_title of the first 50 characters of the login, then
// -2, -3, … while another login has it (the base cut to 49 - len(suffix)).
fn nicename(users, login) {
    let base_login = login;
    if base_login.len() > 50 { base_login.truncate(50); }
    let base = wp::slugify(base_login);
    if base == "" { base = login.to_lower(); }
    let taken = |n| {
        let hit = false;
        for u in users.where("user_nicename", n).list() { if t(u.user_login) != login { hit = true; break; } }
        hit
    };
    if !taken.call(base) { return base; }
    let k = 2;
    loop {
        let suffix = `${k}`;
        let b = base;
        let keep = 49 - suffix.len();
        if b.len() > keep { b.truncate(keep); }
        let alt = b + "-" + suffix;
        if !taken.call(alt) { return alt; }
        k += 1;
    }
}

// display_name for a new user.
fn display_name(first, last, login) {
    if first != "" && last != "" { return first + " " + last; }
    if first != "" { return first; }
    if last != "" { return last; }
    login
}

// The "Display name publicly as" choices, as WordPress lists them.
fn display_choices(nickname, login, first, last, current) {
    let out = [];
    for c in [nickname, login, first, last,
              if first != "" && last != "" { first + " " + last } else { "" },
              if first != "" && last != "" { last + " " + first } else { "" }] {
        if c != "" && !out.contains(c) { out.push(c); }
    }
    if current != "" && !out.contains(current) { out.insert(0, current); }
    out
}

// ---------------------------------------------------------------- email and URL

fn local_char_ok(c) {
    (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9')
        || "!#$%&'*+/=?^_`{|}~.-".contains(c)
}

// WordPress's is_email.
fn is_email(v) {
    let e = t(v);
    if e.len() < 6 { return false; }
    let at = e.index_of('@');
    if at < 1 { return false; }
    let local = e.sub_string(0, at);
    let domain = e.sub_string(at + 1);
    for c in local.to_chars() { if !local_char_ok(c) { return false; } }
    if domain.contains("..") { return false; }
    let d = domain;
    d.trim();
    while d.starts_with(".") { d = d.sub_string(1); }
    while d.ends_with(".") { d.truncate(d.len() - 1); }
    if d != domain { return false; }
    let subs = d.split(".");
    if subs.len() < 2 { return false; }
    for s in subs {
        let x = s;
        x.trim();
        while x.starts_with("-") { x = x.sub_string(1); }
        while x.ends_with("-") { x.truncate(x.len() - 1); }
        if x != s || x == "" { return false; }
        for c in x.to_chars() {
            if !((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '-') { return false; }
        }
    }
    true
}

fn sanitize_email(v) { let e = t(v); e.trim(); e }

fn url_char_ok(c) {
    (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9')
        || "-~+_.?#=!&;,/:%@$|*'()[]\\".contains(c) || c.to_int() >= 0x80
}

// sanitize_url (esc_url_raw): spaces to %20, other bad characters dropped, http:// added when
// the text has no protocol, unknown protocols give ''. '' and "http://" give ''.
fn sanitize_url(v) {
    let s = t(v);
    s.trim();
    if s == "" || s == "http://" { return ""; }
    let out = "";
    for c in s.to_chars() {
        if c == ' ' { out += "%20"; } else if url_char_ok(c) { out += c; }
    }
    if out == "" { return ""; }
    let first = out.sub_string(0, 1);
    if !out.contains(":") && !["/", "#", "?"].contains(first) { out = "http://" + out; }
    let colon = out.index_of(':');
    if colon > 0 {
        let proto = out.sub_string(0, colon).to_lower();
        let slash = out.index_of('/');
        if slash < 0 || colon < slash {
            if !["http", "https", "ftp", "ftps", "mailto", "news", "irc", "irc6", "ircs", "gopher", "nntp",
                 "feed", "telnet", "mms", "rtsp", "sms", "svn", "tel", "fax", "xmpp", "webcal", "urn"].contains(proto) {
                return "";
            }
        }
    }
    out
}

// The Biographical Info allow-list (pre_user_description: wp_filter_kses), trimmed.
fn description(v) {
    let s = t(v);
    s.trim();
    let r = html::sanitize(s, #{
        tags: ["a", "abbr", "acronym", "b", "blockquote", "cite", "code", "del", "em", "i", "q", "s", "strike", "strong"],
        attributes: ["href", "title", "rel", "target", "cite"],
    });
    r.trim();
    r
}

// ---------------------------------------------------------------- shared checks

// The person's role must be a key of wp_user_roles.
fn check_role(options, role) {
    if !wp::role_keys(options).contains(role) { fail("Sorry, you are not allowed to give users that role."); }
}

// Email: required, valid, unused by anyone else. Returns the sanitised value.
fn check_email(users, v, except_id) {
    let e = sanitize_email(v);
    if e == "" { fail("Error: Please enter an email address."); }
    if !is_email(e) { fail("Error: The email address is not correct."); }
    if email_taken(users, e, except_id) { fail("Error: This email is already registered. Please choose another one."); }
    e
}

fn check_url(v) {
    let u = sanitize_url(v);
    if u.len() > 100 { fail("Error: User URL may not be longer than 100 characters."); }
    u
}
