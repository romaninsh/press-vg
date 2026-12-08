// Square thumbnails of media items (the library grid and the pickers): images show the medium
// (else thumbnail) file cropped to the square by CSS; other files a type icon and the file name.
// Selection is shown with a check; in the pickers numbered for galleries.
// Chunk 03 notes/library.md, editor-dialogs.md.
import { fileName, ICONS, uploadUrl, type MediaItem } from "../lib/media";

export function MediaTile({ a, selected, order, onClick }: { a: MediaItem; selected?: boolean; order?: number; onClick: (e: React.MouseEvent) => void }) {
  const label = a.post_title || fileName(a.file);
  return (
    <li className={`attachment ${selected ? "selected details" : ""}`} aria-checked={selected ? true : undefined}
      role="checkbox" aria-label={label} tabIndex={0}
      onClick={onClick} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(e as unknown as React.MouseEvent); } }}>
      <div className={`attachment-preview type-${a.mime_group ?? "other"} ${a.width && a.height && a.width < a.height ? "portrait" : "landscape"}`}>
        <div className="thumbnail">
          {a.mime_group === "image" ? (
            <div className="centered"><img src={uploadUrl(a.thumb_file ?? a.file)} alt="" draggable={false} loading="lazy" /></div>
          ) : (
            <>
              <div className="centered"><span className="icon" aria-hidden>{ICONS[a.mime_group ?? "other"] ?? "📄"}</span></div>
              <div className="filename"><div>{label}</div></div>
            </>
          )}
        </div>
      </div>
      {selected && <span className="check" aria-hidden>{order ? order : "✓"}</span>}
    </li>
  );
}

export function MediaGrid({ items, selected, numbered, onClick, empty = "No media items found.", loading }: {
  items: MediaItem[]; selected?: Set<string> | string[]; numbered?: boolean; onClick: (a: MediaItem, e: React.MouseEvent) => void;
  empty?: string; loading?: boolean;
}) {
  const sel = Array.isArray(selected) ? selected : selected ? [...selected] : [];
  if (items.length === 0) return <p className="no-media">{loading ? "Loading…" : empty}</p>;
  return (
    <ul className="attachments" aria-label="Media list" role="listbox" aria-multiselectable>
      {items.map((a) => (
        <MediaTile key={a.id} a={a} selected={sel.includes(a.id)} order={numbered && sel.includes(a.id) ? sel.indexOf(a.id) + 1 : undefined}
          onClick={(e) => onClick(a, e)} />
      ))}
    </ul>
  );
}
