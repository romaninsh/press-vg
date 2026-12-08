import { useEffect } from "react";
import { useCollection } from "@vantage-ui/client/react";
import { useDb } from "../db";
import { contentNeeds, titleText } from "../lib/content";
import { toAttachment, type AttachmentLite } from "../lib/media";
import type { PostView } from "../lib/view";
import { useSite } from "../site";

/** wp_get_document_title: "<page> – <site>", home "<site> – <tagline>". */
export function useDocTitle(title: string | null, home = false) {
  const { settings } = useSite();
  useEffect(() => {
    const site = titleText(settings.blogname);
    const tagline = titleText(settings.blogdescription);
    document.title = home || !title ? (tagline ? `${site} – ${tagline}` : site) : `${titleText(title)} – ${site}`;
  }, [title, home, settings.blogname, settings.blogdescription]);
}

/** Every attachment the given posts need (featured images, captions, galleries) in two reads. */
export function useAttachments(posts: PostView[]): { byId: Map<number, AttachmentLite>; children: Map<number, AttachmentLite[]> } {
  const db = useDb();
  const ids = new Set<number>();
  const parents = new Set<number>();
  for (const p of posts) {
    if (p.thumbnailId) ids.add(p.thumbnailId);
    const need = contentNeeds(p.content);
    need.ids.forEach((i) => ids.add(i));
    if (need.children) parents.add(p.id);
  }
  const idList = [...ids].sort((a, b) => a - b);
  const parentList = [...parents].sort((a, b) => a - b);
  const byIds = useCollection(db.attachments.where({ ID: idList.length ? idList : [0] }));
  const byParent = useCollection(db.attachments.where({ post_parent: parentList.length ? parentList : [-1] }).sort("menu_order", "asc"));
  const byId = new Map<number, AttachmentLite>();
  const children = new Map<number, AttachmentLite[]>();
  for (const r of byIds.items) byId.set(Number(r.id), toAttachment(r));
  for (const r of byParent.items) {
    const a = toAttachment(r);
    byId.set(a.id, a);
    const list = children.get(a.post_parent ?? 0) ?? [];
    list.push(a);
    children.set(a.post_parent ?? 0, list);
  }
  return { byId, children };
}
