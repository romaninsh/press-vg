// /gallery sections for chunks 09 (menus) and 11 (appearance): sample data, every state.
import { useState, type ReactNode } from "react";
import { parseMenu, type MenuNode } from "../lib/navmenu";
import { CustomLinkForm, ItemPicker, MenuItemsEditor } from "../components/MenuEditor";
import { ImageField, StylesGrid, ThemeCard } from "../components/Appearance";
import type { StyleVariationRow } from "./appearance/theme";

export const APPEARANCE_SECTIONS = ["menu-structure", "menu-add-items", "styles", "theme-card", "identity-fields"];

const SAMPLE_MENU = [
  '<!-- wp:navigation-submenu {"label":"About","type":"page","id":34,"url":"http://localhost:8080/?page_id=34","kind":"post-type"} -->',
  '<!-- wp:navigation-link {"label":"Hello","type":"post","id":20,"url":"http://localhost:8080/?p=20","kind":"post-type"} /-->',
  "<!-- /wp:navigation-submenu -->",
  "",
  '<!-- wp:navigation-link {"label":"News","type":"category","id":3,"url":"http://localhost:8080/?cat=3","kind":"taxonomy"} /-->',
  "",
  '<!-- wp:navigation-link {"label":"Draft page","type":"page","id":60,"url":"http://localhost:8080/?page_id=60","kind":"post-type"} /-->',
  "",
  '<!-- wp:navigation-link {"label":"Gone","type":"page","id":999,"url":"http://localhost:8080/?page_id=999","kind":"post-type"} /-->',
  "",
  '<!-- wp:navigation-link {"label":"Shop with a very long navigation label that does not fit the row","opensInNewTab":true,"url":"https://example.com/shop","kind":"custom","className":"is-style-bold"} /-->',
  "",
  '<!-- wp:search {"label":"Search","buttonText":"Search"} /-->',
  "",
  "<!-- wp:page-list /-->",
].join("\n");

const MANY = Array.from({ length: 14 }, (_, i) =>
  `<!-- wp:navigation-link {"label":"Link ${i + 1}","url":"/l${i + 1}","kind":"custom"} /-->`).join("\n\n");

const VARIATIONS: StyleVariationRow[] = [
  { id: "default", slug: "default", title: "Default", sort: 0, colors: "#FFFFFF,#111111,#FFEE58,#F6CFF4", heading_font: "Manrope", body_font: "Manrope", content: "" },
  { id: "evening", slug: "evening", title: "Evening", sort: 1, colors: "#1B1B1B,#F0F0F0,#786D0A,#442369", heading_font: "Manrope", body_font: "Manrope", content: "" },
  { id: "noon", slug: "noon", title: "Noon", sort: 2, colors: "#F8F7F5,#191919,#FFFFFF,#F5B684", heading_font: "Beiruti", body_font: "Literata", content: "" },
  { id: "midnight", slug: "midnight", title: "Midnight", sort: 8, colors: "#4433A6,#79F3B1,#5644BC,#372696", heading_font: "Literata", body_font: "Fira Sans", content: "" },
];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section className="gallery-section" id={id}><h2>{title}</h2><div className="gallery-cases">{children}</div></section>;
}
function Case({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return <div className={`gallery-case ${wide ? "wide" : ""}`}><h3>{label}</h3>{children}</div>;
}

function MenuCase({ markup }: { markup: string }) {
  const [list, setList] = useState<MenuNode[]>(() => parseMenu(markup));
  return (
    <div className="nav-menus-php">
      <MenuItemsEditor list={list} onChange={setList} warnings={{ "page:60": "Draft", "page:999": "Deleted" }} originals={{ "page:34": "About", "post:20": "Hello", "category:3": "News" }}
        onExpandPages={(i) => setList([...list.slice(0, i), ...parseMenu('<!-- wp:navigation-link {"label":"Sample page","type":"page","id":2,"url":"","kind":"post-type"} /-->'), ...list.slice(i + 1)])} />
      <p className="gallery-out">{list.length} items</p>
    </div>
  );
}

export function GalleryAppearance() {
  const [out, setOut] = useState("");
  const [sel, setSel] = useState<string | null>("noon");
  const [q, setQ] = useState("");
  const opts = [{ id: 2, title: "Sample Page" }, { id: 34, title: "About" }, { id: 35, title: "Team", depth: 1 }, { id: 36, title: "Contact" }];
  return (
    <>
      <Section id="menu-structure" title="Menu structure (chunk 09)">
        <Case label="Links, submenu, warnings, unknown block, All pages" wide><MenuCase markup={SAMPLE_MENU} /></Case>
        <Case label="Empty menu"><MenuCase markup="" /></Case>
        <Case label="Many items"><MenuCase markup={MANY} /></Case>
      </Section>
      <Section id="menu-add-items" title="Add menu items">
        <Case label="Pages (with All pages)">
          <ItemPicker id="g-pages" recent={opts} all={opts} results={q ? opts.filter((o) => o.title.toLowerCase().includes(q.toLowerCase())) : []}
            search={q} onSearch={setQ} extra="All pages (list of every published page)" onAdd={(p, all) => setOut(`added ${p.map((x) => x.title).join(", ")}${all ? " + All pages" : ""}`)} />
        </Case>
        <Case label="No items"><ItemPicker id="g-empty" recent={[]} all={[]} results={[]} search="" onSearch={() => undefined} onAdd={() => undefined} /></Case>
        <Case label="Custom Links"><CustomLinkForm onAdd={(u, t) => setOut(`custom ${t} → ${u}`)} /></Case>
        {out && <p className="gallery-out">{out}</p>}
      </Section>
      <Section id="styles" title="Styles (chunk 11)">
        <Case label="Default active, Noon selected" wide>
          <StylesGrid variations={VARIATIONS} active="default" selected={sel} onSelect={setSel} onApply={(s) => setOut(`apply ${s}`)} />
        </Case>
        <Case label="Custom styles (none active)" wide>
          <StylesGrid variations={VARIATIONS} active="custom" selected={null} onSelect={() => undefined} onApply={() => undefined} />
        </Case>
        <Case label="No data"><StylesGrid variations={[]} active="default" selected={null} onSelect={() => undefined} onApply={() => undefined} /></Case>
      </Section>
      <Section id="theme-card" title="Themes">
        <Case label="Twenty Twenty-Five, Evening" wide><ThemeCard stylesheet="twentytwentyfive" preview={VARIATIONS[1]} links={<button type="button" className="button">Styles</button>} /></Case>
        <Case label="WordPress set to another theme" wide><ThemeCard stylesheet="twentytwentyfour" preview={VARIATIONS[0]} links={null} /></Case>
      </Section>
      <Section id="identity-fields" title="Site identity">
        <Case label="No logo"><ImageField emptyText="No logo selected" selectLabel="Select logo" changeLabel="Change logo" removeLabel="Remove" onPick={() => setOut("pick logo")} onRemove={() => undefined} /></Case>
        <Case label="Site Icon set">
          <ImageField src="data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'><rect width='10' height='10' fill='%232271b1'/></svg>"
            iconPreview title="A site with a long title that is cut in the tab" emptyText="No Site Icon" selectLabel="Choose a Site Icon" changeLabel="Change Site Icon" removeLabel="Remove Site Icon"
            onPick={() => undefined} onRemove={() => setOut("remove icon")} />
        </Case>
      </Section>
    </>
  );
}
