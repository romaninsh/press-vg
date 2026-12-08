// A small allow-list HTML cleaner for showing visitor-written HTML (comments) in the admin.
// WordPress's comment kses list: basic inline tags and links; every other tag is unwrapped to
// its text, every attribute but a link's http(s)/mailto href and title is dropped.
const ALLOWED = new Set(["a", "abbr", "acronym", "b", "blockquote", "br", "cite", "code", "del", "em", "i", "ins",
  "li", "ol", "p", "q", "s", "strike", "strong", "ul"]);

function clean(node: Node, doc: Document): Node[] {
  if (node.nodeType === Node.TEXT_NODE) return [doc.createTextNode(node.textContent ?? "")];
  if (node.nodeType !== Node.ELEMENT_NODE) return [];
  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  const kids = Array.from(el.childNodes).flatMap((k) => clean(k, doc));
  if (tag === "script" || tag === "style" || tag === "iframe" || tag === "object") return [];
  if (!ALLOWED.has(tag)) return kids;
  const out = doc.createElement(tag);
  if (tag === "a") {
    const href = el.getAttribute("href") ?? "";
    if (/^(https?:|mailto:)/i.test(href.trim())) out.setAttribute("href", href.trim());
    const title = el.getAttribute("title");
    if (title) out.setAttribute("title", title);
    out.setAttribute("rel", "nofollow ugc noreferrer");
    out.setAttribute("target", "_blank");
  }
  for (const k of kids) out.appendChild(k);
  return [out];
}

/** Visitor HTML -> safe HTML. Blank lines become paragraphs, as wpautop shows them. */
export function safeCommentHtml(html: string | null | undefined): string {
  const src = (html ?? "").trim();
  if (!src) return "";
  const withParas = /<p[\s>]/i.test(src) ? src : src.split(/\n\s*\n/).map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`).join("");
  const doc = new DOMParser().parseFromString(`<body>${withParas}</body>`, "text/html");
  const target = document.implementation.createHTMLDocument("");
  const box = target.createElement("div");
  for (const n of Array.from(doc.body.childNodes).flatMap((k) => clean(k, target))) box.appendChild(n);
  return box.innerHTML;
}
