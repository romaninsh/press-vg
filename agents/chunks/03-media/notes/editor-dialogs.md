# Insert Media, Create Gallery and the featured image (in the editor)

Needs chunk 01's editor (Visual tab TipTap, Text tab raw HTML). The dialogs are ours; the
HTML they insert is WordPress's.

## What the user sees
- **"Add Media"** button above the editor opens a full-window modal. Left menu: "Insert
  Media", "Create Gallery", "Set Featured Image" (classic editor also lists "Insert from URL";
  left out, see Q5). Tabs "Upload files" (the drop zone) and "Media Library" (the grid with
  the type and date filters and search, "Uploaded to this post" in the type filter).
  Selecting an item shows "Attachment details" in the sidebar (the same fields as the modal,
  editable) and "Attachment display settings": Alignment (Left, Center, Right, None), Link To
  (None, Media File, Attachment Page, Custom URL + field), Size (Thumbnail – 150 × 150,
  Medium – 300 × 225, Large – 1024 × 768, Full Size – 1600 × 1200; only sizes that exist).
  Button "Insert into post". Several items can be selected and are inserted one after another.
- **Create Gallery**: select images (numbered), "Create a new gallery", then the gallery edit
  view: drag to reorder, caption per image, "Reverse order", Gallery Settings (Link To:
  Attachment Page / Media File / None; Columns 1–9, default 3; Random Order; Size: Thumbnail,
  Medium, Large, Full Size), button "Insert gallery".
- **Featured image** meta box in the editor's sidebar: "Set featured image" link → modal
  titled "Featured image" with the Upload/Library tabs and button "Set featured image". After
  setting: the image (linked, click to replace), "Click the image to edit or update" and
  "Remove featured image".

## What the original's code does
- wp-admin/includes/ajax-actions.php:wp_ajax_send_attachment_to_editor: when the attachment is
  unattached (`post_parent` 0) it is attached to the post being edited. Images:
  get_image_send_to_editor → get_image_tag:
  `<img src="{url of size}" alt="{alt}" width="{w}" height="{h}" class="align{align} size-{size} wp-image-{id}" />`,
  wrapped in `<a href="{link}">…</a>` when Link To is set (Attachment Page adds
  `rel="attachment wp-att-{id}"`). With a caption, image_add_caption turns it into
  `[caption id="attachment_{id}" align="align{align}" width="{w}"]{html} {caption}[/caption]`
  (the `align…` class removed from the img; line breaks in the caption → `<br />`). Other
  files: a link with the title as text; audio/video: `[audio src=…]` / `[video …]` shortcodes
  (left out: those render as text on our site, Q7).
- Uploading from the editor attaches the new files to the post (post_parent) and files them
  under the post's month (upload.md).
- Gallery: `[gallery ids="40,42"]` plus `columns="2"`, `size="medium"`, `link="file"` /
  `link="none"`, `orderby="rand"` when not default.
- wp-includes/post.php:set_post_thumbnail: `_thumbnail_id` meta = attachment id (only for
  images or files with a thumbnail); delete_post_thumbnail removes the meta. The classic box
  saves through ajax at once (wp_ajax_set_post_thumbnail), not with the post.

## What the database shows
set_post_thumbnail(39, 40) added `wp_postmeta` (39, `_thumbnail_id`, `40`). Nothing else.
Inserting an unattached image into post 39 sets that attachment's `post_parent` to 39.

## Anti-patterns
- Three dialogs that are the same library with different buttons: ours is one
  `MediaPicker` component with a mode (`insert`, `gallery`, `featured`).
- The featured image saves immediately even if the post is then not saved: kept (users expect
  it), done by an action.

## What Vantage already does
- The library inside the picker is the `media` entity (library.md); uploads are
  `MediaUploader` (upload.md).

## Our design
- Actions (admin API): `post_set_thumbnail(post_id, attachment_id)` (refuses a non-image:
  "Sorry, you are not allowed to attach files to this post."; upserts one `_thumbnail_id`
  row), `post_remove_thumbnail(post_id)`, and `media_attach(ids, post_id, only_unattached:
  true)` called when inserting (library.md).
- Web: `MediaPicker` (modes as above), `insertImageHtml(att, {align, link, size, custom})` and
  `galleryShortcode(ids, settings)` in `web/admin/src/lib/media.ts`, producing exactly the
  strings above; the Visual tab inserts the HTML through TipTap (images with caption kept as
  the shortcode text in a paragraph; the Text tab shows it raw). `FeaturedImageBox` in the
  editor sidebar.
- `admin_post` (chunk 01) gains `thumbnail_id` for the box.

## Scenario
`tests/scenarios/media.yaml#featured-image` (set, replace, remove) and `#insert-attaches`.
The HTML builders are unit-tested in the web app (`web_run npm test`): exact strings for
none/left/center/right, each Link To, with and without caption.
