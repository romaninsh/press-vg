# Media Settings

## What the user sees
`/wp-admin/options-media.php`, "Media Settings":

| label | option | control, default | on save |
|---|---|---|---|
| Image sizes: "The sizes listed below determine the maximum dimensions in pixels to use when adding an image to the Media Library." | | | |
| Thumbnail size Width / Height | `thumbnail_size_w`, `thumbnail_size_h` | numbers, 150 / 150 | `absint` |
| Crop thumbnail to exact dimensions (normally thumbnails are proportional) | `thumbnail_crop` | checkbox, 1 | `1` / '' |
| Medium size Max Width / Max Height | `medium_size_w`, `medium_size_h` | 300 / 300 | `absint` |
| Large size Max Width / Max Height | `large_size_w`, `large_size_h` | 1024 / 1024 | `absint` |
| Uploading Files: Organize my uploads into month- and year-based folders | `uploads_use_yearmonth_folders` | checkbox, 1 | `1` / '' |

Store uploads in this folder / Full URL path to files (`upload_path`, `upload_url_path`) appear
only when one of them is already set to a non-default value (not on this install).

## What the original's code does
- `wp-admin/options-media.php`; allow-list `media`: the sizes, `thumbnail_crop`,
  `image_default_size`, `image_default_align`, `image_default_link_type` (not on the form, so
  blanked to '' by every save), `uploads_use_yearmonth_folders` (single site), `upload_path` and
  `upload_url_path` (only when customised).
- Readers: image sizes generated on upload (`wp_generate_attachment_metadata`, chunk 03),
  upload folder `wp_upload_dir` (chunk 03). `medium_large_size_w` (768) has no field.

## What the database shows
Read only. Current values are the defaults; `image_default_link_type` `none`,
`image_default_size` '', `image_default_align` ''.

## Anti-patterns
- Blanking `image_default_link_type` (`none` -> '') because the form doesn't show it: ours
  leaves options the form doesn't show alone.

## What Vantage already does
- Form; nothing to build.

## Our design
- `admin_settings` columns: the eight options above.
- **Action `settings_media_save`**, params the six sizes (int), `thumbnail_crop` (bool),
  `uploads_use_yearmonth_folders` (bool). Body: common check; `absint` each size; checkboxes
  `1` / ''. Chunk 03 reads them (sizes if Vantage can resize, Q6; folders
  `data/uploads/YYYY/MM` when `uploads_use_yearmonth_folders` is `1`, else `data/uploads/`).
- **Web screen `/settings/media`**: as WordPress.

## How it is checked
Scenario `tests/scenarios/settings.yaml`, scenario `media` (a negative size is stored as its absolute
value, as `absint` does, unticked crop stored as '', `image_default_link_type` untouched).
