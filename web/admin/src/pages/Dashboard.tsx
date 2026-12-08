// Dashboard: At a Glance and Quick Draft (chunk 01); Activity, Your Recent Drafts, Welcome and
// the boxes' hide / collapse / order preferences (chunk 10, agents/chunks/10-dashboard/notes/).
import { useEffect, useState, type DragEvent, type ReactNode } from "react";
import { Link } from "react-router";
import { observer, useCollection, useCount, useWindow } from "@vantage-ui/client/react";
import { useDb } from "../db";
import { refresh, runAction } from "../lib/run";
import { useSettings } from "../lib/settings";
import { siteNow } from "../lib/wpdate";
import { can, type Me } from "../auth";
import { Notice } from "../components/Notice";
import { ScreenOptions } from "../components/ScreenOptions";
import type { CommentOp } from "../components/CommentRows";
import { moderate, reply } from "./CommentList";
import {
  BOXES, COLUMNS, dropTarget, moveTarget, placedBoxes, storedOrder, type Column, type DashboardPrefs, type MoveTarget, type Order,
} from "../lib/dashboardLayout";
import {
  ActivityView, DashboardBox, RecentDrafts, WelcomePanel, type ActivityComment, type ActivityPost, type CommentCounts, type DraftItem,
} from "./dashboard/Widgets";

export interface GlanceData {
  published_posts: number | null; published_pages: number | null;
  approved_comments: number | null; moderated_comments: number | null; blog_public: string | null;
}

export function AtAGlance({ g }: { g: GlanceData | undefined }) {
  if (!g) return <p>Loading…</p>;
  const n = (v: number | null) => v ?? 0;
  const posts = n(g.published_posts), pages = n(g.published_pages), comments = n(g.approved_comments), mod = n(g.moderated_comments);
  return (
    <div className="main">
      <ul>
        <li className="post-count"><Link to="/posts?post_status=publish"><span className="glance-icon" aria-hidden>✎</span> {posts} {posts === 1 ? "Published post" : "Published posts"}</Link></li>
        <li className="page-count"><Link to="/pages?post_status=publish"><span className="glance-icon" aria-hidden>▤</span> {pages} {pages === 1 ? "Published page" : "Published pages"}</Link></li>
        <li className="comment-count"><Link to="/comments"><span className="glance-icon" aria-hidden>✉</span> {comments} {comments === 1 ? "Comment" : "Comments"}</Link></li>
        {mod > 0 && <li className="comment-mod-count"><Link to="/comments?comment_status=moderated"><span className="glance-icon" aria-hidden>✉</span> {mod} {mod === 1 ? "Comment in moderation" : "Comments in moderation"}</Link></li>}
      </ul>
      {g.blog_public === "0" && <p className="search-engines-info"><Link to="/settings/reading">Search engines discouraged</Link></p>}
    </div>
  );
}

export function QuickDraftForm({ onSave }: { onSave: (title: string, content: string) => Promise<string | null> }) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form name="post" className="initial-form" onSubmit={async (e) => {
      e.preventDefault();
      setBusy(true);
      const err = await onSave(title, content);
      setBusy(false);
      if (err) setMsg({ ok: false, text: err });
      else { setMsg({ ok: true, text: "Draft created successfully." }); setTitle(""); setContent(""); }
    }}>
      {msg && <div className={`notice ${msg.ok ? "notice-success" : "notice-error"} inline`}><p role={msg.ok ? "status" : "alert"}>{msg.text}</p></div>}
      <div className="input-text-wrap" id="title-wrap">
        <label htmlFor="quick-draft-title">Title</label>
        <input type="text" id="quick-draft-title" autoComplete="off" value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="textarea-wrap" id="description-wrap">
        <label htmlFor="quick-draft-content">Content</label>
        <textarea id="quick-draft-content" className="mceEditor" rows={3} cols={15} autoComplete="off" placeholder="What’s on your mind?"
          value={content} onChange={(e) => setContent(e.target.value)} />
      </div>
      <p className="submit">
        <button type="submit" className="button button-primary" disabled={busy}>Save Draft</button>
      </p>
    </form>
  );
}

// --- chunk 10: the Activity widget, Recent Drafts, Welcome, and the boxes' places ---------------

const RecentDraftsLive = observer(({ me }: { me: Me }) => {
  const db = useDb();
  const page = useWindow(db.posts.where({ post_status: "draft", post_author: me.userId }).sort("post_modified", "desc"), 0, 4);
  return <RecentDrafts drafts={page.items.filter(Boolean) as unknown as DraftItem[]} />;
});

const ActivityLive = observer(({ me }: { me: Me }) => {
  const db = useDb();
  const settings = useSettings();
  const site = useCollection(db.site.where({})).items[0];
  const future = useWindow(db.posts.where({ post_status: "future" }).sort("post_date", "asc"), 0, 5).items.filter(Boolean) as unknown as ActivityPost[];
  const recent = useWindow(db.posts.where({ post_status: "publish" }).sort("post_date", "desc"), 0, 5).items.filter(Boolean) as unknown as ActivityPost[];
  const live = useWindow(db.comments.where({ comment_approved: { in: ["0", "1"] } }).sort("comment_date_gmt", "desc"), 0, 5).items.filter(Boolean) as unknown as ActivityComment[];
  const counts: CommentCounts = {
    all: useCount(db.comments.where({ comment_approved: { in: ["0", "1"] } })).count,
    mine: useCount(db.comments.where({ comment_approved: { in: ["0", "1"] }, user_id: me.userId })).count,
    pending: useCount(db.comments.where({ comment_approved: "0" })).count,
    approved: useCount(db.comments.where({ comment_approved: "1" })).count,
    spam: useCount(db.comments.where({ comment_approved: "spam" })).count,
    trash: useCount(db.comments.where({ comment_approved: "trash" })).count,
  };
  // Trashed / spammed comments stay in place as "… Undo" rows until the page is left.
  const [removed, setRemoved] = useState<Record<string, { c: ActivityComment; text: string }>>({});
  const shown = [...live.filter((c) => !removed[c.id]), ...Object.values(removed).map((r) => r.c)]
    .sort((a, b) => ((b as { comment_date_gmt?: string }).comment_date_gmt ?? b.comment_date ?? "").localeCompare((a as { comment_date_gmt?: string }).comment_date_gmt ?? a.comment_date ?? ""));
  const undo = Object.fromEntries(Object.entries(removed).map(([k, v]) => [k, v.text]));

  async function act(c: ActivityComment, op: CommentOp) {
    const r = await moderate(db, op, [c.id]);
    if (!r.ok) { window.alert(r.message); return; }
    const who = c.comment_author || "Anonymous";
    if (op === "trash") setRemoved({ ...removed, [c.id]: { c: { ...c, comment_approved: "trash" }, text: `Comment by ${who} moved to the Trash.` } });
    else if (op === "spam") setRemoved({ ...removed, [c.id]: { c: { ...c, comment_approved: "spam" }, text: `Comment by ${who} marked as spam.` } });
    else if (op === "restore" || op === "unspam") { const next = { ...removed }; delete next[c.id]; setRemoved(next); }
    await refresh(db);
  }

  return (
    <ActivityView future={future} recent={recent} comments={shown} counts={counts}
      now={siteNow(site?.offset_minutes)} timeFormat={site?.time_format || "g:i a"} siteUrl={settings.siteUrl}
      undo={undo} onAction={(c, op) => void act(c, op)}
      onReply={(c, content) => reply(db, c, c.comment_post_ID ?? 0, content)} />
  );
});

const SCREEN_TEXT = "Some screen elements can be shown or hidden by using the checkboxes. Expand or collapse the elements by clicking on their headings, and arrange them by dragging their headings or by clicking on the up and down arrows.";

export const Dashboard = observer(({ me }: { me: Me }) => {
  const db = useDb();
  const g = useCollection(db.glance.where({})).items[0];
  const site = useCollection(db.site.where({})).items[0];
  const isAdmin = can(me, "edit_theme_options");
  const [prefs, setPrefs] = useState<DashboardPrefs | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void runAction<DashboardPrefs>(db, "dashboard_prefs_get").then((r) => { if (live && r.ok) setPrefs(r.value); });
    return () => { live = false; };
  }, [db]);

  async function write(name: "dashboard_box_toggle" | "dashboard_box_collapse" | "dashboard_box_move" | "welcome_panel_set", args: object, optimistic?: DashboardPrefs) {
    setError(null);
    const before = prefs;
    if (optimistic) setPrefs(optimistic);
    const r = await runAction<DashboardPrefs>(db, name, args);
    if (r.ok) setPrefs(r.value);
    else { setError(r.message); setPrefs(before); }
  }

  const hidden = (prefs?.hidden ?? "").split(",").filter(Boolean);
  const closed = (prefs?.closed ?? "").split(",").filter(Boolean);
  const order = storedOrder(prefs, isAdmin);
  const placed = placedBoxes(order);
  const visible: Order = { normal: [], side: [], column3: [], column4: [] };
  for (const c of COLUMNS) visible[c] = placed[c].filter((id) => !hidden.includes(id));
  const showWelcome = isAdmin && prefs?.welcome === 1;
  const toggles = [...BOXES.map((b) => ({ id: b.id, label: b.label })), ...(isAdmin ? [{ id: "welcome-panel", label: "Welcome" }] : [])];
  const soValue = { perPage: 0, hidden: [...hidden, ...(isAdmin && prefs?.welcome !== 1 ? ["welcome-panel"] : [])], mode: "", layout: 0 };

  const move = (box: string, t: MoveTarget | null) => t && void write("dashboard_box_move", { box, column: t.column, position: t.position });
  const content: Record<string, ReactNode> = {
    dashboard_right_now: <AtAGlance g={g} />,
    dashboard_activity: <ActivityLive me={me} />,
    dashboard_quick_press: (
      <>
        <QuickDraftForm onSave={async (post_title, content) => {
          const r = await runAction(db, "quick_draft", { post_title, content });
          if (!r.ok) return r.message;
          await refresh(db);
          return null;
        }} />
        <RecentDraftsLive me={me} />
      </>
    ),
  };
  const label = (id: string) => BOXES.find((b) => b.id === id)?.label ?? id;
  const onDrop = (column: Column, before: string | null) => (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const box = dragging ?? e.dataTransfer.getData("text/plain");
    setDragging(null);
    if (box) move(box, dropTarget(order, box, column, before));
  };
  // Columns 3 and 4 show when they hold a box, or as drop areas while dragging.
  const cols = COLUMNS.filter((c, i) => i < 2 || visible[c].length > 0 || dragging);

  return (
    <div className="wrap">
      <ScreenOptions togglesTitle="Screen elements" toggles={toggles} value={soValue} error={error}
        intro={SCREEN_TEXT}
        onToggle={(next) => {
          if (!prefs) return;
          const nowHidden = new Set(next);
          const welcomeWanted = !nowHidden.has("welcome-panel");
          if (isAdmin && welcomeWanted !== (prefs.welcome === 1)) { void write("welcome_panel_set", { visible: welcomeWanted }, { ...prefs, welcome: welcomeWanted ? 1 : 0 }); return; }
          for (const b of BOXES) {
            const was = hidden.includes(b.id), is = nowHidden.has(b.id);
            if (was !== is) {
              const list = is ? [...hidden, b.id] : hidden.filter((x) => x !== b.id);
              void write("dashboard_box_toggle", { box: b.id, hidden: is }, { ...prefs, hidden: list.join(",") });
              return;
            }
          }
        }}
        onApply={() => undefined} />
      <h1>Dashboard</h1>
      {error && <Notice kind="error" onDismiss={() => setError(null)}>{error}</Notice>}
      {showWelcome && prefs && (
        <WelcomePanel siteTitle={site?.blogname ?? ""} onDismiss={() => void write("welcome_panel_set", { visible: false }, { ...prefs, welcome: 0 })} />
      )}
      <div id="dashboard-widgets-wrap">
        <div id="dashboard-widgets" className={`metabox-holder dash-columns-${cols.length}${dragging ? "is-dragging" : ""}`}>
          {cols.map((c) => (
            <div key={c} id={`dashboard-column-${COLUMNS.indexOf(c) + 1}`} data-column={c} className="postbox-container dashboard-col"
              onDragOver={(e) => e.preventDefault()} onDrop={onDrop(c, null)}>
              <div className={`meta-box-sortables ${visible[c].length === 0 ? "empty-container" : ""}`} data-emptystring="Drag boxes here">
                {visible[c].map((id) => (
                  <DashboardBox key={id} id={id} title={label(id)} closed={closed.includes(id)}
                    onToggle={() => prefs && void write("dashboard_box_collapse", { box: id, closed: !closed.includes(id) },
                      { ...prefs, closed: (closed.includes(id) ? closed.filter((x) => x !== id) : [...closed, id]).join(",") })}
                    onUp={moveTarget(order, visible, id, "up") ? () => move(id, moveTarget(order, visible, id, "up")) : undefined}
                    onDown={moveTarget(order, visible, id, "down") ? () => move(id, moveTarget(order, visible, id, "down")) : undefined}
                    onDragStart={(e) => { e.dataTransfer.setData("text/plain", id); setDragging(id); }}
                    onDropBefore={onDrop(c, id)}>
                    {content[id]}
                  </DashboardBox>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});
