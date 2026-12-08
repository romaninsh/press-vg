// Media: file names, types, image sizes and the attachment metadata, as WordPress makes them.
// Pure functions (no table()); the media_* actions pass values in. Import as `media`.
// Spec: agents/chunks/03-media/notes/upload.md, storage.md, delete.md.

import "php_serialize" as php;
import "wp_user" as wpu;
import "wp" as wp;

fn join(arr, sep) {
    let out = "";
    for i in 0..arr.len() { if i > 0 { out += sep; } out += arr[i]; }
    out
}

// 20 MB: Vantage's binary-cell limit (questions.md Q3), instead of PHP's upload_max_filesize.
fn MAX_BYTES() { 20971520 }

fn t(v) { if v == () { "" } else { `${v}` } }

// ---------------------------------------------------------------- types

// WordPress's default allowed types for an administrator, minus what we can't check (SVG and
// scripts were never allowed). ext -> mime (wp_get_mime_types).
fn allowed_types() {
    #{
        jpg: "image/jpeg", jpeg: "image/jpeg", jpe: "image/jpeg", gif: "image/gif", png: "image/png",
        webp: "image/webp", avif: "image/avif", heic: "image/heic", heif: "image/heif", ico: "image/x-icon",
        pdf: "application/pdf", doc: "application/msword",
        docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        odt: "application/vnd.oasis.opendocument.text", rtf: "application/rtf", txt: "text/plain",
        csv: "text/csv", xls: "application/vnd.ms-excel",
        xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        ods: "application/vnd.oasis.opendocument.spreadsheet", ppt: "application/vnd.ms-powerpoint",
        pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        odp: "application/vnd.oasis.opendocument.presentation", key: "application/vnd.apple.keynote",
        numbers: "application/vnd.apple.numbers", pages: "application/vnd.apple.pages",
        psd: "application/octet-stream",
        mp3: "audio/mpeg", m4a: "audio/mpeg", ogg: "audio/ogg", wav: "audio/wav", flac: "audio/flac",
        mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm", ogv: "video/ogg",
        avi: "video/avi", wmv: "video/x-ms-wmv", "3gp": "video/3gpp",
        zip: "application/zip", gz: "application/x-gzip", "7z": "application/x-7z-compressed",
        rar: "application/rar",
    }
}

fn ext_of(name) {
    let s = t(name);
    let i = s.index_of('.');
    if i < 0 { return ""; }
    let parts = s.split(".");
    parts[parts.len() - 1].to_lower()
}

fn base_of(name) {
    let s = t(name);
    let parts = s.split(".");
    if parts.len() < 2 { return s; }
    parts.pop();
    join(parts, ".")
}

// #{ ext, mime } for an allowed file name, else ().
fn mime_for(name) {
    let ext = ext_of(name);
    let types = allowed_types();
    if ext == "" || !types.contains(ext) { return (); }
    #{ ext: ext, mime: types[ext] }
}

fn is_image_mime(mime) { t(mime).starts_with("image/") }

// The editor-made sizes are written for these only (HEIC/AVIF/ICO are kept as uploaded, Q4).
fn sizable_mime(mime) { ["image/jpeg", "image/png", "image/gif", "image/webp"].contains(t(mime)) }

// The mime the bytes say (probe.format) for an image extension; () when they don't say an image.
fn probe_mime(format) {
    let f = t(format).to_upper();
    if f == "JPEG" || f == "JPG" { return "image/jpeg"; }
    if f == "PNG" { return "image/png"; }
    if f == "GIF" { return "image/gif"; }
    if f == "WEBP" { return "image/webp"; }
    if f == "AVIF" { return "image/avif"; }
    if f == "HEIC" || f == "HEIF" { return "image/heic"; }
    if f == "ICO" { return "image/x-icon"; }
    ()
}

// The extension WordPress gives a file whose bytes are another image type (wp_check_filetype_and_ext).
fn ext_for_mime(mime) {
    let m = t(mime);
    if m == "image/jpeg" { "jpg" } else if m == "image/png" { "png" } else if m == "image/gif" { "gif" }
    else if m == "image/webp" { "webp" } else if m == "image/avif" { "avif" } else if m == "image/heic" { "heic" }
    else if m == "image/x-icon" { "ico" } else { "" }
}

// The Media Library's type filter groups (wp_get_post_mime_types).
fn mime_group(mime) {
    let m = t(mime);
    if m.starts_with("image/") { return "image"; }
    if m.starts_with("audio/") { return "audio"; }
    if m.starts_with("video/") { return "video"; }
    if ["application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/vnd.oasis.opendocument.text", "application/vnd.apple.pages", "application/pdf",
        "application/rtf", "application/octet-stream"].contains(m) { return "document"; }
    if ["application/vnd.apple.numbers", "application/vnd.oasis.opendocument.spreadsheet",
        "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"].contains(m) {
        return "spreadsheet";
    }
    if ["application/x-gzip", "application/rar", "application/zip", "application/x-7z-compressed"].contains(m) { return "archive"; }
    "other"
}

// ---------------------------------------------------------------- names

// remove_accents for Latin-1 and Latin Extended-A, keeping the letter case.
fn remove_accents(s) {
    let l1 = ["A","A","A","A","A","A","AE","C","E","E","E","E","I","I","I","I",
              "D","N","O","O","O","O","O","","O","U","U","U","U","Y","TH","ss",
              "a","a","a","a","a","a","ae","c","e","e","e","e","i","i","i","i",
              "d","n","o","o","o","o","o","","o","u","u","u","u","y","th","y"];
    let out = "";
    for c in s.to_chars() {
        let cp = c.to_int();
        if cp >= 0xC0 && cp <= 0xFF && cp != 0xD7 && cp != 0xF7 { out += l1[cp - 0xC0]; continue; }
        if cp >= 0x100 && cp <= 0x17F {
            let low = wp::ext_a_table()[cp - 0x100];
            out += if cp % 2 == 0 && cp != 0x138 { low.to_upper() } else { low };
            continue;
        }
        out += c;
    }
    out
}

// sanitize_file_name.
fn sanitize_file_name(name) {
    let s = remove_accents(t(name));
    let special = ['?', '[', ']', '/', '\\', '=', '<', '>', ':', ';', ',', '\'', '"', '&', '$', '#', '*',
                   '(', ')', '|', '~', '`', '!', '{', '}', '%', '+', '’', '«', '»', '”', '“'];
    let out = "";
    for c in s.to_chars() {
        if c.to_int() == 0xA0 { out += " "; continue; }
        if c.to_int() == 0 || special.contains(c) { continue; }
        out += c;
    }
    // %20 and + are gone with % and + above; runs of dots, whitespace and dashes
    let res = "";
    let prev = ' ';
    let in_dash = false;
    for c in out.to_chars() {
        if c == '.' && prev == '.' { continue; }
        if c == ' ' || c == '\t' || c == '\r' || c == '\n' || c == '-' {
            if !in_dash { res += "-"; in_dash = true; }
            prev = '-';
            continue;
        }
        in_dash = false;
        res += c;
        prev = c;
    }
    // trim . - _
    let cs = res.to_chars();
    let a = 0;
    let b = cs.len();
    while a < b && (cs[a] == '.' || cs[a] == '-' || cs[a] == '_') { a += 1; }
    while b > a && (cs[b - 1] == '.' || cs[b - 1] == '-' || cs[b - 1] == '_') { b -= 1; }
    let fname = "";
    for i in a..b { fname += cs[i]; }
    if !fname.contains(".") {
        if allowed_types().contains(fname.to_lower()) && fname != "" { return "unnamed-file." + fname; }
        return fname;
    }
    let parts = fname.split(".");
    if parts.len() <= 2 { return fname; }
    let first = parts.shift();
    let ext = parts.pop();
    let result = first;
    let types = allowed_types();
    for p in parts {
        result += "." + p;
        let letters = p.to_chars();
        let ok_shape = letters.len() >= 2 && letters.len() <= 6;
        let n_alpha = 0;
        for i in 0..letters.len() {
            let c = letters[i];
            let alpha = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z');
            if alpha { n_alpha += 1; }
            else if !(i == letters.len() - 1 && c >= '0' && c <= '9' && n_alpha >= 2) { ok_shape = false; }
        }
        if ok_shape && (n_alpha >= 2 && n_alpha <= 5) && !types.contains(p.to_lower()) { result += "_"; }
    }
    result + "." + ext
}

// The attachment title: the picked name without its extension, sanitize_text_field.
fn title_from_name(name) {
    let s = t(name);
    let ext = ext_of(s);
    if ext != "" { s = s.sub_string(0, s.len() - ext.len() - 1); }
    s.trim();
    s = wpu::strip_all_tags(s);
    s = wpu::squash(s);
    let prev = "";
    while prev != s { prev = s; s = wpu::strip_octets(s); }
    wpu::squash(s)
}

fn is_size_suffix(base) {
    // -(\d+x\d+|scaled|rotated)$
    if base.ends_with("-scaled") || base.ends_with("-rotated") { return true; }
    let i = base.len() - 1;
    let cs = base.to_chars();
    let seen_h = false;
    while i >= 0 && cs[i] >= '0' && cs[i] <= '9' { i -= 1; seen_h = true; }
    if !seen_h || i < 0 || cs[i] != 'x' { return false; }
    i -= 1;
    let seen_w = false;
    while i >= 0 && cs[i] >= '0' && cs[i] <= '9' { i -= 1; seen_w = true; }
    seen_w && i >= 0 && cs[i] == '-'
}

// _wp_check_existing_file_names: a file in the folder is `<base>-(WxH|scaled|rotated).<ext>`.
fn size_name_taken(base, ext, existing) {
    let prefix = (base + "-").to_lower();
    let suffix = ("." + ext).to_lower();
    for f in existing {
        let l = t(f).to_lower();
        if !l.starts_with(prefix) || !l.ends_with(suffix) { continue; }
        let mid = l.sub_string(prefix.len(), l.len() - prefix.len() - suffix.len());
        if mid == "scaled" || mid == "rotated" || is_size_suffix("-" + mid) { return true; }
    }
    false
}

// wp_unique_filename(dir, name) against `existing`, the file names already in that folder.
fn unique_file_name(name, existing) {
    let fname = sanitize_file_name(name);
    let ext = ext_of(fname);
    let base = if ext == "" { fname } else { fname.sub_string(0, fname.len() - ext.len() - 1) };
    let lc_ext = ext.to_lower();
    let number = 0;                   // 0 = no number yet
    if base != "" && is_size_suffix(base) { number = 1; }
    while existing.contains(numbered(base, number, ext)) || (ext != lc_ext && existing.contains(numbered(base, number, lc_ext))) {
        number += 1;
    }
    let i = 0;
    let n = existing.len();
    while i <= n && size_name_taken(numbered(base, number, ""), lc_ext, existing) {
        number += 1;
        i += 1;
    }
    numbered(base, number, lc_ext)
}

fn numbered(base, number, ext) {
    let s = if number == 0 { base } else { base + "-" + number };
    if ext == "" { s } else { s + "." + ext }
}

// `2026/12` from a WordPress date text (the post's date, or local now); "" when the option is off.
fn upload_dir(date_text, use_yearmonth) {
    if !use_yearmonth { return ""; }
    let d = t(date_text);
    d.sub_string(0, 4) + "/" + d.sub_string(5, 2)
}

// ---------------------------------------------------------------- sizes

fn round_i(f) { f.round().to_int() }

fn fuzzy(a, b) { (a - b).abs() <= 1 }

// wp_constrain_dimensions
fn constrain_dimensions(cw, ch, mw, mh) {
    if mw <= 0 && mh <= 0 { return [cw, ch]; }
    let wr = 1.0;
    let hr = 1.0;
    let did_w = false;
    let did_h = false;
    if mw > 0 && cw > 0 && cw > mw { wr = mw.to_float() / cw.to_float(); did_w = true; }
    if mh > 0 && ch > 0 && ch > mh { hr = mh.to_float() / ch.to_float(); did_h = true; }
    let smaller = if wr < hr { wr } else { hr };
    let larger = if wr > hr { wr } else { hr };
    let ratio = if round_i(cw.to_float() * larger) > mw || round_i(ch.to_float() * larger) > mh { smaller } else { larger };
    let w = round_i(cw.to_float() * ratio);
    let h = round_i(ch.to_float() * ratio);
    if w < 1 { w = 1; }
    if h < 1 { h = 1; }
    if did_w && w == mw - 1 { w = mw; }
    if did_h && h == mh - 1 { h = mh; }
    [w, h]
}

// image_resize_dimensions: #{ w, h, crop: [cw, ch, sx, sy] or () } or () for "no such size".
fn resize_dimensions(ow, oh, dw, dh, crop) {
    if ow <= 0 || oh <= 0 { return (); }
    if dw <= 0 && dh <= 0 { return (); }
    let nw = 0;
    let nh = 0;
    let box = ();
    if crop {
        let aspect = ow.to_float() / oh.to_float();
        nw = if dw < ow { dw } else { ow };
        nh = if dh < oh { dh } else { oh };
        if nw == 0 { nw = round_i(nh.to_float() * aspect); }
        if nh == 0 { nh = round_i(nw.to_float() / aspect); }
        let r1 = nw.to_float() / ow.to_float();
        let r2 = nh.to_float() / oh.to_float();
        let size_ratio = if r1 > r2 { r1 } else { r2 };
        let cw = round_i(nw.to_float() / size_ratio);
        let ch = round_i(nh.to_float() / size_ratio);
        let sx = ((ow - cw).to_float() / 2.0).floor().to_int();
        let sy = ((oh - ch).to_float() / 2.0).floor().to_int();
        box = [cw, ch, sx, sy];
    } else {
        let d = constrain_dimensions(ow, oh, dw, dh);
        nw = d[0];
        nh = d[1];
    }
    if fuzzy(nw, ow) && fuzzy(nh, oh) { return (); }
    #{ w: nw, h: nh, crop: box }
}

// The registered sizes in WordPress's order (medium, large, thumbnail, medium_large, then the
// two big ones). o: option name -> text (missing names take WordPress's defaults).
fn image_sizes(o) {
    [
        #{ name: "medium", w: opt_int(o, "medium_size_w", 300), h: opt_int(o, "medium_size_h", 300), crop: false },
        #{ name: "large", w: opt_int(o, "large_size_w", 1024), h: opt_int(o, "large_size_h", 1024), crop: false },
        #{ name: "thumbnail", w: opt_int(o, "thumbnail_size_w", 150), h: opt_int(o, "thumbnail_size_h", 150),
           crop: t(o.thumbnail_crop ?? "1") == "1" },
        #{ name: "medium_large", w: opt_int(o, "medium_large_size_w", 768), h: opt_int(o, "medium_large_size_h", 0), crop: false },
        #{ name: "1536x1536", w: 1536, h: 1536, crop: false },
        #{ name: "2048x2048", w: 2048, h: 2048, crop: false },
    ]
}

// The option names image_sizes reads (for the action to fetch).
fn size_option_names() {
    ["medium_size_w", "medium_size_h", "large_size_w", "large_size_h", "thumbnail_size_w",
     "thumbnail_size_h", "thumbnail_crop", "medium_large_size_w", "medium_large_size_h"]
}

fn opt_int(o, k, d) {
    let v = o[k];
    if v == () || t(v) == "" { return d; }
    let r = 0;
    try { r = parse_int(t(v)); } catch { return d; }
    if r < 0 { 0 } else { r }
}

// What media_process_file writes (storage.md "plan"). base/ext: the unique file name's parts;
// ow/oh: the image as stored (before EXIF rotation); orientation: EXIF 1-8 (0 = none);
// sizable: false = original only (not an editable image, or no ImageMagick).
fn plan(base, ext, ow, oh, orientation, sizes, sizable) {
    let file = base + "." + ext;
    if !sizable || ow <= 0 || oh <= 0 {
        return #{ full: #{ file: file, mode: "copy", w: ow, h: oh }, original: (), sizes: [] };
    }
    // dimensions after -auto-orient
    let rw = ow;
    let rh = oh;
    if orientation >= 5 && orientation <= 8 { rw = oh; rh = ow; }
    let full = #{ file: file, mode: "copy", w: rw, h: rh };
    let original = ();
    if rw > 2560 || rh > 2560 {
        let d = resize_dimensions(rw, rh, 2560, 2560, false);
        if d != () {
            full = #{ file: base + "-scaled." + ext, mode: "scale", w: d.w, h: d.h };
            original = #{ file: file };
        }
    } else if orientation >= 2 && orientation <= 8 {
        full = #{ file: base + "-rotated." + ext, mode: "rotate", w: rw, h: rh };
        original = #{ file: file };
    }
    let out = [];
    for s in sizes {
        // possible against the full image, made from the original (wp_get_missing_image_subsizes)
        if resize_dimensions(full.w, full.h, s.w, s.h, s.crop) == () { continue; }
        let d = resize_dimensions(rw, rh, s.w, s.h, s.crop);
        if d == () { continue; }
        out.push(#{ name: s.name, file: `${base}-${d.w}x${d.h}.${ext}`, w: d.w, h: d.h, crop: d.crop });
    }
    #{ full: full, original: original, sizes: out }
}

// The plan as JSON text for the command.
fn plan_json(p) {
    let full = `{"file":${jq(p.full.file)},"mode":"${p.full.mode}","w":${p.full.w},"h":${p.full.h}}`;
    let orig = if p.original == () { "null" } else { `{"file":${jq(p.original.file)}}` };
    let sizes = [];
    for s in p.sizes {
        let c = if s.crop == () { "null" } else { `[${s.crop[0]},${s.crop[1]},${s.crop[2]},${s.crop[3]}]` };
        sizes.push(`{"name":${jq(s.name)},"file":${jq(s.file)},"w":${s.w},"h":${s.h},"crop":${c}}`);
    }
    `{"full":${full},"original":${orig},"sizes":[${join(sizes, ",")}]}`
}

// A JSON string literal.
fn jq(s) {
    let v = t(s);
    v.replace("\\", "\\\\");
    v.replace("\"", "\\\"");
    "\"" + v + "\""
}

// An array of texts as a JSON array.
fn json_texts(arr) {
    let out = [];
    for x in arr { out.push(jq(x)); }
    "[" + join(out, ",") + "]"
}

// ---------------------------------------------------------------- metadata

fn s_(v) { php::serialize(t(v)) }

// _wp_attachment_metadata as WordPress serializes it. bytes: size name -> bytes from the
// command (full, original_image, and each size it really wrote).
fn metadata_text(p, dir, mime, bytes, is_image) {
    let rel = if dir == "" { p.full.file } else { dir + "/" + p.full.file };
    if !is_image {
        return `a:1:{s:8:"filesize";i:${bytes.full ?? 0};}`;
    }
    let sizes = "";
    let n = 0;
    for s in p.sizes {
        if !bytes.contains(s.name) { continue; }
        sizes += php::serialize(s.name) + `a:5:{s:4:"file";${s_(s.file)}s:5:"width";i:${s.w};s:6:"height";i:${s.h};s:9:"mime-type";${s_(mime)}s:8:"filesize";i:${bytes[s.name]};}`;
        n += 1;
    }
    let image_meta = `a:13:{s:8:"aperture";s:1:"0";s:6:"credit";s:0:"";s:6:"camera";s:0:"";s:7:"caption";s:0:"";s:17:"created_timestamp";s:1:"0";s:9:"copyright";s:0:"";s:12:"focal_length";s:1:"0";s:3:"iso";s:1:"0";s:13:"shutter_speed";s:1:"0";s:5:"title";s:0:"";s:11:"orientation";s:1:"0";s:8:"keywords";a:0:{}s:3:"alt";s:0:"";}`;
    let keys = 6;
    let tail = "";
    if p.original != () && bytes.contains("original_image") {
        keys = 7;
        tail = `s:14:"original_image";${s_(p.original.file)}`;
    }
    let w = if p.full.w > 0 { p.full.w } else { 0 };
    let h = if p.full.h > 0 { p.full.h } else { 0 };
    `a:${keys}:{s:5:"width";i:${w};s:6:"height";i:${h};s:4:"file";${s_(rel)}s:8:"filesize";i:${bytes.full ?? 0};s:5:"sizes";a:${n}:{${sizes}}s:10:"image_meta";${image_meta}${tail}}`
}

// The files of an attachment (relpaths): _wp_attached_file, every size and original_image
// from the metadata, in the same folder.
fn attachment_files(attached, metadata_text) {
    let out = [];
    let a = t(attached);
    if a == "" { return out; }
    out.push(a);
    let dir = "";
    let i = a.len() - 1;
    let cs = a.to_chars();
    while i >= 0 && cs[i] != '/' { i -= 1; }
    if i >= 0 { dir = a.sub_string(0, i + 1); }
    let m = ();
    try { m = php::unserialize(t(metadata_text)); } catch { m = (); }
    if type_of(m) != "map" { return out; }
    if type_of(m.sizes) == "map" {
        for k in m.sizes.keys() {
            let s = m.sizes[k];
            if type_of(s) == "map" && s.file != () {
                let f = dir + t(s.file);
                if !out.contains(f) { out.push(f); }
            }
        }
    }
    if m.original_image != () {
        let f = dir + t(m.original_image);
        if !out.contains(f) { out.push(f); }
    }
    out
}

// "File size" as WordPress shows it (size_format with no decimals under 1 MB).
fn size_format(bytes) {
    let b = bytes ?? 0;
    if b >= 1048576 { return `${(b.to_float() / 1048576.0 * 10.0).round() / 10.0} MB`; }
    if b >= 1024 { return `${round_i(b.to_float() / 1024.0)} KB`; }
    `${b} B`
}
