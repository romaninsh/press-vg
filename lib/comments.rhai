// Comment rules shared by the admin's comment actions (chunk 04) and, later, the public
// site's comment form (chunk 07). Specs: agents/chunks/04-comments/notes/*.md.
//
// Handles come in one map, as lib/wp.rhai's helpers take them:
//   let db = #{ comment: table("comment"), commentmeta: table("commentmeta"), post: table("post"),
//               meta: table("postmeta"), option: table("option"), clock: table("site_clock"),
//               user: table("user") };
// Statuses are WordPress's comment_approved values: "0" pending, "1" approved, "spam",
// "trash", "post-trashed". Dates are text `YYYY-MM-DD HH:MM:SS`.

import "wp" as wp;
import "wp_user" as wu;
import "php_serialize" as php;

fn trashed_post_message() {
    "You cannot edit this comment because the associated post is in the Trash. Please restore the post first, then try again."
}

// wp_update_comment_count_now for each post: approved comments, notes left out, pings counted.
fn recount(db, post_ids) {
    let seen = [];
    for pid in post_ids {
        if seen.contains(pid) { continue; }
        seen.push(pid);
        let p = db.post.get(pid);
        if p == () { continue; }
        let n = db.comment.where("comment_post_ID", pid).where("comment_approved", "1")
                  .where("comment_type", "!=", "note").count();
        if p.comment_count != n { db.post.patch(pid, #{ comment_count: n }); }
    }
}

// No action on a comment of a trashed post (wp-admin/comment.php), and edit_comment: the
// caller must be able to edit the comment's post (map_meta_cap, chunk 05). db.who is
// wp::who(...) from the action; without it (a trusted caller) only the Trash rule applies.
fn guard(db, c) {
    let p = db.post.get(c.comment_post_ID);
    if p != () && p.post_status == "trash" { fail(trashed_post_message()); }
    if db.who != () && !wp::can(db.who.caps, "*") {
        let ts = if p != () && p.post_status == "trash" { wp::post_meta(#{ meta: db.meta }, p.ID, "_wp_trash_meta_status") } else { "" };
        if p == () || !wp::can_edit_post(db.who.caps, db.who.me, p, ts, db.option) {
            fail("Sorry, you are not allowed to edit comments on this post.");
        }
    }
}

fn delete_meta(db, cid, key) {
    wp::delete_rows(db.commentmeta.where("comment_id", cid).where("meta_key", key), db.commentmeta)
}

// wp_spam_comment / wp_trash_comment: the status before, and when (unix seconds).
fn set_trash_meta(db, cid, previous) {
    delete_meta(db, cid, "_wp_trash_meta_status");
    delete_meta(db, cid, "_wp_trash_meta_time");
    db.commentmeta.insert(#{ comment_id: cid, meta_key: "_wp_trash_meta_status", meta_value: previous });
    db.commentmeta.insert(#{ comment_id: cid, meta_key: "_wp_trash_meta_time", meta_value: now().format("%s") });
}

// wp_unspam_comment / wp_untrash_comment: the remembered status ("0" when none), meta gone.
fn take_trash_meta(db, cid) {
    let r = db.commentmeta.where("comment_id", cid).where("meta_key", "_wp_trash_meta_status").first();
    let st = if r == () || r.meta_value == () || `${r.meta_value}` == "" { "0" } else { `${r.meta_value}` };
    delete_meta(db, cid, "_wp_trash_meta_status");
    delete_meta(db, cid, "_wp_trash_meta_time");
    st
}

// wp_delete_comment(force): replies move up a level, meta and row go.
fn delete_one(db, c) {
    let cid = c.comment_ID;
    let up = c.comment_parent ?? 0;
    for r in db.comment.where("comment_parent", cid).list() {
        db.comment.patch(r.comment_ID, #{ comment_parent: up });
    }
    wp::delete_rows(db.commentmeta.where("comment_id", cid), db.commentmeta);
    db.comment.delete(cid);
}

// One moderation step on one comment. op: approve, unapprove, spam, unspam, trash, restore,
// delete. true when something changed.
fn moderate_one(db, c, op) {
    let cid = c.comment_ID;
    let st = wp::text(c.comment_approved);
    if op == "approve" {
        if st == "1" { return true; }          // already approved: counts as done (questions Q6)
        db.comment.patch(cid, #{ comment_approved: "1" });
    } else if op == "unapprove" {
        if st == "0" { return true; }
        db.comment.patch(cid, #{ comment_approved: "0" });
    } else if op == "spam" {
        if st == "spam" { return false; }
        db.comment.patch(cid, #{ comment_approved: "spam" });
        set_trash_meta(db, cid, st);
    } else if op == "unspam" {
        if st != "spam" { return false; }
        db.comment.patch(cid, #{ comment_approved: take_trash_meta(db, cid) });
    } else if op == "trash" {
        if st == "trash" { return false; }
        db.comment.patch(cid, #{ comment_approved: "trash" });
        set_trash_meta(db, cid, st);
    } else if op == "restore" {
        if st != "trash" { return false; }
        db.comment.patch(cid, #{ comment_approved: take_trash_meta(db, cid) });
    } else if op == "delete" {
        // outside Spam and Trash a delete trashes (wp_delete_comment without force)
        if st != "spam" && st != "trash" { return moderate_one(db, c, "trash"); }
        delete_one(db, c);
    } else {
        fail(`Unknown comment action ${op}.`);
    }
    true
}

// The bulk form: unknown ids skipped, the trashed-post guard, one recount per touched post.
fn moderate(db, ids, op) {
    let done = [];
    let posts = [];
    for cid in ids {
        let c = db.comment.get(cid);
        if c == () { continue; }
        guard(db, c);
        if moderate_one(db, c, op) { done.push(cid); }
        if !posts.contains(c.comment_post_ID) { posts.push(c.comment_post_ID); }
    }
    recount(db, posts);
    #{ done: done.len(), ids: done }
}

// The ids of `cid`'s replies, all levels down.
fn descendant_ids(db, cid) {
    let out = [];
    let todo = [cid];
    while todo.len() > 0 && out.len() < 10000 {
        let x = todo.shift();
        for r in db.comment.where("comment_parent", x).list() {
            if !out.contains(r.comment_ID) { out.push(r.comment_ID); todo.push(r.comment_ID); }
        }
    }
    out
}

// Levels of a comment: 1 for top level.
fn level_of(db, cid) {
    let n = 1;
    let c = db.comment.get(cid);
    while c != () && (c.comment_parent ?? 0) != 0 && n < 1000 {
        n += 1;
        c = db.comment.get(c.comment_parent);
    }
    n
}

// How many levels the replies under `cid` add (0 without replies).
fn subtree_height(db, cid, guard_n) {
    if guard_n > 100 { return 0; }
    let h = 0;
    for r in db.comment.where("comment_parent", cid).list() {
        let x = 1 + subtree_height(db, r.comment_ID, guard_n + 1);
        if x > h { h = x; }
    }
    h
}

// edit_comment's parent rules (comment-edit.md), with WordPress's messages.
fn parent_check(db, c, new_parent, new_status) {
    if new_parent == () || new_parent == (c.comment_parent ?? 0) { return; }
    if wp::option(db, "thread_comments", "") != "1" {
        fail("The comment parent cannot be changed because threaded comments are disabled.");
    }
    if new_parent == 0 { return; }
    if new_parent == c.comment_ID { fail("A comment cannot be a reply to itself."); }
    let p = db.comment.get(new_parent);
    if p == () || p.comment_post_ID != c.comment_post_ID || wp::text(p.comment_type) != wp::text(c.comment_type) {
        fail("Invalid parent comment.");
    }
    let ps = wp::text(p.comment_approved);
    if ps != "0" && ps != "1" { fail("Invalid parent comment."); }
    if new_status == "1" && ps != "1" { fail("Invalid parent comment."); }
    if descendant_ids(db, c.comment_ID).contains(new_parent) {
        fail("A comment cannot be a reply to one of its own replies.");
    }
    let max = 5;
    try { max = parse_int(wp::option(db, "thread_comments_depth", "5")); } catch { max = 5; }
    if level_of(db, new_parent) + 1 + subtree_height(db, c.comment_ID, 0) > max {
        fail("The comment cannot be moved there because it or its replies would exceed the maximum threading depth.");
    }
}

// wp_new_comment + wp_allow_comment's duplicate check. f: comment_post_ID, comment_parent,
// comment_author, comment_author_email, comment_author_url, comment_content, user_id,
// comment_approved, comment_type?, comment_author_IP?, comment_agent?.
// The parent is kept only when it is approved or pending on the same post. Returns the id.
fn insert(db, f) {
    let post_id = f.comment_post_ID;
    let parent = kept_parent(db, post_id, f.comment_parent ?? 0);
    let author = wp::text(f.comment_author);
    let email = wp::text(f.comment_author_email);
    let content = wp::text(f.comment_content);
    duplicate_check(db, post_id, parent, author, email, content);
    let tz = wp::site_tz(db);
    let id = db.comment.insert(#{
        comment_post_ID: post_id, comment_parent: parent,
        comment_author: author, comment_author_email: email, comment_author_url: wp::text(f.comment_author_url),
        comment_author_IP: wp::text(f.comment_author_IP), comment_agent: wp::text(f.comment_agent),
        comment_content: content, comment_karma: 0, comment_approved: f.comment_approved,
        comment_type: f.comment_type ?? "comment", user_id: f.user_id ?? 0,
        comment_date: wp::now_local(tz, db.clock), comment_date_gmt: wp::now_gmt(),
    });
    let cid = parse_int(`${id}`);
    if f.comment_approved == "1" { recount(db, [post_id]); }
    cid
}

// The parent a new comment keeps: an approved or pending comment of the same post, else 0.
fn kept_parent(db, post_id, parent) {
    if parent == () || parent == 0 { return 0; }
    let pc = db.comment.get(parent);
    if pc == () || pc.comment_post_ID != post_id || !["0", "1"].contains(wp::text(pc.comment_approved)) { return 0; }
    parent
}

// wp_allow_comment's duplicate rule: same post, parent, author, email (when given) and text,
// not in the Trash.
fn duplicate_check(db, post_id, parent, author, email, content) {
    for d in db.comment.where("comment_post_ID", post_id).where("comment_parent", parent).list() {
        if wp::text(d.comment_approved) == "trash" { continue; }
        if wp::text(d.comment_author) != author || wp::text(d.comment_content) != content { continue; }
        if email != "" && wp::text(d.comment_author_email) != email { continue; }
        fail("Duplicate comment detected; it looks as though you’ve already said that!");
    }
}

// ---------------------------------------------------------------- the public comment form
// Chunk 07 notes/comments.md: wp_handle_comment_submission, check_comment,
// wp_check_comment_disallowed_list, wp_check_comment_flood, the pre_comment_* filters.

fn is_email(v) { wu::is_email(v) }

// The comment author's name: sanitize_text_field + kses (no tags) + `& < >` as entities.
fn clean_author(v) { wu::text_field(v) }

// The commenter's website: tags stripped, trimmed, `http://` added when there is no scheme;
// any scheme other than http/https gives ''.
fn clean_url(v) {
    let s = wu::strip_all_tags(wp::text(v));
    s.trim();
    let u = wu::sanitize_url(s);
    let low = u.to_lower();
    if u != "" && !low.starts_with("http://") && !low.starts_with("https://") { return ""; }
    u
}

// The comment text through the comment allow-list (wp_filter_kses with allowedtags), then
// rel="nofollow ugc" on every link.
fn clean_content(v) {
    let s = html::sanitize(wp::text(v), #{
        tags: ["a", "abbr", "acronym", "b", "blockquote", "cite", "code", "del", "em", "i", "q", "s", "strike", "strong"],
        attributes: ["href", "title", "cite", "datetime"],
    });
    s.trim();
    rel_ugc(s)
}

// wp_rel_ugc: every <a ...> gets rel="nofollow ugc" (an existing rel is replaced).
fn rel_ugc(html) {
    let out = "";
    let rest = html;
    loop {
        let low = rest.to_lower();
        let i = low.index_of("<a ");
        if i < 0 { out += rest; break; }
        let e = rest.index_of('>', i);
        if e < 0 { out += rest; break; }
        out += rest.sub_string(0, i);
        let tag = rest.sub_string(i, e - i);
        let lt = tag.to_lower();
        let r = lt.index_of(" rel=\"");
        if r >= 0 {
            let q = tag.index_of('"', r + 6);
            if q >= 0 { tag = tag.sub_string(0, r) + tag.sub_string(q + 1); }
        }
        if tag.ends_with("/") { tag.truncate(tag.len() - 1); }
        tag.trim();
        out += tag + " rel=\"nofollow ugc\">";
        rest = rest.sub_string(e + 1);
    }
    out
}

fn count_of(hay, needle) {
    let n = 0;
    let i = hay.index_of(needle);
    while i >= 0 {
        n += 1;
        i = hay.index_of(needle, i + needle.len());
    }
    n
}

// Links as check_comment counts them after make_clickable: anchors with href, plus bare
// http(s)://, www. addresses and email addresses in the text outside anchors.
fn count_links(text) {
    let low = text.to_lower();
    let anchors = 0;
    let plain = "";
    let rest = low;
    loop {
        let i = rest.index_of("<a ");
        if i < 0 { plain += rest; break; }
        plain += rest.sub_string(0, i);
        let close = rest.index_of("</a>", i);
        let tag_end = rest.index_of('>', i);
        let tag = if tag_end >= 0 { rest.sub_string(i, tag_end - i) } else { rest.sub_string(i) };
        if tag.contains("href") { anchors += 1; }
        if close < 0 { break; }
        rest = rest.sub_string(close + 4);
    }
    let words = [];
    for w in wu::strip_all_tags(plain).split(" ") { for x in w.split("\n") { words.push(x); } }
    let bare = 0;
    for w in words {
        let x = w;
        x.trim();
        if x == "" { continue; }
        if x.contains("http://") || x.contains("https://") || x.starts_with("www.") {
            bare += 1;
        } else if x.contains("@") {
            let at = x.index_of('@');
            if at > 0 && x.index_of('.', at) > at + 1 { bare += 1; }
        }
    }
    anchors + bare
}

// Any non-empty line of `keys` (moderation_keys / disallowed_keys) found in any field,
// ignoring case (WordPress quotes each word into a case-insensitive pattern).
fn matches_any_key(keys, fields) {
    let text = wp::text(keys);
    if text == "" { return false; }
    for line in text.split("\n") {
        let w = line;
        w.trim();
        if w == "" { continue; }
        let lw = w.to_lower();
        for f in fields {
            if wp::text(f).to_lower().contains(lw) { return true; }
        }
    }
    false
}

// check_comment (+ wp_check_comment_disallowed_list): "1", "0" or "trash" for a visitor's
// comment. f: author, email, url, content, ip, agent (cleaned).
fn approval(db, f) {
    let fields = [f.author, f.email, f.url, f.content, f.ip, f.agent];
    let status = "1";
    let max_links = 0;
    try { max_links = parse_int(wp::option(db, "comment_max_links", "2")); } catch { max_links = 2; }
    if wp::option(db, "comment_moderation", "0") == "1" {
        status = "0";
    } else if max_links > 0 && count_links(f.content) >= max_links {
        status = "0";
    } else if matches_any_key(wp::option(db, "moderation_keys", ""), fields) {
        status = "0";
    } else if wp::option(db, "comment_previously_approved", "1") == "1" {
        status = "0";
        if f.author != "" && f.email != "" {
            let users = db.user;
            let u = if users == () { () } else { users.where("user_email", f.email).first() };
            if u != () {
                if db.comment.where("user_id", u.ID).where("comment_approved", "1").count() > 0 { status = "1"; }
            } else if db.comment.where("comment_author", f.author).where("comment_author_email", f.email)
                        .where("comment_approved", "1").count() > 0 {
                status = "1";
            }
        }
    }
    let plain = wu::strip_all_tags(f.content);
    if matches_any_key(wp::option(db, "disallowed_keys", ""), fields + [plain]) { status = "trash"; }
    status
}

// wp_check_comment_flood's email half: the newest comment with this email less than 15 s
// ago (the address half is the action's rate_limit; FEEDBACK.md).
fn flood_check(db, email) {
    if email == "" { return; }
    let last = db.comment.where("comment_author_email", email).sort("comment_date_gmt", "desc").first();
    if last == () || wp::is_zero_date(last.comment_date_gmt) { return; }
    let then = parse_int(date(wp::text(last.comment_date_gmt)).format("%s"));
    let nows = parse_int(now().format("%s"));
    let diff = nows - then;
    if diff >= 0 && diff < 15 { fail("You are posting comments too quickly. Slow down."); }
}

// The whole public submission (site_comment_submit). a: the action's args. Returns
// #{ id, status: "approved" | "held", comment }.
fn submit(db, a) {
    let post_id = 0;
    try { post_id = parse_int(wp::text(a.post_id)); } catch { post_id = 0; }
    let parent = 0;
    try { parent = parse_int(if a.parent == () || wp::text(a.parent) == "" { "0" } else { wp::text(a.parent) }); } catch { parent = 0; }
    // 1. replies to comments still in moderation (or gone)
    if parent != 0 {
        let pc = db.comment.get(parent);
        if pc == () || wp::text(pc.comment_approved) == "0" {
            fail("Sorry, replies to unapproved comments are not allowed.");
        }
    }
    // 2. only published posts and pages take comments from visitors
    let p = if post_id > 0 { db.post.get(post_id) } else { () };
    if p == () || !["post", "page"].contains(wp::text(p.post_type)) || wp::text(p.post_status) != "publish" {
        fail("Sorry, comments are not allowed for this item.");
    }
    // 3. open, and (posts) not closed by age
    let open = wp::text(p.comment_status) == "open";
    if open && p.post_type == "post" && wp::option(db, "close_comments_for_old_posts", "0") == "1" {
        let days = 14;
        try { days = parse_int(wp::option(db, "close_comments_days_old", "14")); } catch { days = 14; }
        if days > 0 && !wp::is_zero_date(p.post_date_gmt) {
            let age = parse_int(now().format("%s")) - parse_int(date(wp::text(p.post_date_gmt)).format("%s"));
            if age > days * 86400 { open = false; }
        }
    }
    if !open { fail("Sorry, comments are closed for this item."); }
    // 4. a protected post needs its password with the comment
    let pw = wp::text(p.post_password);
    if pw != "" && wp::text(a.post_password) != pw { fail("This post is password protected."); }
    // 5. registration required (the site has no sign-in)
    if wp::option(db, "comment_registration", "0") == "1" { fail("Sorry, you must be logged in to comment."); }
    // 6. the fields, trimmed
    let author = wp::text(a.author); author.trim();
    let email = wp::text(a.email); email.trim();
    let url = wp::text(a.url); url.trim();
    let content = wp::text(a.comment); content.trim();
    if wp::option(db, "require_name_email", "1") == "1" {
        if author == "" || email == "" { fail("Please fill the required fields."); }
        if !is_email(email) { fail("Please enter a valid email address."); }
    }
    // 8. lengths (column size less 10, in bytes)
    if php::byte_len(author) > 245 { fail("Your name is too long."); }
    if php::byte_len(email) > 90 { fail("Your email address is too long."); }
    if php::byte_len(url) > 190 { fail("Your URL is too long."); }
    if php::byte_len(content) > 65525 { fail("Your comment is too long."); }
    // 7. text required
    if content == "" { fail("Please type your comment text."); }
    // 9. cleaning
    let c_author = clean_author(author);
    let c_email = wu::sanitize_email(email);
    let c_url = clean_url(url);
    let c_content = clean_content(content);
    if c_content == "" { fail("Please type your comment text."); }
    let agent = wp::text(a.user_agent);
    if agent.len() > 254 { agent.truncate(254); }
    let kept = kept_parent(db, post_id, parent);
    // 10. duplicate, 11. flood
    duplicate_check(db, post_id, kept, c_author, c_email, c_content);
    flood_check(db, c_email);
    // 12. approval
    let status = approval(db, #{ author: c_author, email: c_email, url: c_url, content: c_content, ip: "", agent: agent });
    // 13. insert (IP unknown to an action: FEEDBACK.md)
    let cid = insert(db, #{
        comment_post_ID: post_id, comment_parent: kept, comment_author: c_author, comment_author_email: c_email,
        comment_author_url: c_url, comment_content: c_content, user_id: 0, comment_approved: status,
        comment_type: "comment", comment_author_IP: "", comment_agent: agent,
    });
    let row = db.comment.get(cid);
    #{
        id: cid,
        status: if status == "1" { "approved" } else { "held" },
        comment: #{
            id: cid, comment_post_ID: post_id, comment_parent: kept, comment_author: c_author,
            comment_author_url: c_url, comment_date: if row == () { "" } else { wp::text(row.comment_date) },
            comment_content: c_content,
        },
    }
}
