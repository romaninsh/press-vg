// Post and comment bodies as WordPress's `the_content` / `comment_text` filters show them
// (chunk 07 notes/content-rendering.md): pages and the more tag, block delimiters, wpautop,
// wptexturize, [caption] and [gallery], upload URLs on the copy's media route, same-site links
// made relative, and DOMPurify last. Smilies are not converted (questions A9).
import DOMPurify from "dompurify";
import { hasBlocks, stripBlockDelimiters } from "./blocks";
import { attachmentSrc, parseSizes, uploadUrl, type AttachmentLite } from "./media";

// ---------------------------------------------------------------- wpautop

const ALLBLOCKS = "(?:table|thead|tfoot|caption|col|colgroup|tbody|tr|td|th|div|dl|dd|dt|ul|ol|li|pre|form|map|area|blockquote|address|style|p|h[1-6]|hr|fieldset|legend|section|article|aside|hgroup|header|footer|nav|figure|figcaption|details|menu|summary)";

/** wp_replace_in_html_tags for "\n": newlines inside tags and comments are kept apart. */
function protectNewlinesInTags(text: string): string {
  return text.replace(/<!--[\s\S]*?-->|<[^>]*>/g, (tag) => tag.replace(/\n/g, " <!-- wpnl --> "));
}

/** A port of wpautop (wp-includes/formatting.php). */
export function wpautop(input: string, br = true): string {
  if (input.trim() === "") return "";
  let text = input + "\n";
  const pre: Record<string, string> = {};
  if (text.includes("<pre")) {
    const parts = text.split("</pre>");
    const last = parts.pop() ?? "";
    text = "";
    parts.forEach((part, i) => {
      const start = part.indexOf("<pre");
      if (start < 0) { text += part; return; }
      const name = `<pre wp-pre-tag-${i}></pre>`;
      pre[name] = part.slice(start) + "</pre>";
      text += part.slice(0, start) + name;
    });
    text += last;
  }
  text = text.replace(/<br\s*\/?>\s*<br\s*\/?>/g, "\n\n");
  text = text.replace(new RegExp(`(<${ALLBLOCKS}[\\s/>])`, "g"), "\n\n$1");
  text = text.replace(new RegExp(`(</${ALLBLOCKS}>)`, "g"), "$1\n\n");
  text = text.replace(/(<hr\s*?\/?>)/g, "$1\n\n");
  text = text.replace(/\r\n|\r/g, "\n");
  text = protectNewlinesInTags(text);
  if (text.includes("<option")) { text = text.replace(/\s*<option/g, "<option").replace(/<\/option>\s*/g, "</option>"); }
  if (text.includes("</object>")) { text = text.replace(/(<object[^>]*>)\s*/g, "$1").replace(/\s*<\/object>/g, "</object>").replace(/\s*(<\/?(?:param|embed)[^>]*>)\s*/g, "$1"); }
  if (text.includes("<source") || text.includes("<track")) { text = text.replace(/([<[](?:audio|video)[^>\]]*[>\]])\s*/g, "$1").replace(/\s*([<[]\/(?:audio|video)[>\]])/g, "$1").replace(/\s*(<(?:source|track)[^>]*>)\s*/g, "$1"); }
  if (text.includes("<figcaption")) { text = text.replace(/\s*(<figcaption[^>]*>)/g, "$1").replace(/<\/figcaption>\s*/g, "</figcaption>"); }
  text = text.replace(/\n\n+/g, "\n\n");
  const paragraphs = text.split(/\n\s*\n/).filter((p) => p !== "");
  text = "";
  for (const p of paragraphs) text += "<p>" + p.replace(/^\n+|\n+$/g, "") + "</p>\n";
  text = text.replace(/<p>\s*<\/p>/g, "");
  text = text.replace(/<p>([^<]+)<\/(div|address|form)>/g, "<p>$1</p></$2>");
  text = text.replace(new RegExp(`<p>\\s*(</?${ALLBLOCKS}[^>]*>)\\s*</p>`, "g"), "$1");
  text = text.replace(/<p>(<li.+?)<\/p>/g, "$1");
  text = text.replace(/<p><blockquote([^>]*)>/gi, "<blockquote$1><p>");
  text = text.split("</blockquote></p>").join("</p></blockquote>");
  text = text.replace(new RegExp(`<p>\\s*(</?${ALLBLOCKS}[^>]*>)`, "g"), "$1");
  text = text.replace(new RegExp(`(</?${ALLBLOCKS}[^>]*>)\\s*</p>`, "g"), "$1");
  if (br) {
    text = text.replace(/<(script|style|svg|math)[\s\S]*?<\/\1>/g, (m) => m.replace(/\n/g, "<WPPreserveNewline />"));
    text = text.replace(/<br>|<br\/>/g, "<br />");
    text = text.replace(/(?<!<br \/>)\s*\n/g, "<br />\n");
    text = text.split("<WPPreserveNewline />").join("\n");
  }
  text = text.replace(new RegExp(`(</?${ALLBLOCKS}[^>]*>)\\s*<br />`, "g"), "$1");
  text = text.replace(/<br \/>(\s*<\/?(?:p|li|div|dl|dd|dt|th|pre|td|ul|ol)[^>]*>)/g, "$1");
  text = text.replace(/\n<\/p>$/g, "</p>");
  for (const [k, v] of Object.entries(pre)) text = text.split(k).join(v);
  if (text.includes("<!-- wpnl -->")) text = text.split(" <!-- wpnl --> ").join("\n").split("<!-- wpnl -->").join("\n");
  return text;
}

const SHORTCODES = ["caption", "wp_caption", "gallery", "playlist", "audio", "video", "embed"];

/** shortcode_unautop: a registered shortcode alone in a paragraph loses the <p>. */
export function shortcodeUnautop(html: string): string {
  const names = SHORTCODES.join("|");
  const re = new RegExp(`<p>\\s*((?:\\[(?:${names})(?![\\w-])[^\\]]*\\](?:[\\s\\S]*?\\[\\/(?:${names})\\])?))\\s*<\\/p>`, "g");
  return html.replace(re, "$1");
}

// ---------------------------------------------------------------- wptexturize

const NO_TEXTURIZE = /^<(pre|code|kbd|style|script|tt|textarea)\b/i;

function texturizeText(t: string): string {
  return t
    .replace(/---/g, "—")
    .replace(/(^|\s)--(\s|$)/g, "$1—$2")
    .replace(/--/g, "–")
    .replace(/(\s)-(\s)/g, "$1–$2")
    .replace(/\.\.\./g, "…")
    .replace(/``/g, "“")
    .replace(/''/g, "”")
    .replace(/ \(tm\)/gi, " ™")
    .replace(/'(\d\d)s/g, "’$1s")
    .replace(/(\d)x(\d)/g, "$1×$2")
    .replace(/(^|[\s([{"—–-])'/g, "$1‘")
    .replace(/(\w|[.,!?;:)\]}])'(\w?)/g, "$1’$2")
    .replace(/'/g, "’")
    .replace(/(^|[\s([{—–-])"(?=\S)/g, "$1“")
    .replace(/"/g, "”");
}

/** wptexturize for the common cases, outside tags, shortcodes and code. */
export function wptexturize(html: string): string {
  const tokens = html.split(/(<!--[\s\S]*?-->|<[^>]*>|\[[^\]\n]*\])/);
  let skip: string | null = null;
  let out = "";
  for (const tok of tokens) {
    if (!tok) continue;
    if (tok.startsWith("<")) {
      const open = tok.match(NO_TEXTURIZE);
      if (open && !skip && !tok.endsWith("/>")) skip = open[1]!.toLowerCase();
      else if (skip && new RegExp(`^</${skip}\\s*>`, "i").test(tok)) skip = null;
      out += tok;
    } else if (tok.startsWith("[")) {
      out += tok;
    } else {
      out += skip ? tok : texturizeText(tok);
    }
  }
  return out;
}

// ---------------------------------------------------------------- shortcodes

const escAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** shortcode_parse_atts */
export function parseAtts(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  const re = /([\w-]+)\s*=\s*"([^"]*)"(?:\s|$)|([\w-]+)\s*=\s*'([^']*)'(?:\s|$)|([\w-]+)\s*=\s*([^\s'"]+)(?:\s|$)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m[1]) out[m[1].toLowerCase()] = m[2] ?? "";
    else if (m[3]) out[m[3].toLowerCase()] = m[4] ?? "";
    else if (m[5]) out[m[5].toLowerCase()] = m[6] ?? "";
  }
  return out;
}

/** img_caption_shortcode (html5). */
export function captionShortcode(atts: Record<string, string>, inner: string): string {
  let content = inner;
  let caption = atts.caption ?? "";
  if (atts.caption === undefined) {
    const m = content.match(/((?:<a [^>]+>\s*)?<img [^>]+>(?:\s*<\/a>)?)([\s\S]*)/i);
    if (m) { content = m[1] ?? ""; caption = (m[2] ?? "").trim(); }
  }
  const width = parseInt(atts.width ?? "", 10) || 0;
  if (width < 1 || !caption) return content;
  const id = (atts.id ?? "").replace(/%[a-fA-F0-9][a-fA-F0-9]/g, "").replace(/[^A-Za-z0-9_-]/g, "");
  const capId = atts.caption_id ? atts.caption_id : id ? `caption-${id.replace(/_/g, "-")}` : "";
  const cls = `wp-caption ${atts.align ?? "alignnone"} ${atts.class ?? ""}`.trim();
  return `<figure ${id ? `id="${escAttr(id)}" ` : ""}${capId ? `aria-describedby="${escAttr(capId)}" ` : ""}style="width: ${width}px" class="${escAttr(cls)}">${content}<figcaption ${capId ? `id="${escAttr(capId)}" ` : ""}class="wp-caption-text">${caption}</figcaption></figure>`;
}

export interface RenderContext {
  postId: number;
  postLink: string;
  title: string;
  /** home / siteurl options: absolute links to them become paths on this origin */
  siteUrls: string[];
  /** attachments by id, and the post's own image attachments (for [gallery] without ids) */
  attachments: Map<number, AttachmentLite>;
  children?: AttachmentLite[];
}

let galleryCount = 0;

/** gallery_shortcode (html5 markup); links go straight to the file (attachment pages off). */
export function galleryShortcode(atts: Record<string, string>, ctx: RenderContext): string {
  const ids = (atts.ids ?? atts.include ?? "").split(",").map((s) => parseInt(s.trim(), 10)).filter((n) => n > 0);
  let items: AttachmentLite[] = ids.length
    ? ids.map((id) => ctx.attachments.get(id)).filter((a): a is AttachmentLite => !!a)
    : (ctx.children ?? []).filter((a) => (a.post_mime_type ?? "").startsWith("image/"));
  if ((atts.orderby ?? "").toLowerCase() === "rand") items = [...items].sort(() => Math.random() - 0.5);
  if (!items.length) return "";
  const columns = Math.max(0, parseInt(atts.columns ?? "3", 10) || 0);
  const size = atts.size || "thumbnail";
  const link = atts.link ?? "";
  galleryCount += 1;
  const sel = `gallery-${galleryCount}`;
  let html = `<div id="${sel}" class="gallery galleryid-${ctx.postId} gallery-columns-${columns} gallery-size-${escAttr(size)}">`;
  for (const a of items) {
    const src = attachmentSrc(a, size);
    const img = `<img width="${src.width}" height="${src.height}" src="${escAttr(src.url)}" class="attachment-${escAttr(size)} size-${escAttr(size)}" alt="${escAttr(a.alt ?? "")}" loading="lazy" decoding="async"${a.post_excerpt ? ` aria-describedby="${sel}-${a.id}"` : ""} />`;
    const full = uploadUrl(a.file);
    const inner = link === "none" ? img : `<a href="${escAttr(full)}">${img}</a>`;
    const orient = (a.height ?? 0) > (a.width ?? 0) ? "portrait" : "landscape";
    html += `<figure class="gallery-item"><div class="gallery-icon ${orient}">${inner}</div>`;
    if (a.post_excerpt?.trim()) html += `<figcaption class="wp-caption-text gallery-caption" id="${sel}-${a.id}">${a.post_excerpt.trim()}</figcaption>`;
    html += "</figure>";
  }
  return html + "</div>";
}

/** do_shortcode for [caption] and [gallery]; every other shortcode stays as text. */
export function doShortcodes(html: string, ctx: RenderContext): string {
  let out = html.replace(/\[(caption|wp_caption)([^\]]*)\]([\s\S]*?)\[\/\1\]/g, (_m, _n, atts: string, inner: string) =>
    captionShortcode(parseAtts(atts), inner));
  out = out.replace(/\[gallery([^\]]*)\](?:\[\/gallery\])?/g, (_m, atts: string) => galleryShortcode(parseAtts(atts), ctx));
  return out;
}

/** Ids of the attachments a body needs: [gallery ids=…], [caption id="attachment_N"], wp-image-N. */
export function contentNeeds(html: string): { ids: number[]; children: boolean } {
  const ids = new Set<number>();
  let children = false;
  for (const m of html.matchAll(/\[gallery([^\]]*)\]/g)) {
    const a = parseAtts(m[1] ?? "");
    const list = a.ids ?? a.include;
    if (list) list.split(",").forEach((s) => { const n = parseInt(s, 10); if (n > 0) ids.add(n); });
    else children = true;
  }
  for (const m of html.matchAll(/wp-image-(\d+)/g)) ids.add(Number(m[1]));
  for (const m of html.matchAll(/id="attachment_(\d+)"/g)) ids.add(Number(m[1]));
  return { ids: [...ids], children };
}

// ---------------------------------------------------------------- URLs

/** Absolute upload URLs (of this site) and relative ones -> the copy's media route. */
export function localizeUploads(html: string, siteUrls: string[]): string {
  const hosts = siteUrls.filter(Boolean).map((u) => u.replace(/\/+$/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const prefix = hosts.length ? `(?:${hosts.join("|")})?` : "";
  const re = new RegExp(`${prefix}/wp-content/uploads/([^\\s"'<>?#,]+)`, "g");
  return html.replace(re, (_m, path: string) => uploadUrl(path));
}

/** Links to the site's own home become paths on this origin (routed by the SPA). */
export function localizeLinks(html: string, siteUrls: string[]): string {
  let out = html;
  for (const u of siteUrls.filter(Boolean)) {
    const base = u.replace(/\/+$/, "");
    const esc = base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(`(href=["'])${esc}(?=[/?#"'])`, "g"), "$1");
    out = out.replace(new RegExp(`(href=["'])(?=["'])`, "g"), "$1/");
  }
  return out;
}

/** wp_filter_content_tags: srcset, sizes, lazy loading for <img class="wp-image-N">. */
export function addImageAttrs(html: string, attachments: Map<number, AttachmentLite>): string {
  return html.replace(/<img\b[^>]*>/g, (tag) => {
    let t = tag;
    const m = t.match(/wp-image-(\d+)/);
    const a = m ? attachments.get(Number(m[1])) : undefined;
    if (a && !/\ssrcset=/.test(t)) {
      const set = [`${uploadUrl(a.file)} ${a.width ?? 0}w`];
      const dir = (a.file ?? "").includes("/") ? (a.file ?? "").slice(0, (a.file ?? "").lastIndexOf("/") + 1) : "";
      for (const s of parseSizes(a.sizes)) set.push(`${uploadUrl(dir + s.file)} ${s.width}w`);
      const w = t.match(/\swidth=["']?(\d+)/)?.[1];
      t = t.replace(/\s*\/?>$/, ` srcset="${set.join(", ")}" sizes="(max-width: ${w ?? 645}px) 100vw, ${w ?? 645}px" />`);
    }
    if (!/\sloading=/.test(t)) t = t.replace(/^<img/, '<img loading="lazy"');
    if (!/\sdecoding=/.test(t)) t = t.replace(/^<img/, '<img decoding="async"');
    return t;
  });
}

// ---------------------------------------------------------------- sanitizing

const VIDEO_HOSTS = /^https:\/\/(?:www\.)?(?:youtube\.com|youtube-nocookie\.com|player\.vimeo\.com|w\.soundcloud\.com|open\.spotify\.com|www\.dailymotion\.com)\//;

let hooked = false;
function hookPurify() {
  if (hooked || typeof window === "undefined") return;
  hooked = true;
  DOMPurify.addHook("uponSanitizeElement", (node, data) => {
    if (data.tagName === "iframe") {
      const src = (node as Element).getAttribute?.("src") ?? "";
      if (!VIDEO_HOSTS.test(src)) node.parentNode?.removeChild(node);
    }
  });
  DOMPurify.addHook("afterSanitizeAttributes", (node) => {
    if ((node as Element).tagName === "A" && (node as Element).getAttribute("target") === "_blank") {
      (node as Element).setAttribute("rel", (((node as Element).getAttribute("rel") ?? "") + " noopener").trim());
    }
  });
}

/** What an `unfiltered_html` author may write, without scripts, handlers and javascript: URLs. */
export function sanitize(html: string): string {
  hookPurify();
  return DOMPurify.sanitize(html, {
    ADD_TAGS: ["iframe"],
    ADD_ATTR: ["target", "allow", "allowfullscreen", "frameborder", "loading", "decoding", "srcset", "sizes"],
    FORBID_TAGS: ["script", "style", "form", "input", "button", "textarea", "select"],
  });
}

// ---------------------------------------------------------------- the_content

/** Splits a body on <!--nextpage--> (setup_postdata); always at least one page. */
export function splitPages(content: string): string[] {
  let c = content ?? "";
  c = c.split("<!-- wp:nextpage -->").join("").split("<!-- /wp:nextpage -->").join("");
  c = c.split("\n<!--nextpage-->\n").join("<!--nextpage-->").split("\n<!--nextpage-->").join("<!--nextpage-->").split("<!--nextpage-->\n").join("<!--nextpage-->");
  if (c.startsWith("<!--nextpage-->")) c = c.slice("<!--nextpage-->".length);
  return c.split("<!--nextpage-->");
}

export interface ContentOptions extends RenderContext {
  teaser?: boolean;     // the list view: cut at <!--more--> with a "(more…)" link
  page?: number;        // inner page (1-based)
}

/** get_the_content + the_content filters, sanitized. */
export function renderContent(content: string | null | undefined, o: ContentOptions): string {
  const pages = splitPages(content ?? "");
  const idx = Math.min(Math.max(1, o.page ?? 1), pages.length) - 1;
  let body = pages[idx] ?? "";
  const more = body.match(/<!--more(.*?)?-->/);
  if (more) {
    const teaser = body.slice(0, more.index);
    const rest = body.slice((more.index ?? 0) + more[0].length);
    const customText = (more[1] ?? "").trim();
    const noteaser = body.includes("<!--noteaser-->");
    if (o.teaser) {
      const text = customText ? customText.replace(/</g, "&lt;") : "(more&hellip;)";
      const label = `Continue reading ${escAttr(o.title)}`;
      body = teaser + ` <a href="${escAttr(o.postLink)}#more-${o.postId}" class="more-link"><span aria-label="${label}">${text}</span></a>`;
    } else {
      body = (noteaser ? "" : teaser) + `<span id="more-${o.postId}"></span>` + rest;
    }
    body = body.replace("<!--noteaser-->", "");
  }
  const blocks = hasBlocks(body);
  if (blocks) body = stripBlockDelimiters(body);
  body = wptexturize(body);
  if (!blocks) body = shortcodeUnautop(wpautop(body));
  body = doShortcodes(body, o);
  body = localizeUploads(body, o.siteUrls);
  body = addImageAttrs(body, o.attachments);
  body = localizeLinks(body, o.siteUrls);
  body = body.replace(/(?<=[\s>(])Wordpress(?=[\s<.,;:!?)])/g, "WordPress");   // capital_P_dangit
  return sanitize(body);
}

// ---------------------------------------------------------------- comment_text

/** make_clickable for bare URLs and www. addresses outside tags and links. */
export function makeClickable(html: string): string {
  const parts = html.split(/(<a\b[\s\S]*?<\/a>|<[^>]*>)/i);
  return parts.map((p) => {
    if (p.startsWith("<")) return p;
    return p.replace(/(^|[\s(])((?:https?:\/\/|www\.)[^\s<>"')]+[^\s<>"').,;:!?])/g, (_m, pre: string, url: string) => {
      const href = url.startsWith("www.") ? `http://${url}` : url;
      return `${pre}<a href="${escAttr(href)}" rel="nofollow ugc">${url}</a>`;
    });
  }).join("");
}

export function renderComment(text: string | null | undefined, siteUrls: string[] = []): string {
  let html = makeClickable(text ?? "");
  html = wptexturize(html);
  html = wpautop(html);
  html = localizeLinks(html, siteUrls);
  return sanitize(html);
}

/** Plain text of a title (post titles may hold inline HTML and entities). */
export function titleText(html: string | null | undefined): string {
  const t = (html ?? "").replace(/<[^>]*>/g, "");
  if (typeof document === "undefined") return t;
  const el = document.createElement("textarea");
  el.innerHTML = t;
  return el.value;
}
