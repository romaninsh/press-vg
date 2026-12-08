// The drop zone ("Drop files to upload" / "or" / "Select Files") and one row per file: a
// progress bar, then the thumbnail, title, "Copy URL to clipboard" and "Edit", or the error in
// the row. At most three uploads at a time. Used by /media/new, above the library grid and in
// the editor's Add Media dialog (chunk 03 notes/upload.md).
import { useRef, useState, type DragEvent } from "react";
import { Link } from "react-router";
import { useDb } from "../db";
import { refresh } from "../lib/run";
import { ACCEPT, uploadFile, type UploadDone } from "../lib/media";

export interface UploadRow { key: number; name: string; progress: number; done?: UploadDone; error?: string }

/** Rows as they look in every state, for the gallery and for the live uploader. */
export function UploadRows({ rows, onCopy, compact }: { rows: UploadRow[]; onCopy?: (url: string) => void; compact?: boolean }) {
  const [copied, setCopied] = useState<number | null>(null);
  if (rows.length === 0) return null;
  return (
    <div id="media-items" className={compact ? "media-items-compact" : ""}>
      {rows.map((r) => (
        <div key={r.key} className={`media-item ${r.error ? "media-item-error" : ""}`}>
          {r.error ? (
            <div className="error-div error" role="alert">
              <strong>“{r.name}” has failed to upload.</strong> {r.error}
            </div>
          ) : r.done ? (
            <>
              <img className="pinkynail" src={r.done.thumb_path} alt="" />
              <span className="attachment-details filename new">
                <span className="title">{r.done.title}</span>
              </span>
              <span className="attachment-tools">
                <button type="button" className="button button-small copy-attachment-url"
                  onClick={() => { void navigator.clipboard?.writeText(r.done!.url); setCopied(r.key); onCopy?.(r.done!.url); setTimeout(() => setCopied(null), 2000); }}>
                  Copy URL to clipboard
                </button>
                {copied === r.key && <span className="success" role="status"> Copied!</span>}{" "}
                <Link className="edit-attachment" to={`/media/${r.done.attachment_id}/edit`} target={compact ? "_blank" : undefined}>Edit</Link>
              </span>
            </>
          ) : (
            <>
              <span className="filename original">{r.name}</span>
              <div className="progress" role="progressbar" aria-label={`Uploading ${r.name}`} aria-valuenow={Math.round(r.progress * 100)} aria-valuemin={0} aria-valuemax={100}>
                <div className="percent">{Math.round(r.progress * 100)}%</div>
                <div className="bar" style={{ width: `${Math.round(r.progress * 100)}%` }} />
              </div>
            </>
          )}
        </div>
      ))}
    </div>
  );
}

/** The drop zone alone (no data): the gallery shows it too. */
export function DropZone({ onFiles, dragging, setDragging, inputId = "plupload-browse-button", disabled }: {
  onFiles: (files: File[]) => void; dragging: boolean; setDragging: (d: boolean) => void; inputId?: string; disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const over = (e: DragEvent) => { e.preventDefault(); if (!dragging) setDragging(true); };
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (!disabled) onFiles(Array.from(e.dataTransfer.files));
  };
  return (
    <div id="drag-drop-area" className={`drag-drop-area ${dragging ? "drag-over" : ""}`}
      onDragOver={over} onDragEnter={over} onDragLeave={() => setDragging(false)} onDrop={drop}>
      <div className="drag-drop-inside">
        <p className="drag-drop-info">Drop files to upload</p>
        <p>or</p>
        <p className="drag-drop-buttons">
          <button type="button" className="button button-hero" disabled={disabled} onClick={() => input.current?.click()}>Select Files</button>
          <input ref={input} id={inputId} type="file" multiple accept={ACCEPT} hidden aria-label="Select Files"
            onChange={(e) => { onFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
        </p>
      </div>
    </div>
  );
}

let seq = 0;

/** The live uploader. `postId` attaches new files to a post (the editor). */
export function MediaUploader({ postId = 0, onUploaded, compact }: { postId?: number; onUploaded?: (d: UploadDone) => void; compact?: boolean }) {
  const db = useDb();
  const [rows, setRows] = useState<UploadRow[]>([]);
  const [dragging, setDragging] = useState(false);
  const queue = useRef<{ key: number; file: File }[]>([]);
  const running = useRef(0);

  const patch = (key: number, p: Partial<UploadRow>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));

  function pump() {
    while (running.current < 3 && queue.current.length > 0) {
      const job = queue.current.shift()!;
      running.current += 1;
      void uploadFile(db, job.file, postId, (f) => patch(job.key, { progress: f })).then(async (r) => {
        running.current -= 1;
        if (r.ok) {
          patch(job.key, { done: r.value, progress: 1 });
          await refresh(db);
          onUploaded?.(r.value);
        } else {
          patch(job.key, { error: r.message });
        }
        pump();
      });
    }
  }

  function add(files: File[]) {
    const fresh = files.map((file) => ({ key: ++seq, file }));
    setRows((rs) => [...fresh.map((f) => ({ key: f.key, name: f.file.name, progress: 0 })).reverse(), ...rs]);
    queue.current.push(...fresh);
    pump();
  }

  return (
    <div className="media-uploader">
      <DropZone onFiles={add} dragging={dragging} setDragging={setDragging} />
      <p className="max-upload-size">Maximum upload file size: 20 MB.</p>
      <UploadRows rows={rows} compact={compact} />
    </div>
  );
}
