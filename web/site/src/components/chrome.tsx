// Header, navigation and footer (look.md, 09-menus notes/header-contract.md).
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { sanitize } from "../lib/content";
import { Html, SearchForm } from "./basics";

export interface NavLink {
  key: string;
  label: string;          // inline HTML (strong, em, span, br)
  href: string;
  external?: boolean;
  newTab?: boolean;
  rel?: string;
  title?: string;
  description?: string;
  children: NavLink[];
  search?: { label: string; buttonText: string };
}

const labelHtml = (l: string) => sanitize(l.replace(/<(?!\/?(?:strong|em|span|br)\b)[^>]*>/gi, ""));

function isCurrent(href: string, here: string) {
  return href === here;
}

function NavEntry({ item, here, onGo }: { item: NavLink; here: string; onGo: () => void }) {
  const navigate = useNavigate();
  if (item.search) {
    return <li className="nav-item nav-search"><SearchForm id={`nav-${item.key}`} onSearch={(t) => { onGo(); navigate(`/?s=${encodeURIComponent(t)}`); }} /></li>;
  }
  const current = isCurrent(item.href, here);
  const label = <><Html as="span" html={labelHtml(item.label)} />{item.description && <span className="nav-description">{item.description}</span>}</>;
  const link = item.external || item.newTab
    ? <a href={item.href} target={item.newTab ? "_blank" : undefined} rel={item.rel} title={item.title}>{label}</a>
    : <Link to={item.href} onClick={onGo} rel={item.rel} title={item.title} aria-current={current ? "page" : undefined}>{label}</Link>;
  return (
    <li className={`nav-item${item.children.length ? " has-children" : ""}${current ? " current-menu-item" : ""}`}>
      {link}
      {item.children.length > 0 && (
        <ul className="submenu">
          {item.children.map((c) => <NavEntry key={c.key} item={c} here={here} onGo={onGo} />)}
        </ul>
      )}
    </li>
  );
}

export function NavList({ items, vertical = false, onGo = () => {} }: { items: NavLink[]; vertical?: boolean; onGo?: () => void }) {
  const loc = useLocation();
  const here = loc.pathname + loc.search;
  return (
    <ul className={`nav-list${vertical ? " vertical" : ""}`}>
      {items.map((i) => <NavEntry key={i.key} item={i} here={here} onGo={onGo} />)}
    </ul>
  );
}

/** The header navigation: a row, or behind "Open menu" on small screens. */
export function SiteNav({ items, label = "Main" }: { items: NavLink[]; label?: string }) {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname, loc.search]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  if (!items.length) return null;
  return (
    <nav className="site-nav" aria-label={label}>
      <button type="button" className="nav-open" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        <span className="screen-reader-text">Open menu</span><span aria-hidden="true" className="burger" />
      </button>
      <div className={`nav-overlay${open ? " is-open" : ""}`} role={open ? "dialog" : undefined} aria-modal={open || undefined}>
        {open && (
          <button type="button" className="nav-close" onClick={() => setOpen(false)}>
            <span className="screen-reader-text">Close menu</span><span aria-hidden="true">✕</span>
          </button>
        )}
        <NavList items={items} onGo={() => setOpen(false)} />
      </div>
    </nav>
  );
}

export function SiteHeader({ title, isHome, nav }: { title: string; isHome: boolean; nav: NavLink[] }) {
  const t = <Link to="/" rel="home"><Html as="span" html={sanitize(title)} /></Link>;
  return (
    <header className="site-header wide">
      {isHome ? <h1 className="site-title">{t}</h1> : <p className="site-title">{t}</p>}
      <SiteNav items={nav} />
    </header>
  );
}

export function SiteFooter({ title, tagline, nav, year }: { title: string; tagline: string; nav: NavLink[]; year: number }) {
  return (
    <footer className="site-footer">
      <div className="footer-top wide">
        <div className="footer-brand">
          <h2 className="site-title"><Link to="/" rel="home"><Html as="span" html={sanitize(title)} /></Link></h2>
          {tagline && <p className="site-tagline"><Html as="span" html={sanitize(tagline)} /></p>}
        </div>
        {nav.length > 0 && <nav aria-label="Footer"><NavList items={nav} vertical /></nav>}
      </div>
      <div className="footer-bottom wide">
        <p>© {year} <Html as="span" html={sanitize(title)} /></p>
      </div>
    </footer>
  );
}
