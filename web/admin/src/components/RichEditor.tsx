// The content editor: "Visual" (TipTap, HTML with <p>) and "Text" (the raw HTML with the
// classic quicktag buttons). The stored HTML only changes when the person edits, so block
// markup (<!-- wp:… -->) survives unless they type in the Visual tab.
// Chunk 03: "Add Media" opens the media dialog and inserts its HTML where the cursor is; images
// keep WordPress's class, width and height; upload URLs are shown from the copy's own media
// route in the Visual tab and stored as WordPress's absolute URLs (lib/media.ts).
import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Underline from "@tiptap/extension-underline";
import Image from "@tiptap/extension-image";
import { globalizeUploads, localizeUploads } from "../lib/media";

export type EditorTab = "visual" | "text";

/** An image node that keeps what WordPress writes on an <img>. */
const WpImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      class: { default: null },
      width: { default: null },
      height: { default: null },
    };
  },
}).configure({ inline: true });

/** Inserts HTML at the cursor of whichever tab is open. */
export type InsertApi = MutableRefObject<((html: string) => void) | null>;

const QUICKTAGS: { id: string; label: string; open: string; close: string; title?: string }[] = [
  { id: "strong", label: "b", open: "<strong>", close: "</strong>" },
  { id: "em", label: "i", open: "<em>", close: "</em>" },
  { id: "link", label: "link", open: "", close: "</a>" },
  { id: "block", label: "b-quote", open: "\n\n<blockquote>", close: "</blockquote>\n\n" },
  { id: "del", label: "del", open: "<del datetime=\"\">", close: "</del>" },
  { id: "ins", label: "ins", open: "<ins datetime=\"\">", close: "</ins>" },
  { id: "ul", label: "ul", open: "<ul>\n", close: "</ul>\n\n" },
  { id: "ol", label: "ol", open: "<ol>\n", close: "</ol>\n\n" },
  { id: "li", label: "li", open: "\t<li>", close: "</li>\n" },
  { id: "code", label: "code", open: "<code>", close: "</code>" },
  { id: "more", label: "more", open: "<!--more-->", close: "" },
];

function TextTab({ value, onChange, api }: { value: string; onChange: (v: string) => void; api: InsertApi }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const valueRef = useRef(value);
  valueRef.current = value;
  useEffect(() => {
    api.current = (html: string) => {
      const ta = ref.current;
      const v = valueRef.current;
      const a = ta ? ta.selectionStart : v.length;
      const b = ta ? ta.selectionEnd : v.length;
      onChange(v.slice(0, a) + html + v.slice(b));
    };
    return () => { api.current = null; };
  }, [api, onChange]);
  const insert = (q: (typeof QUICKTAGS)[number]) => {
    const ta = ref.current;
    if (!ta) return;
    const { selectionStart: a, selectionEnd: b } = ta;
    let open = q.open;
    if (q.id === "link") {
      const url = window.prompt("Enter the destination URL", "https://");
      if (!url) return;
      open = `<a href="${url}">`;
    }
    const sel = value.slice(a, b);
    const next = value.slice(0, a) + open + sel + q.close + value.slice(b);
    onChange(next);
    requestAnimationFrame(() => {
      ta.focus();
      const pos = a + open.length + sel.length + (sel ? q.close.length : 0);
      ta.setSelectionRange(pos, pos);
    });
  };
  return (
    <div className="wp-editor-container">
      <div className="quicktags-toolbar">
        {QUICKTAGS.map((q) => (
          <button key={q.id} type="button" className={`ed_button button button-small qt-${q.id}`} onClick={() => insert(q)}>{q.label}</button>
        ))}
      </div>
      <textarea ref={ref} className="wp-editor-area" id="content" aria-label="Content" rows={20} value={value}
        onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function VisualTab({ value, onChange, api, siteBase }: { value: string; onChange: (v: string) => void; api: InsertApi; siteBase: string }) {
  const last = useRef(value);
  const editor = useEditor({
    extensions: [StarterKit, Underline, Link.configure({ openOnClick: false }), WpImage],
    content: localizeUploads(value),
    onUpdate: ({ editor: e }) => { last.current = globalizeUploads(e.getHTML(), siteBase); onChange(last.current); },
  });
  // Content changed from outside (the Text tab, a reload): show it without an update event.
  useEffect(() => {
    if (editor && value !== last.current) {
      last.current = value;
      editor.commands.setContent(localizeUploads(value), false);
    }
  }, [editor, value]);
  useEffect(() => {
    if (!editor) return;
    api.current = (html: string) => { editor.chain().focus().insertContent(localizeUploads(html)).run(); };
    return () => { api.current = null; };
  }, [editor, api]);
  if (!editor) return <div className="wp-editor-container"><p className="mce-loading">Loading the editor…</p></div>;
  const btn = (label: string, active: boolean, run: () => void, title: string) => (
    <button type="button" className={`mce-btn ${active ? "mce-active" : ""}`} title={title} aria-label={title} aria-pressed={active}
      onMouseDown={(e) => e.preventDefault()} onClick={run}>{label}</button>
  );
  const level = [1, 2, 3, 4, 5, 6].find((l) => editor.isActive("heading", { level: l }));
  return (
    <div className="wp-editor-container mce-container">
      <div className="mce-toolbar" role="toolbar" aria-label="Formatting">
        <select aria-label="Paragraph" value={level ? `h${level}` : editor.isActive("codeBlock") ? "pre" : "p"}
          onChange={(e) => {
            const v = e.target.value;
            const c = editor.chain().focus();
            if (v === "p") c.setParagraph().run();
            else if (v === "pre") c.setCodeBlock().run();
            else c.setHeading({ level: Number(v.slice(1)) as 1 | 2 | 3 | 4 | 5 | 6 }).run();
          }}>
          <option value="p">Paragraph</option>
          {[1, 2, 3, 4, 5, 6].map((l) => <option key={l} value={`h${l}`}>Heading {l}</option>)}
          <option value="pre">Preformatted</option>
        </select>
        {btn("B", editor.isActive("bold"), () => editor.chain().focus().toggleBold().run(), "Bold")}
        {btn("I", editor.isActive("italic"), () => editor.chain().focus().toggleItalic().run(), "Italic")}
        {btn("U", editor.isActive("underline"), () => editor.chain().focus().toggleUnderline().run(), "Underline")}
        {btn("S", editor.isActive("strike"), () => editor.chain().focus().toggleStrike().run(), "Strikethrough")}
        {btn("•", editor.isActive("bulletList"), () => editor.chain().focus().toggleBulletList().run(), "Bulleted list")}
        {btn("1.", editor.isActive("orderedList"), () => editor.chain().focus().toggleOrderedList().run(), "Numbered list")}
        {btn("❝", editor.isActive("blockquote"), () => editor.chain().focus().toggleBlockquote().run(), "Blockquote")}
        {btn("―", false, () => editor.chain().focus().setHorizontalRule().run(), "Horizontal line")}
        {btn("🔗", editor.isActive("link"), () => {
          if (editor.isActive("link")) { editor.chain().focus().unsetLink().run(); return; }
          const url = window.prompt("Enter the destination URL", "https://");
          if (url) editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
        }, editor.isActive("link") ? "Remove link" : "Insert/edit link")}
        {btn("↶", false, () => editor.chain().focus().undo().run(), "Undo")}
        {btn("↷", false, () => editor.chain().focus().redo().run(), "Redo")}
      </div>
      <EditorContent editor={editor} className="mce-content" aria-label="Content" />
    </div>
  );
}

export function RichEditor({ value, onChange, defaultTab = "visual", mediaButton = true, onAddMedia, insertApi, siteBase = "" }: {
  value: string; onChange: (v: string) => void; defaultTab?: EditorTab; mediaButton?: boolean;
  /** Opens the media dialog; it inserts through `insertApi`. */
  onAddMedia?: () => void; insertApi?: InsertApi; siteBase?: string;
}) {
  const [tab, setTab] = useState<EditorTab>(defaultTab);
  const ownApi = useRef<((html: string) => void) | null>(null);
  const api = insertApi ?? ownApi;
  const blocks = value.includes("<!-- wp:");
  return (
    <div className={`wp-editor-wrap ${tab === "visual" ? "tmce-active" : "html-active"}`}>
      <div className="wp-editor-tools">
        {mediaButton && (
          <button type="button" className="button insert-media add_media" disabled={!onAddMedia} onClick={onAddMedia}>
            <span aria-hidden>▣</span> Add Media
          </button>
        )}
        <div className="wp-editor-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "visual"} className={`wp-switch-editor switch-tmce`} onClick={() => setTab("visual")}>Visual</button>
          <button type="button" role="tab" aria-selected={tab === "text"} className={`wp-switch-editor switch-html`} onClick={() => setTab("text")}>Text</button>
        </div>
      </div>
      {tab === "visual" && blocks && (
        <div className="notice notice-warning inline"><p>This post was written with the block editor. Saving from the Visual tab removes its block markup.</p></div>
      )}
      {tab === "visual" ? <VisualTab value={value} onChange={onChange} api={api} siteBase={siteBase} /> : <TextTab value={value} onChange={onChange} api={api} />}
    </div>
  );
}
