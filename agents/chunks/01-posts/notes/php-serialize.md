# PHP serialization helper (`lib/php_serialize.rhai`)

## What the user sees
Nothing. It lets us read and write the values WordPress stores with PHP `serialize()`:
`sticky_posts`, `wp_capabilities`, `_wp_trash_meta_comments_status`, `metaboxhidden_post`,
`manageedit-postcolumnshidden`, later `wp_user_roles`, `_wp_attachment_metadata`, `theme_mods_*`.
Decided (chunks.md Answers Q2): our own helper in Rhai, never flattened.

## What the original's code does
- `wp-includes/functions.php:maybe_serialize` serializes arrays and objects (and already
  serialized strings, again); scalars are stored as text (`true` → `"1"`, `false` → `""`,
  numbers as text).
- `maybe_unserialize` / `is_serialized` unserialize only text that looks serialized.
- PHP's format: `N;` null, `b:0;`/`b:1;`, `i:<int>;`, `d:<float>;`,
  `s:<byte length>:"<bytes>";` (length in **bytes** of the UTF-8 text, no escaping inside the
  quotes), `a:<n>:{<key><value>…}` where a key is `i:<int>;` or `s:<len>:"…";`. PHP turns a
  string key that is a canonical integer (`"38"`) into `i:38;`. Objects (`O:`, `C:`) and
  references (`r:`, `R:`) also exist.

## What the database shows
`sticky_posts` = `a:2:{i:0;i:11;i:1;i:49;}`;
`_wp_trash_meta_comments_status` = `a:2:{i:38;s:1:"1";i:39;s:1:"0";}`;
`wp_capabilities` = `a:1:{s:13:"administrator";b:1;}`;
`manageedit-postcolumnshidden` = `a:2:{i:0;s:4:"tags";i:1;s:8:"comments";}`;
`session_tokens` holds nested arrays.

## Anti-patterns
- Unserializing PHP objects from the database is a known attack path in PHP. We never build
  objects: `O:`, `C:`, `r:` and `R:` are refused.

## What Vantage already does
- Nothing for PHP formats. Rhai has strings, arrays, maps, ints, floats, bools and `()`;
  `import "php_serialize" as php;` works in action bodies, hooks and other lib files.
- Rhai object maps iterate in key order, not insertion order (see `serialize_pairs`).

## Our design
`lib/php_serialize.rhai`, imported as `php`:

| function | returns |
|---|---|
| `php::serialize(v)` | text. `()` → `N;`; bool → `b:1;`/`b:0;`; int → `i:n;`; float → `d:<shortest text>;` (`0.5` → `d:0.5;`, `1.0` → `d:1;`); string → `s:<UTF-8 byte length>:"…";`; array → `a:n:{i:0;…i:1;…}`; map → `a:n:{…}` with each key written as `i:` when it is a canonical integer (`0`, `-3`, `38`; not `03`, not `1.5`), else `s:` |
| `php::serialize_pairs(pairs)` | the same for an array of `[key, value]` pairs, keeping their order (for maps whose order WordPress cares about) |
| `php::unserialize(text)` | the value: `N;` → `()`, `b:` → bool, `i:` → int, `d:` → float, `s:` → string, `a:` whose keys are exactly `0..n-1` in order → array, any other `a:` → map with string keys (`i:38` → `"38"`). Throws `php::unserialize: unsupported type 'O' at byte 12` for objects and references, and `php::unserialize: malformed at byte N` for anything that doesn't parse or has bytes left over |
| `php::maybe_unserialize(text)` | `unserialize` when `is_serialized(text)`, else the text itself |
| `php::is_serialized(text)` | `true` for text that is `N;`, or starts with `a:` `b:` `i:` `d:` `s:` `O:` `C:` and ends with `;` or `}` (WordPress's `is_serialized` without its strict flag) |

Byte lengths: Rhai's `len()` counts characters. The helper counts UTF-8 bytes per character
(code point < 0x80: 1, < 0x800: 2, < 0x10000: 3, else 4), both when writing `s:` lengths and
when reading `s:<len>:"…"` (walk characters until their byte total equals `len`, then expect
`";`). This matters: `s:5:"Ünï";` is right, `s:3:…` is not.

Rules for callers:
- Values WordPress stores unserialized stay text: `_edit_last` is `"1"`, `_wp_trash_meta_time`
  is the unix time as text.
- Lists WordPress re-indexes (`sticky_posts`, hidden columns) are written from an array.
- `_wp_trash_meta_comments_status` is a map comment id → status text: write it with
  `serialize` (keys become `i:`); its order doesn't matter to WordPress.

## Scenario
tests/scenarios/posts-serialize.yaml: round trips of every type, the WordPress samples above,
UTF-8 lengths, integer-looking keys, refusal of `O:`. Run as `do:` blocks importing the lib.
