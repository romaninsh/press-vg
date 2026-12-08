// Media helpers shared by the library, the uploader and the editor dialogs (chunk 03 notes:
// storage.md "Serving", upload.md, editor-dialogs.md).
//
// Files are served by the API's public media route at /wp-content/uploads/<path with ~>: a
// route id can't hold `/` (questions.md V1), so `2026/12/x.jpg` is `2026~12~x.jpg`. Stored HTML
// keeps WordPress's absolute URLs (`http://site/wp-content/uploads/2026/12/x.jpg`); the screens
// map them to the route before showing them and back before saving.
import type { Db } from "./run";
import { runAction } from "./run";

export const UPLOADS_ROUTE = "/wp-content/uploads/";
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

/** The copy's own URL of a file under the uploads folder (`2026/12/x.jpg`). */
export function uploadUrl(relpath: string | null | undefined): string {
  if (!relpath) return "";
  return UPLOADS_ROUTE + relpath.split("/").join("~");
}

/** WordPress's absolute upload URLs (and relative ones) in HTML -> the copy's route. */
export function localizeUploads(html: string): string {
  return html.replace(/(?:https?:\/\/[^\s"'<>]+?)?\/wp-content\/uploads\/([^\s"'<>?#,]+)/g,
    (_m, path: string) => UPLOADS_ROUTE + path.split("/").join("~"));
}

/** The reverse, before a save: route paths back to `siteBase/wp-content/uploads/2026/12/x.jpg`. */
export function globalizeUploads(html: string, siteBase: string): string {
  return html.replace(/(^|[^\w/.:-])\/wp-content\/uploads\/([^\s"'<>?#,/]+)/g,
    (_m, pre: string, path: string) => `${pre}${siteBase}/wp-content/uploads/${path.split("~").join("/")}`);
}

/** The site address in front of `/wp-content/uploads/` in an attachment's guid. */
export function uploadsBase(guid: string | null | undefined): string {
  const g = guid ?? "";
  const i = g.indexOf("/wp-content/uploads/");
  return i >= 0 ? g.slice(0, i) : "";
}

export const fileName = (rel: string | null | undefined) => (rel ?? "").split("/").pop() ?? "";
export const dirOf = (rel: string | null | undefined) => {
  const r = rel ?? "";
  const i = r.lastIndexOf("/");
  return i >= 0 ? r.slice(0, i + 1) : "";
};

/** size_format: KB without decimals under 1 MB, one decimal above. */
export function sizeFormat(bytes: number | null | undefined): string {
  const b = bytes ?? 0;
  if (b >= 1048576) return `${Math.round((b / 1048576) * 10) / 10} MB`;
  if (b >= 1024) return `${Math.round(b / 1024)} KB`;
  return `${b} B`;
}

export interface SizeInfo { name: string; file: string; width: number; height: number }

/** The image sizes listed in `_wp_attachment_metadata` (admin_media.sizes_text). */
export function parseSizes(text: string | null | undefined): SizeInfo[] {
  const out: SizeInfo[] = [];
  if (!text) return out;
  const re = /s:\d+:"([^"]+)";a:\d+:\{s:4:"file";s:\d+:"([^"]+)";s:5:"width";i:(\d+);s:6:"height";i:(\d+);/g;
  for (const m of text.matchAll(re)) out.push({ name: m[1] ?? "", file: m[2] ?? "", width: Number(m[3]), height: Number(m[4]) });
  return out;
}

export const SIZE_LABELS: Record<string, string> = {
  thumbnail: "Thumbnail", medium: "Medium", large: "Large", full: "Full Size",
};

/** What a media item needs for the builders below (a row of the `media` entity). */
export interface MediaItem {
  id: string;
  post_title?: string | null; post_excerpt?: string | null; post_content?: string | null;
  post_mime_type?: string | null; mime_group?: string | null; guid?: string | null; file?: string | null;
  alt?: string | null; width?: number | null; height?: number | null; filesize?: number | null;
  thumb_file?: string | null; medium_file?: string | null; large_file?: string | null; sizes_text?: string | null;
  post_parent?: number | null; parent_title?: string | null; post_date?: string | null; author_name?: string | null;
  post_name?: string | null; post_author?: number | null; comment_status?: string | null; ping_status?: string | null;
  parent_type?: string | null; comment_count?: number | null; post_modified?: string | null;
}

/** Sizes offered in "Attachment display settings": only those that exist, plus Full Size. */
export function sizeChoices(a: MediaItem): SizeInfo[] {
  const have = parseSizes(a.sizes_text);
  const out: SizeInfo[] = [];
  for (const n of ["thumbnail", "medium", "large"]) {
    const s = have.find((x) => x.name === n);
    if (s) out.push(s);
  }
  out.push({ name: "full", file: fileName(a.file), width: a.width ?? 0, height: a.height ?? 0 });
  return out;
}

/** The absolute WordPress URL of the file of one size (stored HTML uses it). */
export function sizeUrl(a: MediaItem, size: string): string {
  const base = uploadsBase(a.guid);
  const s = size === "full" ? null : parseSizes(a.sizes_text).find((x) => x.name === size);
  const rel = s ? dirOf(a.file) + s.file : a.file ?? "";
  return `${base}/wp-content/uploads/${rel}`;
}

export const attachmentPageUrl = (a: MediaItem) => `${uploadsBase(a.guid)}/?attachment_id=${a.id}`;

const escAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export type Align = "left" | "center" | "right" | "none";
export type LinkTo = "none" | "file" | "post" | "custom";
export interface DisplaySettings { align: Align; link: LinkTo; linkUrl?: string; size: string }

/** get_image_send_to_editor (+ image_add_caption): the HTML "Insert into post" writes. */
export function insertImageHtml(a: MediaItem, d: DisplaySettings): string {
  const sizes = sizeChoices(a);
  const s = sizes.find((x) => x.name === d.size) ?? sizes[sizes.length - 1]!;
  const src = sizeUrl(a, s.name);
  const hw = s.width && s.height ? `width="${s.width}" height="${s.height}" ` : "";
  let html = `<img src="${escAttr(src)}" alt="${escAttr(a.alt ?? "")}" ${hw}class="align${d.align} size-${s.name} wp-image-${a.id}" />`;
  const url = d.link === "file" ? sizeUrl(a, "full") : d.link === "post" ? attachmentPageUrl(a) : d.link === "custom" ? d.linkUrl ?? "" : "";
  if (url) {
    const rel = d.link === "post" ? ` rel="attachment wp-att-${a.id}"` : "";
    html = `<a href="${escAttr(url)}"${rel}>${html}</a>`;
  }
  const caption = (a.post_excerpt ?? "").trim();
  if (!caption) return html;
  html = html.replace(/(class=["'][^'"]*)align(none|left|right|center)\s?/, "$1");
  const cap = caption.replace(/\r\n|\r/g, "\n").replace(/[ \n\t]*\n[\t ]*/g, "<br />");
  return `[caption id="attachment_${a.id}" align="align${d.align}" width="${s.width}"]${html} ${cap}[/caption]`;
}

/** Any other file: a link with the title (or the title alone with Link To: None). */
export function insertFileHtml(a: MediaItem, link: LinkTo, linkUrl = ""): string {
  const title = a.post_title ?? "";
  const url = link === "file" ? sizeUrl(a, "full") : link === "post" ? attachmentPageUrl(a) : link === "custom" ? linkUrl : "";
  if (!url) return title;
  const rel = link === "post" ? ` rel="attachment wp-att-${a.id}"` : "";
  return `<a href="${escAttr(url)}"${rel}>${title}</a>`;
}

export interface GallerySettings { link: "post" | "file" | "none"; columns: number; random: boolean; size: string }
export const GALLERY_DEFAULTS: GallerySettings = { link: "post", columns: 3, random: false, size: "thumbnail" };

/** `[gallery …]`: only the settings that differ from WordPress's defaults, then the ids. */
export function galleryShortcode(ids: (string | number)[], g: GallerySettings = GALLERY_DEFAULTS): string {
  const attrs: string[] = [];
  if (g.link !== "post") attrs.push(`link="${g.link}"`);
  if (g.columns !== 3) attrs.push(`columns="${g.columns}"`);
  if (g.size !== "thumbnail") attrs.push(`size="${g.size}"`);
  if (g.random) attrs.push(`orderby="rand"`);
  attrs.push(`ids="${ids.join(",")}"`);
  return `[gallery ${attrs.join(" ")}]`;
}

/** The type filter of the library (wp_get_post_mime_types groups, then Unattached and Mine). */
export const TYPE_FILTERS: { value: string; label: string }[] = [
  { value: "", label: "All media items" },
  { value: "image", label: "Images" },
  { value: "audio", label: "Audio" },
  { value: "video", label: "Video" },
  { value: "document", label: "Documents" },
  { value: "spreadsheet", label: "Spreadsheets" },
  { value: "archive", label: "Archives" },
  { value: "detached", label: "Unattached" },
  { value: "mine", label: "Mine" },
];

export const ICONS: Record<string, string> = {
  image: "🖼", audio: "♫", video: "▶", document: "📄", spreadsheet: "▦", archive: "🗜", other: "📄",
};

/** The upper-cased extension ("JPG"), as the Edit Media screen shows the file type. */
export const extLabel = (rel: string | null | undefined) => (fileName(rel).split(".").pop() ?? "").toUpperCase();

/** The extensions the server accepts (lib/media.rhai allowed_types), for the picker's accept. */
export const ACCEPT = ".jpg,.jpeg,.jpe,.gif,.png,.webp,.avif,.heic,.heif,.ico,.pdf,.doc,.docx,.odt,.rtf,.txt,.csv,.xls,.xlsx,.ods,.ppt,.pptx,.odp,.key,.numbers,.pages,.psd,.mp3,.m4a,.ogg,.wav,.flac,.mp4,.m4v,.mov,.webm,.ogv,.avi,.wmv,.3gp,.zip,.gz,.7z,.rar";

export interface UploadDone { attachment_id: number; title: string; url: string; path: string; thumb_path: string }

/** start -> PUT the bytes (with progress) -> finish. Errors come back as messages, WordPress's words. */
export async function uploadFile(db: Db, file: File, postId: number, onProgress: (fraction: number) => void): Promise<{ ok: true; value: UploadDone } | { ok: false; message: string }> {
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, message: "This file exceeds the maximum upload size for this site." };
  const started = await runAction<{ id: string; put_url: string; headers: Record<string, string> }>(db, "media_upload_start",
    { name: file.name, content_type: file.type || "application/octet-stream", size: file.size, post_id: postId });
  if (!started.ok) return started;
  const u = new URL(started.value.put_url, window.location.origin);
  const put = await new Promise<string | null>((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", u.pathname + u.search);
    for (const [k, v] of Object.entries(started.value.headers ?? {})) xhr.setRequestHeader(k, String(v));
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300 ? null : `The upload failed (${xhr.status}).`);
    xhr.onerror = () => resolve("The upload failed: the connection was lost.");
    xhr.send(file);
  });
  if (put) return { ok: false, message: put };
  onProgress(1);
  return runAction<UploadDone>(db, "media_upload_finish", { id: started.value.id });
}
