// PHP serialize() / unserialize() for the values WordPress stores serialized
// (sticky_posts, wp_capabilities, _wp_trash_meta_comments_status, hidden columns, ...).
// Spec: agents/chunks/01-posts/notes/php-serialize.md. Import as `php`.
// Objects and references (O:, C:, r:, R:) are refused: never unserialized.

// UTF-8 byte length of one char / of a string (Rhai's len() counts characters).
fn char_bytes(c) {
    let cp = c.to_int();
    if cp < 0x80 { 1 } else if cp < 0x800 { 2 } else if cp < 0x10000 { 3 } else { 4 }
}

fn byte_len(s) {
    let n = 0;
    for c in s.to_chars() { n += char_bytes(c); }
    n
}

// "0", "38", "-3" are canonical integers (PHP turns such string keys into ints); "03", "1.5" are not.
fn is_int_key(k) {
    let s = `${k}`;
    if s == "0" { return true; }
    let cs = s.to_chars();
    let start = if cs.len() > 0 && cs[0] == '-' { 1 } else { 0 };
    if cs.len() <= start { return false; }
    if cs[start] == '0' { return false; }
    for i in start..cs.len() {
        let c = cs[i];
        if c < '0' || c > '9' { return false; }
    }
    cs.len() - start < 19
}

fn float_text(v) {
    if v == v.floor() && v.abs() < 1.0e15 { `${v.to_int()}` } else { `${v}` }
}

fn key_text(k) {
    if type_of(k) == "i64" { return `i:${k};`; }
    let s = `${k}`;
    if is_int_key(s) { `i:${s};` } else { `s:${byte_len(s)}:"${s}";` }
}

fn serialize(v) {
    let t = type_of(v);
    if t == "()" { return "N;"; }
    if t == "bool" { return if v { "b:1;" } else { "b:0;" }; }
    if t == "i64" { return `i:${v};`; }
    if t == "f64" { return `d:${float_text(v)};`; }
    if t == "char" { let s = `${v}`; return `s:${byte_len(s)}:"${s}";`; }
    if t == "string" { return `s:${byte_len(v)}:"${v}";`; }
    if t == "array" {
        let out = `a:${v.len()}:{`;
        for i in 0..v.len() { out += `i:${i};`; out += serialize(v[i]); }
        return out + "}";
    }
    if t == "map" {
        let keys = v.keys();
        let out = `a:${keys.len()}:{`;
        for k in keys { out += key_text(k); out += serialize(v[k]); }
        return out + "}";
    }
    // dates and anything else: as text
    let s = `${v}`;
    `s:${byte_len(s)}:"${s}";`
}

// An array of [key, value] pairs, kept in that order.
fn serialize_pairs(pairs) {
    let out = `a:${pairs.len()}:{`;
    for p in pairs { out += key_text(p[0]); out += serialize(p[1]); }
    out + "}"
}

fn is_serialized(text) {
    if type_of(text) != "string" { return false; }
    let s = text;
    s.trim();
    if s == "N;" { return true; }
    if s.len() < 4 { return false; }
    if s[1] != ':' { return false; }
    let last = s[s.len() - 1];
    if last != ';' && last != '}' { return false; }
    let t = s[0];
    t == 'a' || t == 'b' || t == 'i' || t == 'd' || t == 's' || t == 'O' || t == 'C'
}

fn maybe_unserialize(text) {
    if is_serialized(text) { unserialize(text) } else { text }
}

// ---- reading: `this` is #{ c: chars, p: char pos, b: byte pos, n: char count } ----

fn u_bad() { throw `php::unserialize: malformed at byte ${this.b}`; }

fn u_take() {
    if this.p >= this.n { this.u_bad(); }
    let c = this.c[this.p];
    this.p += 1;
    this.b += char_bytes(c);
    c
}

fn u_expect(ch) {
    let c = this.u_take();
    if c != ch { this.b -= char_bytes(c); this.p -= 1; this.u_bad(); }
}

// Text up to (not including) the delimiter, which is consumed.
fn u_until(delim) {
    let out = "";
    loop {
        let c = this.u_take();
        if c == delim { break; }
        out += c;
    }
    out
}

fn u_read_int(delim) {
    let s = this.u_until(delim);
    if s == "" { this.u_bad(); }
    let r = 0;
    try { r = parse_int(s); } catch { this.u_bad(); }
    r
}

fn u_read_value() {
    if this.p >= this.n { this.u_bad(); }
    let t = this.c[this.p];
    if t == 'O' || t == 'C' || t == 'r' || t == 'R' {
        throw `php::unserialize: unsupported type '${t}' at byte ${this.b}`;
    }
    this.u_take();
    if t == 'N' { this.u_expect(';'); return (); }
    this.u_expect(':');
    if t == 'b' {
        let v = this.u_read_int(';');
        if v != 0 && v != 1 { this.u_bad(); }
        return v == 1;
    }
    if t == 'i' { return this.u_read_int(';'); }
    if t == 'd' {
        let s = this.u_until(';');
        if s == "INF" { return 1.0e308 * 10.0; }
        let r = 0.0;
        try { r = parse_float(s); } catch { this.u_bad(); }
        return r;
    }
    if t == 's' {
        let len = this.u_read_int(':');
        this.u_expect('"');
        let out = "";
        let bytes = 0;
        while bytes < len {
            let c = this.u_take();
            bytes += char_bytes(c);
            out += c;
        }
        if bytes != len { this.u_bad(); }
        this.u_expect('"');
        this.u_expect(';');
        return out;
    }
    if t == 'a' {
        let count = this.u_read_int(':');
        this.u_expect('{');
        let keys = [];
        let vals = [];
        for i in 0..count {
            let k = this.u_read_value();
            let kt = type_of(k);
            if kt != "i64" && kt != "string" { this.u_bad(); }
            keys.push(k);
            vals.push(this.u_read_value());
        }
        this.u_expect('}');
        let is_list = true;
        for i in 0..keys.len() {
            if type_of(keys[i]) != "i64" || keys[i] != i { is_list = false; break; }
        }
        if is_list { return vals; }
        let m = #{};
        for i in 0..keys.len() { m[`${keys[i]}`] = vals[i]; }
        return m;
    }
    this.p -= 1;
    this.u_bad();
}

fn unserialize(text) {
    if text == () { throw "php::unserialize: malformed at byte 0"; }
    let cs = `${text}`.to_chars();
    let st = #{ c: cs, p: 0, b: 0, n: cs.len() };
    let v = st.u_read_value();
    if st.p != st.n { st.u_bad(); }
    v
}

// A serialized array as [key, value] pairs in stored order (Rhai maps sort their keys, and
// wp_capabilities' order matters: the first role is the person's role). Keys as text.
fn unserialize_pairs(text) {
    if text == () { throw "php::unserialize: malformed at byte 0"; }
    let cs = `${text}`.to_chars();
    let st = #{ c: cs, p: 0, b: 0, n: cs.len() };
    st.u_expect('a');
    st.u_expect(':');
    let count = st.u_read_int(':');
    st.u_expect('{');
    let out = [];
    for i in 0..count {
        let k = st.u_read_value();
        let kt = type_of(k);
        if kt != "i64" && kt != "string" { st.u_bad(); }
        out.push([`${k}`, st.u_read_value()]);
    }
    st.u_expect('}');
    if st.p != st.n { st.u_bad(); }
    out
}
