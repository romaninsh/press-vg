// Media > Add Media File (media-new.php): "Upload Media", the drop zone and a row per file.
// Chunk 03 notes/upload.md.
import { MediaUploader } from "../components/MediaUploader";

export function MediaNew() {
  return (
    <div className="wrap">
      <h1>Upload Media</h1>
      <div id="plupload-upload-ui" className="media-upload-form">
        <MediaUploader />
      </div>
    </div>
  );
}
