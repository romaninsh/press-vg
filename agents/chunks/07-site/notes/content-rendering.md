# Rendering post content: paragraphs, more tag, shortcodes, images, block markup

## What the user sees
Post and page bodies as WordPress shows them: paragraphs, headings, lists, images with
captions, galleries in a grid; unknown shortcodes as plain text (`[unknown_code]`); posts
written in the block editor look like they do on the reference site.

## What the original's code does
The `the_content` filters (wp-includes/default-filters.php), in order: do_blocks (block
markup → HTML; the comments are delimiters), wptexturize (smart quotes, dashes, ellipses),
convert_smilies, wpautop (only for content without blocks: blank lines → `<p>`, single
newlines → `<br />`, not inside `<pre>`, block-level tags left alone), shortcode_unautop,
prepend_attachment, wp_filter_content_tags (adds `srcset`/`sizes`, `loading="lazy"`,
`decoding="async"`, width/height to `<img class="wp-image-ID">`), do_shortcode, convert
`<!--more-->` (single view: `<span id="more-ID"></span>`), capital_P_dangit.

Shortcodes we render (chunks.md Q7):
- `[caption id="attachment_40" align="alignnone" width="300"]<img …/> Caption text[/caption]`
  (wp-includes/media.php:img_caption_shortcode) →
  `<figure id="attachment_40" aria-describedby="caption-attachment-40" style="width: 300px" class="wp-caption alignnone"><img …/><figcaption id="caption-attachment-40" class="wp-caption-text">Caption text</figcaption></figure>`;
  the caption is the text after the image (or the `caption` attribute).
- `[gallery ids="40,42" columns="3" size="thumbnail" link="file|none|" orderby="rand"]`
  (media.php:gallery_shortcode): without `ids`, the images attached to the post
  (`post_parent`, image mime, `menu_order ASC, ID ASC`); default 3 columns, thumbnail size,
  link to the attachment page (with attachment pages off, that redirects to the file; ours
  links straight to the file); each item a figure with the image and, when the attachment has
  a caption, a `figcaption`.

Observed on post 78 (Test 07 more and shortcodes): exactly the markup above; `[unknown_code]`
shown as `<p>[unknown_code]</p>`; the list view showed the teaser and
`(more…)` with aria-label "Continue reading Test 07 more and shortcodes".

## Anti-patterns
- Absolute upload URLs (`http://localhost:8080/wp-content/uploads/…`) stored in content tie it
  to one host: kept as stored (WordPress compatibility), rewritten on display.

## What Vantage already does
- Nothing for content rendering; it is a frontend library of ours.

## Our design (`web/site/src/lib/content.ts`, unit-tested; shared with the admin's preview)
`renderContent(html, {post, teaser, page, settings, attachments})` returns sanitized HTML:
1. Split on `<!--nextpage-->` and pick `page`; in `teaser` mode cut at `<!--more…-->` and add
   the more link; in full mode replace it with `<span id="more-ID"></span>`.
2. Block markup (`<!-- wp:… -->`): strip the comments, keep the HTML between them (blocks
   that are only a comment, such as `wp:latest-posts`, render nothing). `wpautop` is skipped
   for content that has blocks.
3. Otherwise `wpautop` (a port of wp-includes/formatting.php:wpautop) and `shortcode_unautop`.
4. `wptexturize` for the common cases (quotes, apostrophes, `--`/`---`, `...`), skipping
   `<pre>`, `<code>`, `<kbd>`, `<style>`, `<script>`, shortcode attributes.
5. Shortcodes: `[caption]` and `[gallery]` as above (attachments read with
   `attachments.where({post_parent})` or by ids); every other `[...]` left as text.
6. Upload URLs: `{siteurl}/wp-content/uploads/` → `/wp-content/uploads/` (the media route,
   chunk 03 storage.md); `<img class="wp-image-ID">` gets `srcset`/`sizes`/`loading="lazy"`
   from the attachment's `sizes` when it has none.
7. Same-site links (`{home}…`) become SPA links (routing.md).
8. Sanitize with DOMPurify, allowing what WordPress's `unfiltered_html` authors can write
   except scripts, event handlers and `javascript:` URLs (the admin is trusted, but the
   site's origin also serves the API). `<iframe>` from well-known video hosts are kept.
Smilies are not converted (Answered A9).

## How it is checked
Unit tests: wpautop cases from WordPress's own behaviour (captured by running `wpautop` in the
reference container on 10 inputs), caption and gallery markup equal to post 78's output (minus
host), more/nextpage, block markup, URL rewriting. Side by side on post 78.
