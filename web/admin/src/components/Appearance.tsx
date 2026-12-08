// Appearance components (chunk 11): style cards, the theme card and the site identity fields.
// No API calls. Specs: agents/chunks/11-appearance/notes/style-variations.md, themes-screen.md,
// site-identity.md.
import type { ReactNode } from "react";
import { swatches, THEME, type StyleVariationRow } from "../pages/appearance/theme";

/** A style's preview: "Aa" in the heading font on the base colour, four swatches, font names. */
export function StylePreview({ v, size = "card" }: { v: StyleVariationRow; size?: "card" | "large" }) {
  const c = swatches(v.colors);
  return (
    <div className={`style-preview style-preview-${size}`} style={{ background: c[0], color: c[1] }} aria-hidden>
      <span className="style-preview-aa" style={{ fontFamily: `"${v.heading_font ?? "Manrope"}", system-ui, sans-serif` }}>Aa</span>
      <span className="style-preview-swatches">
        {c.slice(0, 4).map((x, i) => <span key={i} className="style-swatch" style={{ background: x }} />)}
      </span>
    </div>
  );
}

export function StyleCard({ v, active, selected, busy, onSelect, onApply }: {
  v: StyleVariationRow; active: boolean; selected: boolean; busy?: boolean; onSelect: () => void; onApply: () => void;
}) {
  return (
    <div className={`style-card ${active ? "active" : ""} ${selected ? "selected" : ""}`}>
      <button type="button" className="style-card-select" aria-pressed={selected} onClick={onSelect}
        aria-label={`${v.title}${active ? " (active)" : ""}`}>
        <StylePreview v={v} />
      </button>
      <div className="style-card-info">
        <h3 className="style-card-title">{v.title}{active && <span className="style-active-badge">Active</span>}</h3>
        <p className="style-card-fonts">{v.heading_font === v.body_font ? v.heading_font : `${v.heading_font} / ${v.body_font}`}</p>
        {selected && !active && (
          <button type="button" className="button button-primary" disabled={busy} onClick={onApply}>{v.slug === "default" ? "Reset to Default" : "Apply"}</button>
        )}
      </div>
    </div>
  );
}

export function StylesGrid({ variations, active, selected, busy, onSelect, onApply }: {
  variations: StyleVariationRow[]; active: string; selected: string | null; busy?: boolean;
  onSelect: (slug: string) => void; onApply: (slug: string) => void;
}) {
  if (variations.length === 0) return <p>No styles found. Run <code>ingress.sh</code> to load Twenty Twenty-Five’s styles.</p>;
  return (
    <div className="styles-grid">
      {variations.map((v) => {
        const slug = v.slug ?? v.id;
        return <StyleCard key={slug} v={v} active={active === slug} selected={selected === slug} busy={busy}
          onSelect={() => onSelect(slug)} onApply={() => onApply(slug)} />;
      })}
    </div>
  );
}

export function ThemeCard({ stylesheet, preview, links }: { stylesheet: string; preview?: StyleVariationRow; links: ReactNode }) {
  return (
    <div className="theme-browser">
      {stylesheet && stylesheet !== THEME.stylesheet && (
        <div className="notice notice-warning inline"><p>WordPress is set to the theme “{stylesheet}”. This site always shows {THEME.name}.</p></div>
      )}
      <div className="theme active">
        <div className="theme-screenshot">{preview ? <StylePreview v={preview} size="large" /> : <div className="style-preview style-preview-large" />}</div>
        <div className="theme-id-container">
          <h2 className="theme-name"><span>Active:</span> {THEME.name}</h2>
          <p className="theme-meta">Version {THEME.version} · By {THEME.author}</p>
          <p className="theme-description">{THEME.description}</p>
          <div className="theme-actions">{links}</div>
        </div>
      </div>
      <p className="description">Your site’s design is built in. Other themes installed in WordPress are not used by this site.</p>
    </div>
  );
}

/** An image slot with Select / Change / Remove (logo and site icon). */
export function ImageField({ src, emptyText, selectLabel, changeLabel, removeLabel, onPick, onRemove, iconPreview, title }: {
  src?: string; emptyText: string; selectLabel: string; changeLabel: string; removeLabel: string;
  onPick: () => void; onRemove: () => void; iconPreview?: boolean; title?: string;
}) {
  return (
    <div className="image-field">
      {src ? (
        iconPreview ? (
          <div className="site-icon-preview identity-icon-preview">
            <div className="browser-tab"><img src={src} alt="" width={16} height={16} /> <span>{title || "Site"}</span></div>
            <img className="app-icon-preview" src={src} alt="App icon preview" width={64} height={64} />
          </div>
        ) : <img className="logo-preview" src={src} alt="Logo preview" />
      ) : <p className="placeholder">{emptyText}</p>}
      <p>
        <button type="button" className="button" onClick={onPick}>{src ? changeLabel : selectLabel}</button>{" "}
        {src && <button type="button" className="button button-secondary" onClick={onRemove}>{removeLabel}</button>}
      </p>
    </div>
  );
}
