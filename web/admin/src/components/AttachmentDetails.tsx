// "Attachment details": the facts of one media item and its fields (Alternative Text, Title,
// Caption, Description), each saved when it loses focus ("Saved."), File URL with "Copy URL to
// clipboard", and the links View media file | Edit more details | Download file | Delete
// permanently. As the library's modal (with previous / next) and as the pickers' sidebar
// (`compact`). Chunk 03 notes/details-edit.md.
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { useDb } from "../db";
import { refresh, runAction } from "../lib/run";
import { phpDate } from "../lib/wp";
import { fileName, ICONS, sizeFormat, uploadUrl, type MediaItem } from "../lib/media";

type Field = "alt" | "title" | "caption" | "description";

/** Save one field of an attachment (media_update with only that field). */
export function useFieldSaver(id: string) {
  const db = useDb();
  const [state, setState] = useState<Partial<Record<Field, "saving" | "saved" | string>>>({});
  async function save(field: Field, value: string) {
    setState((s) => ({ ...s, [field]: "saving" }));
    const r = await runAction(db, "media_update", { id: Number(id), [field]: value });
    setState((s) => ({ ...s, [field]: r.ok ? "saved" : r.message }));
    if (r.ok) await refresh(db);
  }
  return { state, save };
}

function SaveState({ s }: { s?: string }) {
  if (!s) return null;
  if (s === "saving") return <span className="spinner is-active" aria-label="Saving" />;
  if (s === "saved") return <span className="saved" role="status">Saved.</span>;
  return <span className="error" role="alert">{s}</span>;
}

/** The preview: the large (else medium, else full) image, or the type icon. */
export function MediaPreview({ a }: { a: MediaItem }) {
  if (a.mime_group === "image") {
    const rel = a.large_file ?? a.medium_file ?? a.file;
    return <img className="details-image" src={uploadUrl(rel)} alt={a.alt ?? ""} />;
  }
  if (a.mime_group === "video") return <video className="details-video" controls src={uploadUrl(a.file)} />;
  if (a.mime_group === "audio") return <audio controls src={uploadUrl(a.file)} />;
  return <div className="details-icon" aria-hidden>{ICONS[a.mime_group ?? "other"] ?? "📄"}</div>;
}

export function FileFacts({ a, dateFormat = "F j, Y", screen }: { a: MediaItem; dateFormat?: string; screen?: boolean }) {
  const row = (label: string, v: ReactNode) => <div className={`facts-${label.toLowerCase().replace(/\W+/g, "-")}`}><strong>{label}:</strong> {v}</div>;
  return (
    <div className="details">
      {row("Uploaded on", phpDate(dateFormat, a.post_date ?? ""))}
      {row("Uploaded by", a.author_name ?? "")}
      {a.post_parent ? row("Uploaded to", <Link to={`/${a.parent_type === "page" ? "pages" : "posts"}/${a.post_parent}/edit`}>{a.parent_title || "(no title)"}</Link>) : null}
      {!screen && row("File name", fileName(a.file))}
      {!screen && row("File type", a.post_mime_type ?? "")}
      {!screen && row("File size", sizeFormat(a.filesize))}
      {!screen && a.width ? row("Dimensions", `${a.width} by ${a.height} pixels`) : null}
    </div>
  );
}

export function CopyUrl({ url, id = "attachment-details-copy-link" }: { url: string; id?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <span className="setting" data-setting="url">
      <label htmlFor={id} className="name">File URL:</label>
      <input type="text" className="attachment-details-copy-link" id={id} value={url} readOnly />
      <span className="copy-to-clipboard-container">
        <button type="button" className="button button-small copy-attachment-url"
          onClick={() => { void navigator.clipboard?.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>
          Copy URL to clipboard
        </button>
        {copied && <span className="success" role="status">Copied!</span>}
      </span>
    </span>
  );
}

/** The editable fields, saved on blur. */
export function DetailFields({ a, compact }: { a: MediaItem; compact?: boolean }) {
  const { state, save } = useFieldSaver(a.id);
  const [v, setV] = useState({ alt: a.alt ?? "", title: a.post_title ?? "", caption: a.post_excerpt ?? "", description: a.post_content ?? "" });
  useEffect(() => {
    setV({ alt: a.alt ?? "", title: a.post_title ?? "", caption: a.post_excerpt ?? "", description: a.post_content ?? "" });
  }, [a.id, a.alt, a.post_title, a.post_excerpt, a.post_content]);
  const stored = { alt: a.alt ?? "", title: a.post_title ?? "", caption: a.post_excerpt ?? "", description: a.post_content ?? "" };
  const blur = (f: Field) => { if (v[f] !== stored[f]) void save(f, v[f]); };
  const pre = compact ? "picker-" : "";
  return (
    <div className="settings">
      {a.mime_group === "image" && (
        <span className="setting has-description" data-setting="alt">
          <label htmlFor={`${pre}attachment-details-alt-text`} className="name">Alternative Text</label>
          <textarea id={`${pre}attachment-details-alt-text`} value={v.alt} onChange={(e) => setV({ ...v, alt: e.target.value })} onBlur={() => blur("alt")} />
          <SaveState s={state.alt} />
        </span>
      )}
      {a.mime_group === "image" && (
        <p className="description" id="alt-text-description">
          <a href="https://www.w3.org/WAI/tutorials/images/decision-tree/" target="_blank" rel="noreferrer">Learn how to describe the purpose of the image</a>. Leave empty if the image is purely decorative.
        </p>
      )}
      <span className="setting" data-setting="title">
        <label htmlFor={`${pre}attachment-details-title`} className="name">Title</label>
        <input type="text" id={`${pre}attachment-details-title`} value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} onBlur={() => blur("title")} />
        <SaveState s={state.title} />
      </span>
      <span className="setting" data-setting="caption">
        <label htmlFor={`${pre}attachment-details-caption`} className="name">Caption</label>
        <textarea id={`${pre}attachment-details-caption`} value={v.caption} onChange={(e) => setV({ ...v, caption: e.target.value })} onBlur={() => blur("caption")} />
        <SaveState s={state.caption} />
      </span>
      <span className="setting" data-setting="description">
        <label htmlFor={`${pre}attachment-details-description`} className="name">Description</label>
        <textarea id={`${pre}attachment-details-description`} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} onBlur={() => blur("description")} />
        <SaveState s={state.description} />
      </span>
      <CopyUrl url={a.guid ?? ""} id={`${pre}attachment-details-copy-link`} />
    </div>
  );
}

export const CONFIRM_ONE = "You are about to permanently delete this item from your site.\nThis action cannot be undone.\n 'Cancel' to stop, 'OK' to delete.";
export const CONFIRM_MANY = "You are about to permanently delete these items from your site.\nThis action cannot be undone.\n 'Cancel' to stop, 'OK' to delete.";

/** The modal of the library grid (upload.php?item=40). */
export function AttachmentDetailsModal({ a, onClose, onPrev, onNext, onDelete, dateFormat }: {
  a: MediaItem; onClose: () => void; onPrev?: () => void; onNext?: () => void; onDelete: () => void; dateFormat?: string;
}) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.("input, textarea, select")) return;
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && onPrev) onPrev();
      if (e.key === "ArrowRight" && onNext) onNext();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose, onPrev, onNext]);
  return (
    <div className="media-modal-backdrop" role="presentation" onClick={onClose}>
      <div className="media-modal wp-core-ui" role="dialog" aria-modal="true" aria-labelledby="media-modal-title" onClick={(e) => e.stopPropagation()}>
        <div className="edit-media-header">
          <button type="button" className="left dashicons" disabled={!onPrev} onClick={onPrev} aria-label="Edit previous media item">‹</button>
          <button type="button" className="right dashicons" disabled={!onNext} onClick={onNext} aria-label="Edit next media item">›</button>
          <button type="button" className="close" onClick={onClose} aria-label="Close dialog">×</button>
        </div>
        <div className="media-frame-title"><h1 id="media-modal-title">Attachment details</h1></div>
        <div className="media-frame-content attachment-details save-ready">
          <div className="attachment-media-view"><div className="thumbnail"><MediaPreview a={a} /></div></div>
          <div className="attachment-info">
            <FileFacts a={a} dateFormat={dateFormat} />
            <DetailFields a={a} />
            <div className="actions">
              <a href={uploadUrl(a.file)} target="_blank" rel="noreferrer">View media file</a>
              <span className="links-separator">|</span>
              <Link to={`/media/${a.id}/edit`}>Edit more details</Link>
              <span className="links-separator">|</span>
              <a href={uploadUrl(a.file)} download={fileName(a.file)}>Download file</a>
              <span className="links-separator">|</span>
              <button type="button" className="button-link delete-attachment" onClick={() => { if (window.confirm(CONFIRM_ONE)) onDelete(); }}>Delete permanently</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
