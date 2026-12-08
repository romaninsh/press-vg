// Appearance > Themes, Styles, Site identity (chunk 11).
// Specs: agents/chunks/11-appearance/notes/themes-screen.md, style-variations.md, site-identity.md.
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { observer, useCollection, useWindow } from "@vantage-ui/client/react";
import { useDb } from "../../db";
import { can, type Me } from "../../auth";
import { refresh, runAction } from "../../lib/run";
import { decodeEntities } from "../../lib/users";
import { uploadUrl, type MediaItem } from "../../lib/media";
import { Notice, type NoticeData } from "../../components/Notice";
import { MediaPicker } from "../../components/MediaPicker";
import { FormTable, SettingRow } from "../../components/SettingsForm";
import { ImageField, StylesGrid, ThemeCard } from "../../components/Appearance";
import { CannotAccess } from "../CannotAccess";
import { activeStyle, THEME, type StyleVariationRow } from "./theme";

function useStyles() {
  const db = useDb();
  const variations = useCollection(db.style_variations.where({}).sort("sort", "asc")).items as unknown as StyleVariationRow[];
  const stored = useCollection(db.global_styles.where({})).items[0] as unknown as { post_content: string | null } | undefined;
  return { variations, active: activeStyle(stored?.post_content, variations) };
}

export const AppearanceThemes = observer(({ me }: { me: Me }) => {
  const db = useDb();
  const site = useCollection(db.site.where({})).items[0] as unknown as { stylesheet?: string | null } | undefined;
  const { variations, active } = useStyles();
  if (!can(me, "edit_theme_options")) return <CannotAccess />;
  const preview = variations.find((v) => (v.slug ?? v.id) === active) ?? variations.find((v) => v.slug === "default");
  return (
    <div className="wrap appearance-themes">
      <h1 className="wp-heading-inline">Themes</h1>
      <hr className="wp-header-end" />
      <ThemeCard stylesheet={site?.stylesheet ?? THEME.stylesheet} preview={preview} links={<>
        <Link className="button button-primary" to="/appearance/styles">Styles</Link>{" "}
        <Link className="button" to="/menus">Menus</Link>{" "}
        {can(me, "manage_options") && <Link className="button" to="/appearance/identity">Site identity</Link>}
      </>} />
    </div>
  );
});

export const AppearanceStyles = observer(({ me }: { me: Me }) => {
  const db = useDb();
  const { variations, active } = useStyles();
  const [selected, setSelected] = useState<string | null>(null);
  const [notice, setNotice] = useState<NoticeData | null>(null);
  const [busy, setBusy] = useState(false);
  if (!can(me, "edit_theme_options")) return <CannotAccess />;

  async function apply(slug: string) {
    const v = variations.find((x) => (x.slug ?? x.id) === slug);
    if (active === "custom" && !window.confirm(`Replace the custom styles with “${v?.title ?? slug}”?`)) return;
    setBusy(true);
    const r = await runAction(db, "styles_apply", { slug });
    setBusy(false);
    if (!r.ok) { setNotice({ kind: "error", text: r.message }); return; }
    setNotice({ kind: "success", text: "Styles saved." });
    setSelected(null);
    await refresh(db);
  }

  return (
    <div className="wrap appearance-styles">
      <h1 className="wp-heading-inline">Styles</h1>
      <hr className="wp-header-end" />
      {notice && <Notice kind={notice.kind} onDismiss={() => setNotice(null)}>{notice.text}</Notice>}
      {active === "custom" && (
        <Notice kind="warning">Your site has custom styles made in the Site Editor. Choosing a style here replaces them.</Notice>
      )}
      <p>Choose a look for your site. It changes colours and fonts on every page.</p>
      <StylesGrid variations={variations} active={active} selected={selected} busy={busy} onSelect={setSelected} onApply={(s) => void apply(s)} />
    </div>
  );
});

const MediaThumb = observer(({ id, children }: { id: number; children: (a: MediaItem | undefined) => React.ReactNode }) => {
  const db = useDb();
  const a = useWindow(db.media.where({ ID: id || -1 }), 0, 1).items[0] as MediaItem | undefined;
  return <>{children(id ? a : undefined)}</>;
});

interface Identity { blogname: string; blogdescription: string; site_logo: number; site_icon: number }

export const AppearanceIdentity = observer(({ me }: { me: Me }) => {
  const db = useDb();
  const row = useCollection(db.site.where({})).items[0] as unknown as
    { blogname: string | null; blogdescription: string | null; site_logo?: number | null; site_icon?: number | null } | undefined;
  const [v, setV] = useState<Identity | null>(null);
  const [picker, setPicker] = useState<"logo" | "icon" | null>(null);
  const [notice, setNotice] = useState<NoticeData | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (row && !v) setV({ blogname: decodeEntities(row.blogname), blogdescription: decodeEntities(row.blogdescription), site_logo: row.site_logo ?? 0, site_icon: row.site_icon ?? 0 });
  }, [row, v]);
  if (!can(me, "manage_options")) return <CannotAccess />;
  if (!v) return <div className="wrap"><h1>Site identity</h1><p>Loading…</p></div>;
  const set = (p: Partial<Identity>) => setV({ ...v, ...p });

  async function save() {
    setBusy(true);
    const r = await runAction(db, "site_identity_save", v!);
    setBusy(false);
    if (!r.ok) { setNotice({ kind: "error", text: r.message }); return; }
    setNotice({ kind: "success", text: "Settings saved." });
    await refresh(db);
  }

  return (
    <div className="wrap appearance-identity">
      <h1>Site identity</h1>
      {notice && <Notice kind={notice.kind} onDismiss={() => setNotice(null)}>{notice.text}</Notice>}
      <form onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <FormTable>
          <SettingRow label="Site Title" htmlFor="blogname">
            <input id="blogname" className="regular-text" value={v.blogname} onChange={(e) => set({ blogname: e.target.value })} />
          </SettingRow>
          <SettingRow label="Tagline" htmlFor="blogdescription" description="In a few words, explain what this site is about.">
            <input id="blogdescription" className="regular-text" value={v.blogdescription} onChange={(e) => set({ blogdescription: e.target.value })} />
          </SettingRow>
          <SettingRow label="Logo" description="Twenty Twenty-Five’s default header shows the site title, not the logo; the logo appears where a Site Logo block is used.">
            <MediaThumb id={v.site_logo}>{(a) => (
              <ImageField src={a ? uploadUrl(a.medium_file ?? a.file) : undefined} emptyText="No logo selected"
                selectLabel="Select logo" changeLabel="Change logo" removeLabel="Remove"
                onPick={() => setPicker("logo")} onRemove={() => set({ site_logo: 0 })} />
            )}</MediaThumb>
          </SettingRow>
          <SettingRow label="Site Icon" description="The Site Icon is what you see in browser tabs, bookmark bars, and on phones’ home screens. Use a square image, at least 512 by 512 pixels.">
            <MediaThumb id={v.site_icon}>{(a) => (
              <ImageField src={a ? uploadUrl(a.thumb_file ?? a.file) : undefined} emptyText="No Site Icon" iconPreview title={v.blogname}
                selectLabel="Choose a Site Icon" changeLabel="Change Site Icon" removeLabel="Remove Site Icon"
                onPick={() => setPicker("icon")} onRemove={() => set({ site_icon: 0 })} />
            )}</MediaThumb>
          </SettingRow>
        </FormTable>
        <p className="submit"><button type="submit" className="button button-primary" disabled={busy}>Save Changes</button></p>
      </form>
      {picker && (
        <MediaPicker me={me} mode={picker} onClose={() => setPicker(null)} onChoose={async (a) => {
          const id = Number(a.id);
          if (picker === "icon" && a.width && a.height && a.width !== a.height) {
            return "The Site Icon must be a square image. Choose or upload a square image, at least 512 by 512 pixels.";
          }
          set(picker === "logo" ? { site_logo: id } : { site_icon: id });
          return null;
        }} />
      )}
    </div>
  );
});
