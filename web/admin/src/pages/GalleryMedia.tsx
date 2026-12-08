// /gallery sections for chunk 03 (Media): every component with sample data in each state.
// Nothing here talks to the API (images point at files the copy already serves).
import { useState, type ReactNode } from "react";
import { DropZone, UploadRows, type UploadRow } from "../components/MediaUploader";
import { MediaGrid } from "../components/MediaGrid";
import { CopyUrl, FileFacts, MediaPreview } from "../components/AttachmentDetails";
import { AttachChoices } from "../components/AttachDialog";
import { DisplaySettingsForm, FeaturedImageView, GalleryEdit } from "../components/MediaPicker";
import { GALLERY_DEFAULTS, galleryShortcode, insertImageHtml, type DisplaySettings, type GallerySettings, type MediaItem } from "../lib/media";

const SIZES = 's:5:"sizes";a:3:{s:6:"medium";a:5:{s:4:"file";s:25:"Test-03-photo-300x225.jpg";s:5:"width";i:300;s:6:"height";i:225;s:9:"mime-type";s:10:"image/jpeg";s:8:"filesize";i:2888;}s:5:"large";a:5:{s:4:"file";s:26:"Test-03-photo-1024x768.jpg";s:5:"width";i:1024;s:6:"height";i:768;s:9:"mime-type";s:10:"image/jpeg";s:8:"filesize";i:20140;}s:9:"thumbnail";a:5:{s:4:"file";s:25:"Test-03-photo-150x150.jpg";s:5:"width";i:150;s:6:"height";i:150;s:9:"mime-type";s:10:"image/jpeg";s:8:"filesize";i:1358;}}';
const PHOTO: MediaItem = {
  id: "40", post_title: "Test 03 desc", post_excerpt: "At dawn", alt: "Test 03 alt", post_mime_type: "image/jpeg", mime_group: "image",
  guid: "http://localhost:8080/wp-content/uploads/2026/12/Test-03-photo.jpg", file: "2026/12/Test-03-photo.jpg",
  thumb_file: "2026/12/Test-03-photo-300x225.jpg", medium_file: "2026/12/Test-03-photo-300x225.jpg", large_file: "2026/12/Test-03-photo-1024x768.jpg",
  width: 1600, height: 1200, filesize: 68824, sizes_text: SIZES, post_parent: 39, parent_title: "Test 03 post with media", parent_type: "post",
  post_date: "2026-12-08 02:53:16", author_name: "demo",
};
const SMALL: MediaItem = { ...PHOTO, id: "42", post_title: "Test-03-small", alt: "", file: "2026/12/Test-03-small.png", thumb_file: "2026/12/Test-03-small-300x225.png", post_mime_type: "image/png", width: 400, height: 300, post_parent: 0, parent_title: null, sizes_text: "" };
const PDF: MediaItem = { id: "50", post_title: "A very long document title that does not fit on one line of the grid at all", mime_group: "document", post_mime_type: "application/pdf", file: "2026/11/notes.pdf", guid: "http://localhost:8080/wp-content/uploads/2026/11/notes.pdf", filesize: 5120, post_date: "2026-11-22 08:00:00", author_name: "Maria Lopez" };
const SONG: MediaItem = { id: "51", post_title: "Song", mime_group: "audio", post_mime_type: "audio/mpeg", file: "2026/11/song.mp3", filesize: 3200000, post_date: "2026-11-22 08:00:00", author_name: "demo" };
const MANY: MediaItem[] = Array.from({ length: 18 }, (_, i) => ({ ...(i % 3 === 0 ? PHOTO : i % 3 === 1 ? SMALL : PDF), id: String(100 + i) }));

const ROWS: UploadRow[] = [
  { key: 1, name: "Holiday photo.jpg", progress: 0.42 },
  { key: 2, name: "Test 03 photo.jpg", progress: 1, done: { attachment_id: 40, title: "Test 03 photo", url: PHOTO.guid ?? "", path: "", thumb_path: "/wp-content/uploads/2026~12~Test-03-photo-300x225.jpg" } },
  { key: 3, name: "logo.svg", progress: 0, error: "Sorry, you are not allowed to upload this file type." },
  { key: 4, name: "clip.mp4", progress: 0, error: "This file exceeds the maximum upload size for this site." },
];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section className="gallery-section" id={id}><h2>{title}</h2><div className="gallery-cases">{children}</div></section>;
}
function Case({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return <div className={`gallery-case ${wide ? "wide" : ""}`}><h3>{label}</h3>{children}</div>;
}

export const MEDIA_SECTIONS = ["media-uploader", "media-grid", "media-details", "attach-dialog", "insert-media", "create-gallery", "featured-image"];

export function GalleryMedia() {
  const [dragging, setDragging] = useState(false);
  const [sel, setSel] = useState<string[]>(["101", "103"]);
  const [display, setDisplay] = useState<DisplaySettings>({ align: "none", link: "none", size: "medium" });
  const [order, setOrder] = useState(["40", "42"]);
  const [gallery, setGallery] = useState<GallerySettings>(GALLERY_DEFAULTS);
  const [target, setTarget] = useState("39");
  const byId = (id: string) => (id === "40" ? PHOTO : SMALL);
  return (
    <>
      <Section id="media-uploader" title="Uploader (Add Media File, grid, editor)">
        <Case label="drop zone"><DropZone onFiles={() => undefined} dragging={false} setDragging={() => undefined} inputId="g-up1" /></Case>
        <Case label="drop zone, file dragged over"><DropZone onFiles={() => undefined} dragging={dragging || true} setDragging={setDragging} inputId="g-up2" /></Case>
        <Case label="rows: uploading, done, refused type, too big" wide><UploadRows rows={ROWS} /></Case>
        <Case label="no files yet"><UploadRows rows={[]} /><p className="description">(nothing below the drop zone)</p></Case>
      </Section>
      <Section id="media-grid" title="Library grid">
        <Case label="items (image, small image, document, audio)" wide><MediaGrid items={[PHOTO, SMALL, PDF, SONG]} onClick={() => undefined} /></Case>
        <Case label="bulk select, two selected" wide>
          <MediaGrid items={MANY.slice(0, 6)} selected={sel} onClick={(a) => setSel(sel.includes(a.id) ? sel.filter((x) => x !== a.id) : [...sel, a.id])} />
        </Case>
        <Case label="gallery selection, numbered" wide><MediaGrid items={MANY.slice(0, 6)} selected={["102", "100", "104"]} numbered onClick={() => undefined} /></Case>
        <Case label="many items" wide><MediaGrid items={MANY} onClick={() => undefined} /><p className="load-more-count">Showing 18 of 123 media items</p><button type="button" className="button load-more button-primary">Load more</button></Case>
        <Case label="loading"><MediaGrid items={[]} loading onClick={() => undefined} /></Case>
        <Case label="empty"><MediaGrid items={[]} onClick={() => undefined} /></Case>
      </Section>
      <Section id="media-details" title="Attachment details">
        <Case label="image: preview and facts" wide>
          <div className="attachment-details gallery-details">
            <div className="thumbnail"><MediaPreview a={PHOTO} /></div>
            <div className="attachment-info"><FileFacts a={PHOTO} /><CopyUrl url={PHOTO.guid ?? ""} id="g-copy1" /></div>
          </div>
        </Case>
        <Case label="document: icon, no dimensions"><div className="attachment-details gallery-details"><div className="thumbnail"><MediaPreview a={PDF} /></div><FileFacts a={PDF} /></div></Case>
      </Section>
      <Section id="attach-dialog" title="Attach to existing content">
        <Case label="posts and pages" wide>
          <AttachChoices value={target} onChange={setTarget} rows={[
            { id: "39", post_title: "Test 03 post with media", post_type: "post", post_status: "publish", post_date: "2026-12-08 02:53:00" },
            { id: "2", post_title: "Sample Page", post_type: "page", post_status: "publish", post_date: "2026-12-06 10:00:00" },
            { id: "60", post_title: "", post_type: "page", post_status: "draft", post_date: "2026-12-07 10:00:00" },
          ]} />
        </Case>
        <Case label="no match"><AttachChoices rows={[]} value="" onChange={() => undefined} /></Case>
        <Case label="loading"><AttachChoices rows={[]} value="" loading onChange={() => undefined} /></Case>
      </Section>
      <Section id="insert-media" title="Insert Media: display settings and the HTML written">
        <Case label="image settings"><DisplaySettingsForm a={PHOTO} value={display} onChange={setDisplay} /></Case>
        <Case label="what Insert into post writes" wide><pre className="gallery-out">{insertImageHtml(PHOTO, display)}</pre></Case>
        <Case label="a document (Link To only)"><DisplaySettingsForm a={PDF} value={{ ...display, link: "file" }} onChange={() => undefined} /></Case>
      </Section>
      <Section id="create-gallery" title="Create Gallery: edit view">
        <Case label="two images, reorder, settings" wide>
          <GalleryEdit items={order.map(byId)} onReorder={setOrder} value={gallery} onChange={setGallery} />
          <pre className="gallery-out">{galleryShortcode(order, gallery)}</pre>
        </Case>
      </Section>
      <Section id="featured-image" title="Featured image box">
        <Case label="none set"><div className="postbox"><div className="inside"><FeaturedImageView onPick={() => undefined} onRemove={() => undefined} /></div></div></Case>
        <Case label="set"><div className="postbox"><div className="inside"><FeaturedImageView a={PHOTO} onPick={() => undefined} onRemove={() => undefined} /></div></div></Case>
        <Case label="loading"><div className="postbox"><div className="inside"><FeaturedImageView loading onPick={() => undefined} onRemove={() => undefined} /></div></div></Case>
      </Section>
    </>
  );
}
