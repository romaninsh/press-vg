// The seven Settings screens (/settings/general … /settings/privacy), each one form over the
// `settings` entity and one save action (chunk 06). The form keeps what was typed when a save
// is refused; "Settings saved." otherwise.
// Specs: agents/chunks/06-settings/notes/settings-*.md.
import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { observer, useCollection, useWindow } from "@vantage-ui/client/react";
import { uploadUrl, type MediaItem } from "../../lib/media";
import { MediaPicker } from "../../components/MediaPicker";
import { useDb } from "../../db";
import { can, type Me } from "../../auth";
import { refresh, runAction, type Db } from "../../lib/run";
import { decodeEntities } from "../../lib/users";
import { treeOrder } from "../../lib/wp";
import {
  Checkbox, FormatRadios, FormTable, PermalinkChoices, PERMALINK_PRESETS, SettingRow, SettingsForm, TimezoneSelect, timezoneValue,
  type SettingsNotice,
} from "../../components/SettingsForm";
import { CannotAccess } from "../CannotAccess";

type Row = Record<string, string | number | null>;
const str = (r: Row | undefined, k: string) => (r?.[k] == null ? "" : String(r[k]));

/** The settings row, a local copy to edit, and the save. */
function useSettingsForm<T>(toForm: (r: Row) => T) {
  const db = useDb();
  const { items, error } = useCollection(db.settings.where({}));
  const row = items[0] as unknown as Row | undefined;
  const [v, setV] = useState<T | null>(null);
  const [notice, setNotice] = useState<SettingsNotice | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (row && v === null) setV(toForm(row)); }, [row, v, toForm]);
  async function save(action: Parameters<typeof runAction>[1], args: object, ok: ReactNode = "Settings saved.") {
    setBusy(true);
    const r = await runAction<Record<string, unknown>>(db, action, args);
    setBusy(false);
    if (!r.ok) { setNotice({ kind: "error", text: r.message }); return null; }
    await refresh(db);
    setNotice({ kind: "success", text: ok });
    return r.value;
  }
  return { db, row, v, setV, notice, setNotice, busy, save, error };
}

const Loading = ({ title, error }: { title: string; error?: unknown }) =>
  <div className="wrap"><h1>{title}</h1><p>{error ? String(error) : "Loading…"}</p></div>;

// ---------------------------------------------------------------- General

interface General {
  blogname: string; blogdescription: string; siteurl: string; home: string; admin_email: string;
  users_can_register: boolean; default_role: string; timezone: string; date_format: string; time_format: string; start_of_week: string;
}
const toGeneral = (r: Row): General => ({
  blogname: decodeEntities(str(r, "blogname")), blogdescription: decodeEntities(str(r, "blogdescription")),
  siteurl: str(r, "siteurl"), home: str(r, "home"), admin_email: str(r, "admin_email"),
  users_can_register: str(r, "users_can_register") === "1", default_role: str(r, "default_role") || "subscriber",
  timezone: timezoneValue(str(r, "timezone_string"), str(r, "gmt_offset")),
  date_format: str(r, "date_format"), time_format: str(r, "time_format"), start_of_week: str(r, "start_of_week") || "1",
});
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Site Icon (chunk 03): the image, "Change Site Icon" / "Choose a Site Icon", "Remove Site Icon".
 *  Saved at once (settings_site_icon_save), like the featured image box. */
const SiteIcon = observer(({ me, iconId, onSaved }: { me: Me; iconId: number; onSaved: (text: string) => void }) => {
  const db = useDb();
  const win = useWindow(db.media.where({ ID: iconId || -1 }), 0, 1);
  const a = win.items[0] as MediaItem | undefined;
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function save(id: number): Promise<string | null> {
    const r = await runAction(db, "settings_site_icon_save", { attachment_id: id });
    if (!r.ok) return r.message;
    await refresh(db);
    onSaved(id ? "Site Icon updated." : "Site Icon removed.");
    return null;
  }
  return (
    <div className="site-icon-section">
      {iconId > 0 && a && (
        <div className="site-icon-preview">
          <img className="app-icon-preview" src={uploadUrl(a.thumb_file ?? a.file)} alt="App icon preview" width={64} height={64} />
          <img className="browser-icon-preview" src={uploadUrl(a.thumb_file ?? a.file)} alt="Browser icon preview" width={16} height={16} />
        </div>
      )}
      <p>
        {can(me, "upload_files") && (
          <button type="button" className="button" id="choose-from-library-button" onClick={() => setOpen(true)}>
            {iconId ? "Change Site Icon" : "Choose a Site Icon"}
          </button>
        )}{" "}
        {iconId > 0 && (
          <button type="button" className="button button-secondary reset remove-site-icon"
            onClick={() => void save(0).then((m) => setError(m))}>Remove Site Icon</button>
        )}
      </p>
      {error && <p className="error" role="alert">{error}</p>}
      {open && <MediaPicker me={me} mode="icon" onClose={() => setOpen(false)} onChoose={(x) => save(Number(x.id))} />}
    </div>
  );
});

export const SettingsGeneral = observer(({ me }: { me: Me }) => {
  const f = useSettingsForm(toGeneral);
  const zones = useCollection(f.db.timezones.where({}).sort("name", "asc")).items.map((z) => z.id);
  const roles = useCollection(f.db.roles.where({}).sort("position", "asc")).items;
  if (!can(me, "manage_options")) return <CannotAccess />;
  if (!f.v || !f.row) return <Loading title="General Settings" error={f.error} />;
  const v = f.v;
  const set = (patch: Partial<General>) => f.setV({ ...v, ...patch });
  const zoneList = zones.length ? zones : (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone") ?? [];
  const local = str(f.row, "local_now");
  return (
    <SettingsForm title="General Settings" notice={f.notice} onDismiss={() => f.setNotice(null)} busy={f.busy}
      onSubmit={() => void f.save("settings_general_save", { ...v, start_of_week: Number(v.start_of_week) })}>
      <FormTable>
        <SettingRow label="Site Title" htmlFor="blogname"><input id="blogname" className="regular-text" value={v.blogname} onChange={(e) => set({ blogname: e.target.value })} /></SettingRow>
        <SettingRow label="Tagline" htmlFor="blogdescription" description="In a few words, explain what this site is about. Example: “Just another WordPress site.”">
          <input id="blogdescription" className="regular-text" value={v.blogdescription} onChange={(e) => set({ blogdescription: e.target.value })} />
        </SettingRow>
        <SettingRow label="Site Icon" description="The Site Icon is what you see in browser tabs, bookmark bars, and within the WordPress mobile apps. It should be square and at least 512 by 512 pixels.">
          <SiteIcon me={me} iconId={Number(str(f.row, "site_icon")) || 0} onSaved={(text) => f.setNotice({ kind: "success", text })} />
        </SettingRow>
        <SettingRow label="WordPress Address (URL)" htmlFor="siteurl"><input id="siteurl" type="url" className="regular-text code" value={v.siteurl} onChange={(e) => set({ siteurl: e.target.value })} /></SettingRow>
        <SettingRow label="Site Address (URL)" htmlFor="home" description={<>Enter the same address here unless you want your site home page to be different from your WordPress installation directory. <strong>Changing these moves the site, the original WordPress included.</strong></>}>
          <input id="home" type="url" className="regular-text code" value={v.home} onChange={(e) => set({ home: e.target.value })} />
        </SettingRow>
        <SettingRow label="Administration Email Address" htmlFor="new_admin_email" description="This address is used for admin purposes. The change applies at once (this copy sends no confirmation e-mail).">
          <input id="new_admin_email" type="email" className="regular-text ltr" value={v.admin_email} onChange={(e) => set({ admin_email: e.target.value })} />
        </SettingRow>
        <SettingRow label="Membership" description="This copy has no registration screen; the setting is kept for WordPress.">
          <Checkbox id="users_can_register" checked={v.users_can_register} onChange={(c) => set({ users_can_register: c })}>Anyone can register</Checkbox>
        </SettingRow>
        <SettingRow label="New User Default Role" htmlFor="default_role">
          <select id="default_role" value={v.default_role} onChange={(e) => set({ default_role: e.target.value })}>
            {[...roles].reverse().filter((r) => r.id !== "administrator" && r.id !== "editor").map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </SettingRow>
        <SettingRow label="Timezone" htmlFor="timezone_string" description={<span id="timezone-description">Choose either a city in the same timezone as you or a UTC (Coordinated Universal Time) time offset.<br />
          Universal time is <code>{str(f.row, "utc_now")}</code>. Local time is <code>{local}</code>.</span>}>
          <TimezoneSelect zones={zoneList} value={v.timezone} onChange={(t) => set({ timezone: t })} />
        </SettingRow>
        <SettingRow label="Date Format"><FormatRadios name="Date Format" presets={["F j, Y", "Y-m-d", "m/d/Y", "d/m/Y", "d.m.Y"]} value={v.date_format} onChange={(d) => set({ date_format: d })} now={local} /></SettingRow>
        <SettingRow label="Time Format" description={<a href="https://wordpress.org/documentation/article/customize-date-and-time-format/" target="_blank" rel="noreferrer">Documentation on date and time formatting</a>}>
          <FormatRadios name="Time Format" presets={["g:i a", "g:i A", "H:i"]} value={v.time_format} onChange={(t) => set({ time_format: t })} now={local} />
        </SettingRow>
        <SettingRow label="Week Starts On" htmlFor="start_of_week">
          <select id="start_of_week" value={v.start_of_week} onChange={(e) => set({ start_of_week: e.target.value })}>
            {WEEKDAYS.map((d, i) => <option key={d} value={String(i)}>{d}</option>)}
          </select>
        </SettingRow>
      </FormTable>
    </SettingsForm>
  );
});

// ---------------------------------------------------------------- Writing

export const SettingsWriting = observer(({ me }: { me: Me }) => {
  const f = useSettingsForm((r) => ({ default_category: str(r, "default_category") }));
  const cats = useCollection(f.db.categories.where({})).items as unknown as { id: string; term_id: number; name: string; parent_id: number }[];
  if (!can(me, "manage_options")) return <CannotAccess />;
  if (!f.v) return <Loading title="Writing Settings" error={f.error} />;
  const v = f.v;
  const tree = treeOrder(cats, (c) => Number(c.parent_id ?? 0));
  return (
    <SettingsForm title="Writing Settings" notice={f.notice} onDismiss={() => f.setNotice(null)} busy={f.busy}
      onSubmit={() => void f.save("settings_writing_save", { default_category: Number(v.default_category) })}>
      <FormTable>
        <SettingRow label="Default Post Category" htmlFor="default_category">
          <select id="default_category" value={v.default_category} onChange={(e) => f.setV({ default_category: e.target.value })}>
            {tree.map(({ item, depth }) => <option key={item.id} value={String(item.term_id)}>{"   ".repeat(depth)}{decodeEntities(item.name)}</option>)}
          </select>
        </SettingRow>
      </FormTable>
    </SettingsForm>
  );
});

// ---------------------------------------------------------------- Reading

interface Reading { show_on_front: string; page_on_front: string; page_for_posts: string; posts_per_page: string; posts_per_rss: string; rss_use_excerpt: string; discourage: boolean }
const toReading = (r: Row): Reading => ({
  show_on_front: str(r, "show_on_front") || "posts", page_on_front: str(r, "page_on_front") || "0", page_for_posts: str(r, "page_for_posts") || "0",
  posts_per_page: str(r, "posts_per_page"), posts_per_rss: str(r, "posts_per_rss"), rss_use_excerpt: str(r, "rss_use_excerpt") || "0",
  discourage: str(r, "blog_public") === "0",
});

export const SettingsReading = observer(({ me }: { me: Me }) => {
  const f = useSettingsForm(toReading);
  const pages = useCollection(f.db.pages.where({ post_status: "publish" }).sort("tree_key", "asc")).items;
  if (!can(me, "manage_options")) return <CannotAccess />;
  if (!f.v || !f.row) return <Loading title="Reading Settings" error={f.error} />;
  const v = f.v;
  const set = (p: Partial<Reading>) => f.setV({ ...v, ...p });
  const privacy = str(f.row, "wp_page_for_privacy_policy");
  const stored = toReading(f.row);
  const samePages = stored.show_on_front === "page" && stored.page_on_front !== "0" && stored.page_on_front === stored.page_for_posts;
  const clash = privacy !== "0" && privacy !== "" && (stored.page_on_front === privacy || stored.page_for_posts === privacy);
  const pageSelect = (id: string, value: string, onChange: (x: string) => void) => (
    <select id={id} value={value} disabled={v.show_on_front !== "page"} onChange={(e) => onChange(e.target.value)}>
      <option value="0">— Select —</option>
      {pages.map((p) => <option key={p.id} value={p.id}>{"   ".repeat(p.depth ?? 0)}{decodeEntities(p.post_title) || "(no title)"}</option>)}
    </select>
  );
  return (
    <SettingsForm title="Reading Settings" notice={f.notice} onDismiss={() => f.setNotice(null)} busy={f.busy}
      onSubmit={() => void f.save("settings_reading_save", {
        show_on_front: v.show_on_front, page_on_front: Number(v.page_on_front), page_for_posts: Number(v.page_for_posts),
        posts_per_page: Number(v.posts_per_page), posts_per_rss: Number(v.posts_per_rss), rss_use_excerpt: Number(v.rss_use_excerpt),
        discourage_search: v.discourage,
      })}>
      <FormTable>
        {pages.length > 0 && (
          <SettingRow label="Your homepage displays">
            <fieldset>
              <label style={{ display: "block" }}><input type="radio" name="show_on_front" checked={v.show_on_front === "posts"} onChange={() => set({ show_on_front: "posts" })} /> Your latest posts</label>
              <label style={{ display: "block" }}><input type="radio" name="show_on_front" checked={v.show_on_front === "page"} onChange={() => set({ show_on_front: "page" })} /> A static page (select below)</label>
              <ul>
                <li><label htmlFor="page_on_front">Homepage: </label>{pageSelect("page_on_front", v.page_on_front, (x) => set({ page_on_front: x }))}</li>
                <li><label htmlFor="page_for_posts">Posts page: </label>{pageSelect("page_for_posts", v.page_for_posts, (x) => set({ page_for_posts: x }))}</li>
              </ul>
              {samePages && <div className="notice notice-warning inline"><p><strong>Warning:</strong> these pages should not be the same!</p></div>}
              {clash && <div className="notice notice-warning inline"><p><strong>Warning:</strong> these pages should not be the same as your Privacy Policy page!</p></div>}
            </fieldset>
          </SettingRow>
        )}
        <SettingRow label="Blog pages show at most" htmlFor="posts_per_page">
          <input id="posts_per_page" type="number" min={1} step={1} className="small-text" value={v.posts_per_page} onChange={(e) => set({ posts_per_page: e.target.value })} /> posts
        </SettingRow>
        <SettingRow label="Syndication feeds show the most recent" htmlFor="posts_per_rss">
          <input id="posts_per_rss" type="number" min={1} step={1} className="small-text" value={v.posts_per_rss} onChange={(e) => set({ posts_per_rss: e.target.value })} /> items
        </SettingRow>
        <SettingRow label="For each post in a feed, include">
          <fieldset>
            <label style={{ display: "block" }}><input type="radio" name="rss_use_excerpt" checked={v.rss_use_excerpt === "0"} onChange={() => set({ rss_use_excerpt: "0" })} /> Full text</label>
            <label style={{ display: "block" }}><input type="radio" name="rss_use_excerpt" checked={v.rss_use_excerpt === "1"} onChange={() => set({ rss_use_excerpt: "1" })} /> Excerpt</label>
          </fieldset>
        </SettingRow>
        <SettingRow label="Search engine visibility" description="It is up to search engines to honor this request.">
          <Checkbox id="blog_public" checked={v.discourage} onChange={(c) => set({ discourage: c })}>Discourage search engines from indexing this site</Checkbox>
        </SettingRow>
      </FormTable>
    </SettingsForm>
  );
});

// ---------------------------------------------------------------- Discussion

const DISCUSSION_BOOLS = ["default_pingback_flag", "require_name_email", "comment_registration", "close_comments_for_old_posts",
  "show_comments_cookies_opt_in", "thread_comments", "page_comments", "comments_notify", "moderation_notify", "comment_moderation",
  "comment_previously_approved", "show_avatars"] as const;
type Discussion = Record<string, string | boolean>;
const toDiscussion = (r: Row): Discussion => {
  const out: Discussion = {};
  for (const k of DISCUSSION_BOOLS) out[k] = str(r, k) === "1";
  out.ping_open = str(r, "default_ping_status") === "open";
  out.comments_open = str(r, "default_comment_status") === "open";
  for (const k of ["close_comments_days_old", "thread_comments_depth", "comments_per_page", "default_comments_page", "comment_order", "comment_max_links", "moderation_keys", "disallowed_keys"]) out[k] = str(r, k);
  return out;
};

export const SettingsDiscussion = observer(({ me }: { me: Me }) => {
  const f = useSettingsForm(toDiscussion);
  if (!can(me, "manage_options")) return <CannotAccess />;
  if (!f.v) return <Loading title="Discussion Settings" error={f.error} />;
  const v = f.v;
  const set = (k: string, x: string | boolean) => f.setV({ ...v, [k]: x });
  const cb = (k: string, label: ReactNode) => <Checkbox id={k} checked={!!v[k]} onChange={(c) => set(k, c)}>{label}</Checkbox>;
  const num = (k: string, label: string) => <input type="number" min={0} step={1} className="small-text" aria-label={label} value={String(v[k])} onChange={(e) => set(k, e.target.value)} />;
  const submit = () => {
    const args: Record<string, unknown> = {};
    for (const k of [...DISCUSSION_BOOLS, "ping_open", "comments_open"]) args[k] = !!v[k];
    for (const k of ["close_comments_days_old", "thread_comments_depth", "comments_per_page", "comment_max_links"]) args[k] = Number(v[k]);
    for (const k of ["default_comments_page", "comment_order", "moderation_keys", "disallowed_keys"]) args[k] = String(v[k]);
    void f.save("settings_discussion_save", args);
  };
  return (
    <SettingsForm title="Discussion Settings" notice={f.notice} onDismiss={() => f.setNotice(null)} busy={f.busy} onSubmit={submit}>
      <FormTable>
        <SettingRow label="Default post settings" description="Individual posts may override these settings. Changes here will only be applied to new posts.">
          {cb("default_pingback_flag", "Attempt to notify any blogs linked to from the post")}
          {cb("ping_open", "Allow link notifications from other blogs (pingbacks and trackbacks) on new posts")}
          {cb("comments_open", "Allow people to submit comments on new posts")}
        </SettingRow>
        <SettingRow label="Other comment settings">
          {cb("require_name_email", "Comment author must fill out name and email")}
          {cb("comment_registration", "Users must be registered and logged in to comment")}
          <label style={{ display: "block" }}><input type="checkbox" checked={!!v.close_comments_for_old_posts} onChange={(e) => set("close_comments_for_old_posts", e.target.checked)} /> Automatically close comments on posts older than {num("close_comments_days_old", "Days")} days</label>
          {cb("show_comments_cookies_opt_in", "Show comments cookies opt-in checkbox, allowing comment author cookies to be set")}
          <label style={{ display: "block" }}><input type="checkbox" checked={!!v.thread_comments} onChange={(e) => set("thread_comments", e.target.checked)} /> Enable threaded (nested) comments{" "}
            <select aria-label="Levels deep" value={String(v.thread_comments_depth)} onChange={(e) => set("thread_comments_depth", e.target.value)}>
              {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => <option key={n} value={String(n)}>{n}</option>)}
            </select> levels deep</label>
        </SettingRow>
        <SettingRow label="Comment Pagination">
          <label style={{ display: "block" }}><input type="checkbox" checked={!!v.page_comments} onChange={(e) => set("page_comments", e.target.checked)} /> Break comments into pages with {num("comments_per_page", "Top level comments per page")} top level comments per page and the{" "}
            <select aria-label="Page displayed by default" value={String(v.default_comments_page)} onChange={(e) => set("default_comments_page", e.target.value)}>
              <option value="newest">last</option><option value="oldest">first</option>
            </select> page displayed by default</label>
          <label style={{ display: "block" }}>Comments should be displayed with the{" "}
            <select aria-label="Comment order" value={String(v.comment_order)} onChange={(e) => set("comment_order", e.target.value)}>
              <option value="asc">older</option><option value="desc">newer</option>
            </select> comments at the top of each page</label>
        </SettingRow>
        <SettingRow label="Email me whenever" description="This copy sends no e-mail; the settings are kept for WordPress.">
          {cb("comments_notify", "Anyone posts a comment")}
          {cb("moderation_notify", "A comment is held for moderation")}
        </SettingRow>
        <SettingRow label="Before a comment appears">
          {cb("comment_moderation", "Comment must be manually approved")}
          {cb("comment_previously_approved", "Comment author must have a previously approved comment")}
        </SettingRow>
        <SettingRow label="Comment Moderation" htmlFor="moderation_keys" description="When a comment contains any of these words in its content, author name, URL, email, IP address, or browser’s user agent string, it will be held in the moderation queue. One word or IP address per line.">
          <p>Hold a comment in the queue if it contains {num("comment_max_links", "Number of links")} or more links.</p>
          <textarea id="moderation_keys" rows={6} className="large-text code" value={String(v.moderation_keys)} onChange={(e) => set("moderation_keys", e.target.value)} />
        </SettingRow>
        <SettingRow label="Disallowed Comment Keys" htmlFor="disallowed_keys" description="When a comment contains any of these words in its content, author name, URL, email, IP address, or browser’s user agent string, it will be put in the Trash. One word or IP address per line.">
          <textarea id="disallowed_keys" rows={6} className="large-text code" value={String(v.disallowed_keys)} onChange={(e) => set("disallowed_keys", e.target.value)} />
        </SettingRow>
        <SettingRow label="Avatar Display" description="Avatars are drawn as initials in this copy.">
          {cb("show_avatars", "Show Avatars")}
        </SettingRow>
      </FormTable>
    </SettingsForm>
  );
});

// ---------------------------------------------------------------- Media

const SIZES = ["thumbnail_size_w", "thumbnail_size_h", "medium_size_w", "medium_size_h", "large_size_w", "large_size_h"];
export const SettingsMedia = observer(({ me }: { me: Me }) => {
  const f = useSettingsForm((r) => {
    const out: Record<string, string | boolean> = { thumbnail_crop: str(r, "thumbnail_crop") === "1", uploads_use_yearmonth_folders: str(r, "uploads_use_yearmonth_folders") === "1" };
    for (const k of SIZES) out[k] = str(r, k);
    return out;
  });
  if (!can(me, "manage_options")) return <CannotAccess />;
  if (!f.v) return <Loading title="Media Settings" error={f.error} />;
  const v = f.v;
  const set = (k: string, x: string | boolean) => f.setV({ ...v, [k]: x });
  const size = (k: string, label: string) => (
    <><label htmlFor={k}>{label}</label> <input id={k} type="number" min={0} step={1} className="small-text" value={String(v[k])} onChange={(e) => set(k, e.target.value)} /> </>
  );
  const submit = () => {
    const args: Record<string, unknown> = { thumbnail_crop: !!v.thumbnail_crop, uploads_use_yearmonth_folders: !!v.uploads_use_yearmonth_folders };
    for (const k of SIZES) args[k] = Number(v[k]);
    void f.save("settings_media_save", args);
  };
  return (
    <SettingsForm title="Media Settings" notice={f.notice} onDismiss={() => f.setNotice(null)} busy={f.busy} onSubmit={submit}>
      <h2 className="title">Image sizes</h2>
      <p>The sizes listed below determine the maximum dimensions in pixels to use when adding an image to the Media Library.</p>
      <FormTable>
        <SettingRow label="Thumbnail size">{size("thumbnail_size_w", "Width")}<br />{size("thumbnail_size_h", "Height")}
          <Checkbox id="thumbnail_crop" checked={!!v.thumbnail_crop} onChange={(c) => set("thumbnail_crop", c)}>Crop thumbnail to exact dimensions (normally thumbnails are proportional)</Checkbox>
        </SettingRow>
        <SettingRow label="Medium size">{size("medium_size_w", "Max Width")}<br />{size("medium_size_h", "Max Height")}</SettingRow>
        <SettingRow label="Large size">{size("large_size_w", "Max Width")}<br />{size("large_size_h", "Max Height")}</SettingRow>
      </FormTable>
      <h2 className="title">Uploading Files</h2>
      <FormTable>
        <SettingRow label="">
          <Checkbox id="uploads_use_yearmonth_folders" checked={!!v.uploads_use_yearmonth_folders} onChange={(c) => set("uploads_use_yearmonth_folders", c)}>Organize my uploads into month- and year-based folders</Checkbox>
        </SettingRow>
      </FormTable>
    </SettingsForm>
  );
});

// ---------------------------------------------------------------- Permalinks

export const SettingsPermalinks = observer(({ me }: { me: Me }) => {
  const f = useSettingsForm((r) => {
    const s = str(r, "permalink_structure");
    return { selection: PERMALINK_PRESETS.some((p) => p.value === s) ? s : "custom", custom: s, category_base: str(r, "category_base"), tag_base: str(r, "tag_base") };
  });
  if (!can(me, "manage_options")) return <CannotAccess />;
  if (!f.v || !f.row) return <Loading title="Permalink Settings" error={f.error} />;
  const v = f.v;
  const home = str(f.row, "home");
  return (
    <SettingsForm title="Permalink Settings" notice={f.notice} onDismiss={() => f.setNotice(null)} busy={f.busy}
      onSubmit={() => void f.save("settings_permalink_save", { selection: v.selection, permalink_structure: v.custom, category_base: v.category_base, tag_base: v.tag_base }, "Permalink structure updated.")}>
      <p>WordPress offers you the ability to create a custom URL structure for your permalinks and archives. Custom URL structures can improve the aesthetics, usability, and forward-compatibility of your links.</p>
      <h2 className="title">Common Settings</h2>
      <PermalinkChoices home={home} today={str(f.row, "local_now")} selection={v.selection} custom={v.custom} onChange={(selection, custom) => f.setV({ ...v, selection, custom })} />
      <h2 className="title">Optional</h2>
      <p>If you like, you may enter custom structures for your category and tag URLs here. For example, using <code>topics</code> as your category base would make your category links like <code>{home}/topics/uncategorized/</code>. If you leave these blank the defaults will be used.</p>
      <FormTable>
        <SettingRow label="Category base" htmlFor="category_base"><input id="category_base" className="regular-text code" value={v.category_base} onChange={(e) => f.setV({ ...v, category_base: e.target.value })} /></SettingRow>
        <SettingRow label="Tag base" htmlFor="tag_base"><input id="tag_base" className="regular-text code" value={v.tag_base} onChange={(e) => f.setV({ ...v, tag_base: e.target.value })} /></SettingRow>
      </FormTable>
    </SettingsForm>
  );
});

// ---------------------------------------------------------------- Privacy

async function createPrivacyPage(db: Db) {
  return runAction<{ id: number }>(db, "settings_privacy_create_page", {});
}

export const SettingsPrivacy = observer(({ me }: { me: Me }) => {
  const navigate = useNavigate();
  const f = useSettingsForm((r) => ({ page_id: str(r, "wp_page_for_privacy_policy") || "0" }));
  const pages = useCollection(f.db.pages.where({ post_status: { in: ["publish", "draft"] } }).sort("tree_key", "asc")).items;
  if (!can(me, "manage_options")) return <CannotAccess />;
  if (!f.v || !f.row) return <Loading title="Privacy" error={f.error} />;
  const v = f.v;
  const stored = str(f.row, "wp_page_for_privacy_policy");
  const status = str(f.row, "privacy_page_status");
  const set = stored !== "" && stored !== "0";
  let state: ReactNode = null;
  if (set && status === "") state = <div className="notice notice-error inline"><p>The currently selected Privacy Policy page does not exist. Please create or select a new page.</p></div>;
  else if (set && status === "trash") state = <div className="notice notice-error inline"><p>The currently selected Privacy Policy page is in the Trash. Please create or select a new Privacy Policy page or <Link to="/pages?post_status=trash">restore the current page</Link>.</p></div>;
  else if (!set) state = <div className="notice notice-info inline"><p>No Privacy Policy page is currently set.</p></div>;

  async function create() {
    const r = await createPrivacyPage(f.db);
    if (!r.ok) { f.setNotice({ kind: "error", text: r.message }); return; }
    await refresh(f.db);
    navigate(`/pages/${r.value.id}/edit`);
  }
  async function usePage() {
    const r = await f.save("settings_privacy_set_page", { page_id: Number(v.page_id) }, "");
    if (r) f.setNotice({ kind: "success", text: String(r.message) });
  }

  return (
    <div className="wrap">
      <h1>Privacy</h1>
      {f.notice && <div className={`notice notice-${f.notice.kind === "error" ? "error" : "success"} is-dismissible`}><p>{f.notice.text}</p></div>}
      <h2>Privacy Settings</h2>
      <p>As a website owner, you may need to follow national or international privacy laws. A privacy policy page tells visitors what you collect and how you use it.</p>
      <p>If you already have a Privacy Policy page, please select it below. If not, please create one. After your Privacy Policy page is set, you should edit it.</p>
      {state}
      {set && status !== "" && status !== "trash" && (
        <p><Link to={`/pages/${stored}/edit`}>Edit</Link> or {status === "publish" ? "view" : "preview"} your Privacy Policy page content.</p>
      )}
      <FormTable>
        <SettingRow label="Create a new Privacy Policy page">
          <button type="button" className="button" onClick={() => void create()} disabled={f.busy}>Create</button>
        </SettingRow>
        <SettingRow label={set ? "Change your Privacy Policy page" : "Select a Privacy Policy page"} htmlFor="page_for_privacy_policy">
          {pages.length === 0 ? <span>There are no pages.</span> : (
            <form onSubmit={(e) => { e.preventDefault(); void usePage(); }}>
              <select id="page_for_privacy_policy" value={v.page_id} onChange={(e) => f.setV({ page_id: e.target.value })}>
                <option value="0">— Select —</option>
                {pages.map((p) => <option key={p.id} value={p.id}>{"   ".repeat(p.depth ?? 0)}{decodeEntities(p.post_title) || "(no title)"}</option>)}
              </select>{" "}
              <button type="submit" className="button button-primary" disabled={f.busy}>Use This Page</button>
            </form>
          )}
        </SettingRow>
      </FormTable>
    </div>
  );
});
