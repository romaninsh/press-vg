// Uploaded files on the copy's public media route (chunk 03 questions I1): a route id can't
// hold `/`, so `2026/12/x.jpg` is served at `/wp-content/uploads/2026~12~x.jpg`.

export const UPLOADS_ROUTE = "/wp-content/uploads/";

export function uploadUrl(relpath: string | null | undefined): string {
  if (!relpath) return "";
  return UPLOADS_ROUTE + relpath.split("/").join("~");
}

export interface SizeInfo { name: string; file: string; width: number; height: number }

/** The `sizes` part of _wp_attachment_metadata (PHP-serialized text). */
export function parseSizes(text: string | null | undefined): SizeInfo[] {
  const out: SizeInfo[] = [];
  if (!text) return out;
  const re = /s:\d+:"([^"]+)";a:\d+:\{s:4:"file";s:\d+:"([^"]+)";s:5:"width";i:(\d+);s:6:"height";i:(\d+);/g;
  for (const m of text.matchAll(re)) out.push({ name: m[1] ?? "", file: m[2] ?? "", width: Number(m[3]), height: Number(m[4]) });
  return out;
}

export interface AttachmentLite {
  id: number;
  post_title?: string | null;
  post_excerpt?: string | null;
  post_mime_type?: string | null;
  post_parent?: number | null;
  file?: string | null;
  alt?: string | null;
  width?: number | null;
  height?: number | null;
  sizes?: string | null;
}

const dirOf = (rel: string) => (rel.includes("/") ? rel.slice(0, rel.lastIndexOf("/") + 1) : "");

/** The URL and size of one named size, falling back to the full file (image_downsize). */
export function attachmentSrc(a: AttachmentLite, size: string): { url: string; width: number; height: number } {
  const file = a.file ?? "";
  const s = size === "full" ? undefined : parseSizes(a.sizes).find((x) => x.name === size);
  if (s) return { url: uploadUrl(dirOf(file) + s.file), width: s.width, height: s.height };
  return { url: uploadUrl(file), width: a.width ?? 0, height: a.height ?? 0 };
}

/** srcset over the full file and every size. */
export function srcset(a: AttachmentLite): string {
  const file = a.file ?? "";
  const list = [`${uploadUrl(file)} ${a.width ?? 0}w`];
  for (const s of parseSizes(a.sizes)) list.push(`${uploadUrl(dirOf(file) + s.file)} ${s.width}w`);
  return list.join(", ");
}

/** An `attachments` row as the plain shape the helpers take. */
export function toAttachment(r: { id: string } & Omit<AttachmentLite, "id">): AttachmentLite {
  // model fields are getters: copy them one by one
  return {
    id: Number(r.id), post_title: r.post_title, post_excerpt: r.post_excerpt, post_mime_type: r.post_mime_type,
    post_parent: r.post_parent, file: r.file, alt: r.alt, width: r.width, height: r.height, sizes: r.sizes,
  };
}
