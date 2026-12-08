// One media dialog for the editor and settings (WordPress has three that are the same library
// with different buttons): Insert Media (display settings, Insert into post), Create Gallery
// (numbered selection, then the gallery edit view and Insert gallery), Set Featured Image, and
// Choose a Site Icon. Tabs "Upload files" (the drop zone; new files are attached to the post)
// and "Media Library" (filters, search, Load more). Chunk 03 notes/editor-dialogs.md.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { observer, useCount, useWindow } from "@vantage-ui/client/react";
import { useDb } from "../db";
import type { Me } from "../auth";
import { refresh, runAction } from "../lib/run";
import {
  galleryShortcode, GALLERY_DEFAULTS, insertFileHtml, insertImageHtml, sizeChoices, SIZE_LABELS, uploadUrl,
  type Align, type DisplaySettings, type GallerySettings, type LinkTo, type MediaItem,
} from "../lib/media";
import { MediaGrid } from "./MediaGrid";
import { MediaUploader } from "./MediaUploader";
import { DetailFields, FileFacts } from "./AttachmentDetails";
import { MonthFilter, TypeFilter, mediaWhere } from "../pages/MediaLibrary";

export type PickerMode = "insert" | "featured" | "icon" | "logo";
type State = "insert" | "gallery" | "gallery-edit" | "featured" | "icon" | "logo";

const TITLES: Record<State, string> = {
  insert: "Insert Media", gallery: "Create Gallery", "gallery-edit": "Edit Gallery", featured: "Featured image", icon: "Choose a Site Icon",
  logo: "Select logo",
};

/** Attachment Display Settings (the insert state). */
export function DisplaySettingsForm({ a, value, onChange }: { a: MediaItem; value: DisplaySettings; onChange: (v: DisplaySettings) => void }) {
  const isImage = a.mime_group === "image";
  return (
    <div className="attachment-display-settings">
      <h2>Attachment Display Settings</h2>
      {isImage && (
        <span className="setting align">
          <label htmlFor="attachment-display-settings-alignment" className="name">Alignment</label>
          <select id="attachment-display-settings-alignment" className="alignment" value={value.align} onChange={(e) => onChange({ ...value, align: e.target.value as Align })}>
            <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option><option value="none">None</option>
          </select>
        </span>
      )}
      <span className="setting">
        <label htmlFor="attachment-display-settings-link-to" className="name">Link To</label>
        <select id="attachment-display-settings-link-to" className="link-to" value={value.link} onChange={(e) => onChange({ ...value, link: e.target.value as LinkTo })}>
          <option value="none">None</option><option value="file">Media File</option><option value="post">Attachment Page</option><option value="custom">Custom URL</option>
        </select>
      </span>
      {value.link === "custom" && (
        <span className="setting">
          <label htmlFor="attachment-display-settings-link-to-custom" className="name">URL</label>
          <input type="text" id="attachment-display-settings-link-to-custom" className="link-to-custom" value={value.linkUrl ?? ""}
            onChange={(e) => onChange({ ...value, linkUrl: e.target.value })} />
        </span>
      )}
      {isImage && (
        <span className="setting">
          <label htmlFor="attachment-display-settings-size" className="name">Size</label>
          <select id="attachment-display-settings-size" className="size" value={value.size} onChange={(e) => onChange({ ...value, size: e.target.value })}>
            {sizeChoices(a).map((s) => <option key={s.name} value={s.name}>{SIZE_LABELS[s.name] ?? s.name} – {s.width} × {s.height}</option>)}
          </select>
        </span>
      )}
    </div>
  );
}

/** The gallery edit view: reorder (drag, or the arrows), captions, settings. */
export function GalleryEdit({ items, onReorder, value, onChange }: {
  items: MediaItem[]; onReorder: (ids: string[]) => void; value: GallerySettings; onChange: (g: GallerySettings) => void;
}) {
  const drag = useRef<number | null>(null);
  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length) return;
    const ids = items.map((a) => a.id);
    const [x] = ids.splice(from, 1);
    if (x === undefined) return;
    ids.splice(to, 0, x);
    onReorder(ids);
  };
  return (
    <div className="gallery-edit">
      <ul className="attachments ui-sortable" aria-label="Gallery images">
        {items.map((a, i) => (
          <li key={a.id} className="attachment selection" draggable
            onDragStart={() => { drag.current = i; }} onDragOver={(e) => e.preventDefault()}
            onDrop={() => { if (drag.current !== null) move(drag.current, i); drag.current = null; }}>
            <div className="attachment-preview"><div className="thumbnail"><div className="centered"><img src={uploadUrl(a.thumb_file ?? a.file)} alt="" draggable={false} /></div></div></div>
            <div className="gallery-order">
              <button type="button" className="button-link" aria-label={`Move ${a.post_title} earlier`} disabled={i === 0} onClick={() => move(i, i - 1)}>‹</button>
              <button type="button" className="button-link" aria-label={`Move ${a.post_title} later`} disabled={i === items.length - 1} onClick={() => move(i, i + 1)}>›</button>
            </div>
            <GalleryCaption a={a} />
          </li>
        ))}
      </ul>
      <div className="gallery-settings">
        <button type="button" className="button gallery-reverse" onClick={() => onReorder(items.map((a) => a.id).reverse())}>Reverse order</button>
        <h2>Gallery Settings</h2>
        <span className="setting">
          <label htmlFor="gallery-settings-link-to" className="name">Link To</label>
          <select id="gallery-settings-link-to" value={value.link} onChange={(e) => onChange({ ...value, link: e.target.value as GallerySettings["link"] })}>
            <option value="post">Attachment Page</option><option value="file">Media File</option><option value="none">None</option>
          </select>
        </span>
        <span className="setting">
          <label htmlFor="gallery-settings-columns" className="name">Columns</label>
          <select id="gallery-settings-columns" value={value.columns} onChange={(e) => onChange({ ...value, columns: Number(e.target.value) })}>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </span>
        <span className="setting">
          <input type="checkbox" id="gallery-settings-random-order" checked={value.random} onChange={(e) => onChange({ ...value, random: e.target.checked })} />
          <label htmlFor="gallery-settings-random-order" className="checkbox-label-inline">Random Order</label>
        </span>
        <span className="setting size">
          <label htmlFor="gallery-settings-size" className="name">Size</label>
          <select id="gallery-settings-size" value={value.size} onChange={(e) => onChange({ ...value, size: e.target.value })}>
            <option value="thumbnail">Thumbnail</option><option value="medium">Medium</option><option value="large">Large</option><option value="full">Full Size</option>
          </select>
        </span>
      </div>
    </div>
  );
}

/** A gallery image's caption, saved when it loses focus. */
function GalleryCaption({ a }: { a: MediaItem }) {
  const db = useDb();
  const [v, setV] = useState(a.post_excerpt ?? "");
  return (
    <textarea className="describe" aria-label={`Caption for ${a.post_title}`} placeholder="Caption this image…" value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => { if (v !== (a.post_excerpt ?? "")) void runAction(db, "media_update", { id: Number(a.id), caption: v }).then(() => refresh(db)); }} />
  );
}

const LibraryPane = observer(({ me, postId, onlyImages, selection, onPick, onSeen }: {
  me: Me; postId?: number; onlyImages: boolean; selection: string[]; onPick: (a: MediaItem, add: boolean) => void; onSeen: () => void;
}) => {
  const db = useDb();
  const [filter, setFilter] = useState(onlyImages ? "image" : "");
  const [month, setMonth] = useState("");
  const [draft, setDraft] = useState("");
  const [s, setS] = useState("");
  const [loaded, setLoaded] = useState(40);
  const where = filter === "uploaded" ? { ...mediaWhere("", month, s, me), post_parent: postId ?? -1 } : mediaWhere(filter, month, s, me);
  const coll = db.media.where(where).sort("post_date", "desc");
  const win = useWindow(coll, 0, loaded);
  const { count } = useCount(coll);
  const items = (win.items as (MediaItem | undefined)[]).filter((a): a is MediaItem => Boolean(a));
  const sig = items.map((a) => `${a.id}:${a.post_modified ?? ""}:${a.alt ?? ""}`).join(",");
  useEffect(() => {
    for (const a of items) known.set(a.id, a);
    onSeen();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  return (
    <div className="attachments-browser">
      <div className="media-toolbar">
        <div className="media-toolbar-secondary">
          <TypeFilter value={filter} onChange={setFilter} extra={postId ? [{ value: "uploaded", label: "Uploaded to this post" }] : undefined} />{" "}
          <MonthFilter value={month} onChange={setMonth} />
        </div>
        <form className="media-toolbar-primary search-form" onSubmit={(e: FormEvent) => { e.preventDefault(); setS(draft.trim()); }}>
          <label htmlFor="picker-search-input" className="media-search-input-label">Search media</label>
          <input type="search" id="picker-search-input" className="search" value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={() => setS(draft.trim())} />
        </form>
      </div>
      <MediaGrid items={items} selected={selection} numbered={selection.length > 1} loading={!win.settled}
        onClick={(a, e) => onPick(a, e.ctrlKey || e.metaKey || e.shiftKey)} />
      <div className="load-more-wrapper">
        {count != null && count > 0 && <p className="load-more-count">Showing {Math.min(items.length, count)} of {count} media items</p>}
        {count != null && items.length < count && <button type="button" className="button load-more" onClick={() => setLoaded(loaded + 40)}>Load more</button>}
      </div>
    </div>
  );
});

// Items seen in the grid, so the sidebar and the gallery view have their data.
const known = new Map<string, MediaItem>();

export const MediaPicker = observer(({ me, mode, postId, onClose, onInsert, onChoose }: {
  me: Me; mode: PickerMode; postId?: number; onClose: () => void;
  onInsert?: (html: string) => void; onChoose?: (a: MediaItem) => Promise<string | null> | void;
}) => {
  const db = useDb();
  const [state, setState] = useState<State>(mode);
  const [tab, setTab] = useState<"upload" | "library">("library");
  const [selection, setSelection] = useState<string[]>([]);
  const [display, setDisplay] = useState<DisplaySettings>({ align: "none", link: "none", size: "medium" });
  const [gallery, setGallery] = useState<GallerySettings>(GALLERY_DEFAULTS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, force] = useState(0);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  const multi = state === "insert" || state === "gallery";
  const onlyImages = state !== "insert";
  const selected = selection.map((id) => known.get(id)).filter((a): a is MediaItem => Boolean(a));
  const last = selected[selected.length - 1];

  function pick(a: MediaItem, add: boolean) {
    known.set(a.id, a);
    if (onlyImages && a.mime_group !== "image") return;
    if (!multi) { setSelection([a.id]); return; }
    if (selection.includes(a.id)) setSelection(selection.filter((x) => x !== a.id));
    else setSelection(add || state === "gallery" || selection.length === 0 ? [...selection, a.id] : [a.id]);
  }

  async function primary() {
    setError(null);
    if (state === "gallery") { setState("gallery-edit"); return; }
    if (selected.length === 0) return;
    setBusy(true);
    if (state === "insert" || state === "gallery-edit") {
      if (postId) {
        const r = await runAction(db, "media_attach", { ids: selection.join(","), post_id: postId, only_unattached: true });
        if (!r.ok) { setBusy(false); setError(r.message); return; }
      }
      const html = state === "gallery-edit"
        ? galleryShortcode(selected.map((a) => a.id), gallery)
        : selected.map((a) => (a.mime_group === "image" ? insertImageHtml(a, display) : insertFileHtml(a, display.link, display.linkUrl))).join("\n\n");
      setBusy(false);
      onInsert?.(html);
      onClose();
      return;
    }
    const msg = await onChoose?.(selected[0]!);
    setBusy(false);
    if (msg) { setError(msg); return; }
    onClose();
  }

  const button = { insert: "Insert into post", gallery: "Create a new gallery", "gallery-edit": "Insert gallery", featured: "Set featured image", icon: "Set as Site Icon", logo: "Select logo" }[state];
  const menu: State[] = mode === "insert" ? ["insert", "gallery", "featured"] : [mode];

  return (
    <div className="media-modal-backdrop" role="presentation" onClick={onClose}>
      <div className="media-modal wp-core-ui media-picker" role="dialog" aria-modal="true" aria-labelledby="media-picker-title" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="media-modal-close" onClick={onClose} aria-label="Close dialog">×</button>
        <div className="media-frame-menu">
          <div className="media-menu" role="tablist" aria-orientation="vertical">
            {menu.map((m) => (
              <button key={m} type="button" role="tab" aria-selected={state === m || (m === "gallery" && state === "gallery-edit")}
                className={`media-menu-item ${state === m || (m === "gallery" && state === "gallery-edit") ? "active" : ""}`}
                onClick={() => { setState(m); setSelection([]); setError(null); }}>{TITLES[m]}</button>
            ))}
          </div>
        </div>
        <div className="media-frame-title"><h1 id="media-picker-title">{TITLES[state]}</h1></div>
        {state !== "gallery-edit" && (
          <div className="media-frame-router" role="tablist">
            <button type="button" role="tab" aria-selected={tab === "upload"} className={`media-menu-item ${tab === "upload" ? "active" : ""}`} onClick={() => setTab("upload")}>Upload files</button>
            <button type="button" role="tab" aria-selected={tab === "library"} className={`media-menu-item ${tab === "library" ? "active" : ""}`} onClick={() => setTab("library")}>Media Library</button>
          </div>
        )}
        <div className="media-frame-content">
          {state === "gallery-edit" ? (
            <GalleryEdit items={selected} onReorder={setSelection} value={gallery} onChange={setGallery} />
          ) : tab === "upload" ? (
            <MediaUploader postId={postId ?? 0} compact onUploaded={(d) => {
              const id = String(d.attachment_id);
              setSelection((cur) => (multi ? [...cur.filter((x) => x !== id), id] : [id]));
              setTab("library");
            }} />
          ) : (
            <div className="media-library-with-sidebar">
              <LibraryPane me={me} postId={postId} onlyImages={onlyImages} selection={selection} onPick={pick} onSeen={() => force((n) => n + 1)} />
              <div className="media-sidebar">
                {last && (
                  <div className="attachment-details">
                    <h2>Attachment Details</h2>
                    <div className="attachment-info">
                      {last.mime_group === "image" && <div className="thumbnail thumbnail-image"><img src={uploadUrl(last.thumb_file ?? last.file)} alt="" /></div>}
                      <FileFacts a={last} />
                    </div>
                    <DetailFields a={last} compact />
                    {state === "insert" && <DisplaySettingsForm a={last} value={display} onChange={setDisplay} />}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
        <div className="media-frame-toolbar">
          <div className="media-toolbar-secondary">
            {selection.length > 0 && state !== "gallery-edit" && (
              <div className="media-selection">
                <span className="count">{selection.length} item{selection.length === 1 ? "" : "s"} selected</span>{" "}
                <button type="button" className="button-link clear-selection" onClick={() => setSelection([])}>Clear</button>
              </div>
            )}
            {state === "gallery-edit" && <button type="button" className="button-link" onClick={() => setState("gallery")}>← Cancel Gallery</button>}
            {error && <span className="error" role="alert">{error}</span>}
          </div>
          <div className="media-toolbar-primary">
            <button type="button" className="button media-button button-primary button-large media-button-select"
              disabled={busy || selection.length === 0} onClick={() => void primary()}>{button}</button>
          </div>
        </div>
      </div>
    </div>
  );
});

/** The editor's Featured image box: the image (click to replace), "Remove featured image". */
export const FeaturedImageBox = observer(({ me, postId, thumbnailId, onChanged }: { me: Me; postId: number; thumbnailId: number | null | undefined; onChanged?: () => void }) => {
  const db = useDb();
  const win = useWindow(db.media.where({ ID: thumbnailId || -1 }), 0, 1);
  const a = win.items[0] as MediaItem | undefined;
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function set(x: MediaItem): Promise<string | null> {
    const r = await runAction(db, "post_set_thumbnail", { post_id: postId, attachment_id: Number(x.id) });
    if (!r.ok) return r.message;
    await refresh(db);
    onChanged?.();
    return null;
  }
  async function remove() {
    const r = await runAction(db, "post_remove_thumbnail", { post_id: postId });
    if (!r.ok) { setError(r.message); return; }
    await refresh(db);
    onChanged?.();
  }
  return (
    <>
      <FeaturedImageView a={thumbnailId ? a : undefined} loading={Boolean(thumbnailId) && !win.settled}
        onPick={() => setOpen(true)} onRemove={() => void remove()} />
      {error && <p className="error" role="alert">{error}</p>}
      {open && <MediaPicker me={me} mode="featured" postId={postId} onClose={() => setOpen(false)} onChoose={set} />}
    </>
  );
});

/** The box's content in each state (no data access): the gallery shows it too. */
export function FeaturedImageView({ a, loading, onPick, onRemove }: { a?: MediaItem; loading?: boolean; onPick: () => void; onRemove: () => void }) {
  if (loading) return <p>Loading…</p>;
  if (!a) return <p className="hide-if-no-js"><button type="button" className="linkbutton" id="set-post-thumbnail" onClick={onPick}>Set featured image</button></p>;
  return (
    <>
      <p className="hide-if-no-js">
        <button type="button" className="linkbutton" id="set-post-thumbnail" aria-describedby="set-post-thumbnail-desc" onClick={onPick}>
          <img width={266} src={uploadUrl(a.medium_file ?? a.file)} alt={a.alt ?? ""} className="attachment-266x266 size-266x266" />
        </button>
      </p>
      <p className="hide-if-no-js howto" id="set-post-thumbnail-desc">Click the image to edit or update</p>
      <p className="hide-if-no-js"><button type="button" className="linkbutton" id="remove-post-thumbnail" onClick={onRemove}>Remove featured image</button></p>
    </>
  );
}
