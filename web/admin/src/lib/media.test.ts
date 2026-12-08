// The HTML "Insert into post" and "Insert gallery" write, string for string as WordPress's
// get_image_send_to_editor / image_add_caption (chunk 03 notes/editor-dialogs.md).
import { describe, expect, it } from "vitest";
import {
  galleryShortcode, globalizeUploads, insertFileHtml, insertImageHtml, localizeUploads, parseSizes, sizeFormat, uploadUrl,
  type MediaItem,
} from "./media";

const META_SIZES = 's:5:"sizes";a:3:{s:6:"medium";a:5:{s:4:"file";s:25:"Test-03-photo-300x225.jpg";s:5:"width";i:300;s:6:"height";i:225;s:9:"mime-type";s:10:"image/jpeg";s:8:"filesize";i:2888;}s:5:"large";a:5:{s:4:"file";s:26:"Test-03-photo-1024x768.jpg";s:5:"width";i:1024;s:6:"height";i:768;s:9:"mime-type";s:10:"image/jpeg";s:8:"filesize";i:20140;}s:9:"thumbnail";a:5:{s:4:"file";s:25:"Test-03-photo-150x150.jpg";s:5:"width";i:150;s:6:"height";i:150;s:9:"mime-type";s:10:"image/jpeg";s:8:"filesize";i:1358;}}';

const photo: MediaItem = {
  id: "40", post_title: "Test 03 desc", post_excerpt: "", alt: "Test 03 alt", post_mime_type: "image/jpeg",
  guid: "http://localhost:8080/wp-content/uploads/2026/12/Test-03-photo.jpg", file: "2026/12/Test-03-photo.jpg",
  width: 1600, height: 1200, sizes_text: META_SIZES,
};
const U = "http://localhost:8080/wp-content/uploads/2026/12/";

describe("insertImageHtml", () => {
  it("no alignment, no link, medium", () => {
    expect(insertImageHtml(photo, { align: "none", link: "none", size: "medium" }))
      .toBe(`<img src="${U}Test-03-photo-300x225.jpg" alt="Test 03 alt" width="300" height="225" class="alignnone size-medium wp-image-40" />`);
  });
  it("left, linked to the media file", () => {
    expect(insertImageHtml(photo, { align: "left", link: "file", size: "thumbnail" }))
      .toBe(`<a href="${U}Test-03-photo.jpg"><img src="${U}Test-03-photo-150x150.jpg" alt="Test 03 alt" width="150" height="150" class="alignleft size-thumbnail wp-image-40" /></a>`);
  });
  it("center, linked to the attachment page", () => {
    expect(insertImageHtml(photo, { align: "center", link: "post", size: "large" }))
      .toBe(`<a href="http://localhost:8080/?attachment_id=40" rel="attachment wp-att-40"><img src="${U}Test-03-photo-1024x768.jpg" alt="Test 03 alt" width="1024" height="768" class="aligncenter size-large wp-image-40" /></a>`);
  });
  it("right, custom URL, full size", () => {
    expect(insertImageHtml(photo, { align: "right", link: "custom", linkUrl: "https://example.org/", size: "full" }))
      .toBe(`<a href="https://example.org/"><img src="${U}Test-03-photo.jpg" alt="Test 03 alt" width="1600" height="1200" class="alignright size-full wp-image-40" /></a>`);
  });
  it("with a caption: the [caption] shortcode, align moved out of the class, line breaks as <br />", () => {
    expect(insertImageHtml({ ...photo, post_excerpt: "At dawn\nin the harbour" }, { align: "none", link: "none", size: "medium" }))
      .toBe(`[caption id="attachment_40" align="alignnone" width="300"]<img src="${U}Test-03-photo-300x225.jpg" alt="Test 03 alt" width="300" height="225" class="size-medium wp-image-40" /> At dawn<br />in the harbour[/caption]`);
  });
});

describe("other files and galleries", () => {
  const pdf: MediaItem = { id: "41", post_title: "Notes", guid: "http://localhost:8080/wp-content/uploads/2026/11/notes.pdf", file: "2026/11/notes.pdf" };
  it("a file link", () => {
    expect(insertFileHtml(pdf, "file")).toBe(`<a href="http://localhost:8080/wp-content/uploads/2026/11/notes.pdf">Notes</a>`);
    expect(insertFileHtml(pdf, "post")).toBe(`<a href="http://localhost:8080/?attachment_id=41" rel="attachment wp-att-41">Notes</a>`);
    expect(insertFileHtml(pdf, "none")).toBe("Notes");
  });
  it("gallery shortcodes", () => {
    expect(galleryShortcode([40, 42])).toBe(`[gallery ids="40,42"]`);
    expect(galleryShortcode([40, 42], { link: "file", columns: 2, random: true, size: "medium" }))
      .toBe(`[gallery link="file" columns="2" size="medium" orderby="rand" ids="40,42"]`);
  });
});

describe("upload URLs", () => {
  it("maps a path to the media route and back", () => {
    expect(uploadUrl("2026/12/x.jpg")).toBe("/wp-content/uploads/2026~12~x.jpg");
    const html = `<img src="${U}a.jpg" /><a href="/wp-content/uploads/2026/12/b.pdf">b</a>`;
    const local = localizeUploads(html);
    expect(local).toBe(`<img src="/wp-content/uploads/2026~12~a.jpg" /><a href="/wp-content/uploads/2026~12~b.pdf">b</a>`);
    expect(globalizeUploads(local, "http://localhost:8080")).toBe(`<img src="${U}a.jpg" /><a href="${U}b.pdf">b</a>`);
  });
  it("reads sizes and formats bytes", () => {
    expect(parseSizes(META_SIZES).map((s) => `${s.name}:${s.width}x${s.height}`)).toEqual(["medium:300x225", "large:1024x768", "thumbnail:150x150"]);
    expect(sizeFormat(68824)).toBe("67 KB");
    expect(sizeFormat(1300000)).toBe("1.2 MB");
  });
});
