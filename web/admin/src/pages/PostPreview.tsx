// Preview of unsaved changes: the editor leaves the title and content in sessionStorage
// (press-preview-<id>); without them the saved post is shown. No autosave row (chunk 08).
import { useMemo } from "react";
import { useParams } from "react-router";
import { observer, useRecord } from "@vantage-ui/client/react";
import { useDb } from "../db";
import { localizeUploads } from "../lib/media";

export const PostPreview = observer(() => {
  const db = useDb();
  const { id = "" } = useParams();
  const ref = useMemo(() => db.post_edit.ref(id), [db, id]);
  const { value } = useRecord(ref);
  let draft: { title: string; content: string } | null = null;
  try { draft = JSON.parse(sessionStorage.getItem(`press-preview-${id}`) ?? "null"); } catch { draft = null; }
  const title = draft?.title ?? value?.post_title ?? "";
  const content = draft?.content ?? value?.post_content ?? "";
  // Classic content keeps paragraphs as blank lines: show them as paragraphs (wpautop's job).
  // Uploaded files come from the copy's own media route (chunk 03), never from WordPress.
  const html = localizeUploads(/<(p|div|h\d|ul|ol|blockquote|pre|figure)[\s>]/i.test(content)
    ? content
    : content.split(/\n\s*\n/).map((p) => `<p>${p.replace(/\n/g, "<br />")}</p>`).join(""));
  return (
    <div className="press-preview">
      <div className="press-preview-banner" role="status">Preview — this is how the post reads with your unsaved changes.</div>
      <article className="press-preview-article">
        <h1>{title || "(no title)"}</h1>
        {/* Stored HTML is unfiltered for administrators and editors, so it renders in a sandboxed
            frame with no scripts and no access to this page (or its sign-in token). */}
        <iframe className="entry-content" title="Post content" sandbox=""
          srcDoc={`<!doctype html><meta charset="utf-8"><base href="${window.location.origin}/"><style>body{font:17px/1.7 Georgia,serif;color:#1d2327;margin:0}img{max-width:100%;height:auto}blockquote{border-left:3px solid #ccc;margin-left:0;padding-left:1em}</style>${html}`} />
      </article>
    </div>
  );
});
