// Small shared pieces: dates, avatars, the search form, HTML bodies, pagination.
import { useState, type MouseEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { formatDate, isoDate } from "../lib/date";
import { UPLOADS_ROUTE } from "../lib/media";

/** The post date in the site's date format, small and grey (look.md "Shared pieces"). */
export function PostDate({ date, format, href }: { date: string; format: string; href?: string }) {
  const t = <time dateTime={isoDate(date)}>{formatDate(format, date)}</time>;
  return <div className="post-date">{href ? <Link to={href}>{t}</Link> : t}</div>;
}

const AVATAR_COLOURS = ["var(--accent-1)", "var(--accent-2)", "var(--accent-5)", "var(--accent-6)"];

export function initials(name: string): string {
  const words = name.replace(/&amp;/g, "&").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "?";
  const first = [...words[0]!][0] ?? "";
  const last = words.length > 1 ? [...words[words.length - 1]!][0] ?? "" : "";
  return (first + last).toUpperCase();
}

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Initials on a colour picked from the accents by the name (no Gravatar, questions A10). */
export function Avatar({ name, size = 50 }: { name: string; size?: number }) {
  const bg = AVATAR_COLOURS[hash(name) % AVATAR_COLOURS.length];
  const dark = bg === "var(--accent-6)" || bg === "var(--accent-5)";
  return (
    <span className="avatar" aria-hidden="true" style={{ width: size, height: size, background: bg, color: dark ? "#fff" : "var(--contrast)", fontSize: size * 0.36 }}>
      {initials(name)}
    </span>
  );
}

/** A search box: label hidden, button "Search". */
export function SearchForm({ initial = "", onSearch, id = "search" }: { initial?: string; onSearch: (term: string) => void; id?: string }) {
  const [term, setTerm] = useState(initial);
  return (
    <form role="search" className="search-form" onSubmit={(e) => { e.preventDefault(); onSearch(term); }}>
      <label htmlFor={id} className="screen-reader-text">Search</label>
      <input id={id} type="search" name="s" value={term} onChange={(e) => setTerm(e.target.value)} />
      <button type="submit" className="button">Search</button>
    </form>
  );
}

/** Sanitized HTML whose same-site links are routed in the page. */
export function Html({ html, className, as = "div" }: { html: string; className?: string; as?: "div" | "span" }) {
  const navigate = useNavigate();
  const onClick = (e: MouseEvent<HTMLElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as HTMLElement).closest("a");
    if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
    const href = a.getAttribute("href") ?? "";
    if (!href.startsWith("/") || href.startsWith("//") || href.startsWith(UPLOADS_ROUTE)) return;
    e.preventDefault();
    navigate(href);
  };
  const Tag = as;
  return <Tag className={className} onClick={onClick} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** paginate_links numbers: current plain, end_size 1, mid_size 2, "…" gaps. */
export function pageNumbers(current: number, total: number, endSize = 1, midSize = 2): (number | "dots")[] {
  const out: (number | "dots")[] = [];
  let dots = false;
  for (let n = 1; n <= total; n++) {
    if (n === current || n <= endSize || (n >= current - midSize && n <= current + midSize) || n > total - endSize) {
      out.push(n);
      dots = true;
    } else if (dots) {
      out.push("dots");
      dots = false;
    }
  }
  return out;
}

export function Pagination({ current, total, link }: { current: number; total: number; link: (n: number) => string }) {
  if (total <= 1) return null;
  return (
    <nav className="pagination wide" aria-label="Pagination">
      <span className="pagination-prev">{current > 1 && <Link to={link(current - 1)}><span aria-hidden="true">←</span> Previous Page</Link>}</span>
      <span className="pagination-numbers">
        {pageNumbers(current, total).map((n, i) => n === "dots"
          ? <span key={`d${i}`} className="page-numbers dots">…</span>
          : n === current
            ? <span key={n} aria-current="page" className="page-numbers current">{n}</span>
            : <Link key={n} className="page-numbers" to={link(n)}>{n}</Link>)}
      </span>
      <span className="pagination-next">{current < total && <Link to={link(current + 1)}>Next Page <span aria-hidden="true">→</span></Link>}</span>
    </nav>
  );
}

export function Section({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`section ${className}`}>{children}</div>;
}
