// /gallery sections for chunk 08 (revisions, autosave, locks) and chunk 10 (dashboard widgets):
// every component with sample data in each state. Nothing here talks to the API.
import { useState, type ReactNode } from "react";
import { Postbox } from "../components/Postbox";
import { Notice } from "../components/Notice";
import { CompareView, RevisionsBoxList, RevisionsLine, type CompareEntry, type RevisionItem } from "../components/Revisions";
import { LockedInfo, PostLockedDialog, TakenOverDialog } from "../components/LockDialogs";
import { ActivityView, DashboardBox, RecentDrafts, WelcomePanel, type ActivityComment, type ActivityPost, type CommentCounts } from "./dashboard/Widgets";

const NOW = Date.parse("2026-12-08T10:00:00Z");
const rev = (id: number, min: number, title: string, content: string, extra: Partial<RevisionItem> = {}): RevisionItem => {
  const t = new Date(NOW - min * 60_000).toISOString().replace("T", " ").slice(0, 19);
  return { id: String(id), post_author: 1, author_name: "demo", post_title: title, post_content: content, post_excerpt: "",
    post_date: t, post_modified: t, post_modified_gmt: t, is_autosave: 0, is_current: 0, ...extra };
};
const REVS: RevisionItem[] = [
  rev(44, 60 * 26, "Our new office", "We moved.\nThe kitchen is small."),
  rev(45, 90, "Our new office is open", "We moved to a bigger place.\nThe kitchen is small.\nCome and visit.", { author_name: "Maria Lopez", post_author: 2 }),
  rev(55, 3, "Our new office is open", "We moved to a much bigger place.\nThe kitchen is big.\nCome and visit.", { is_current: 1 }),
  rev(82, 1, "Our new office is open!", "We moved to a much bigger place.\nThe kitchen is big.\nCome and visit us on Friday.", { is_autosave: 1 }),
];
const LONG = rev(90, 2, "", `${"A very long paragraph that keeps going and going without a break, ".repeat(12)}\n<p>Some <strong>HTML</strong> shown as text</p>`);

const FUTURE: ActivityPost[] = [{ id: "70", post_title: "Coming soon: spring timetable", post_date: "2026-12-12 16:46:00" }];
const RECENT: ActivityPost[] = [
  { id: "71", post_title: "Test 01: Scheduled", post_date: "2027-03-05 09:30:00" },
  { id: "72", post_title: "test05 reassigned post", post_date: "2026-12-08 02:56:00" },
  { id: "73", post_title: "", post_date: "2026-12-09 08:00:00" },
  { id: "74", post_title: "Our new office is open", post_date: "2026-11-20 14:05:00" },
];
const C = (id: string, extra: Partial<ActivityComment>): ActivityComment => ({
  id, comment_post_ID: 67, comment_author: "Jane Doe", comment_author_email: "jane@example.com", comment_author_url: "",
  comment_author_IP: "", comment_date: "2026-12-08 02:58:00", comment_content: "Lovely post. <b>Thanks</b> for sharing!\nSee you.",
  comment_approved: "1", comment_type: "comment", comment_parent: 0, parent_author: "", post_title: "Test 04: Post with comments",
  post_status: "publish", post_comment_count: 3, post_pending: 1, ...extra,
});
const COMMENTS: ActivityComment[] = [
  C("48", { comment_approved: "0" }),
  C("47", { comment_type: "pingback", comment_author: "Another blog", comment_approved: "0", comment_content: "[…] linked here […]" }),
  C("46", { comment_author: "Sam", comment_author_url: "https://example.com", comment_content: "word ".repeat(40) }),
  C("45", { post_has_password: 1 }),
];
const COUNTS: CommentCounts = { all: 41, mine: 6, pending: 8, approved: 33, spam: 5, trash: 0 };
const DRAFTS = [
  { id: "27", post_title: "Test 01: Publish me", post_date: "2026-12-08 02:50:00", content_preview: "Hello" },
  { id: "28", post_title: "Draft: conference notes", post_date: "2026-12-04 10:00:00", content_preview: "There is a lot more to say, but that will have to wait for another day." },
  { id: "29", post_title: "", post_date: "2026-12-01 10:00:00", content_preview: "" },
  { id: "30", post_title: "Fourth", post_date: "2026-11-01 10:00:00", content_preview: "x" },
];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section className="gallery-section" id={id}><h2>{title}</h2><div className="gallery-cases">{children}</div></section>;
}
function Case({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return <div className={`gallery-case ${wide ? "wide" : ""}`}><h3>{label}</h3>{children}</div>;
}

export const REVISION_DASHBOARD_SECTIONS = ["revisions-box", "compare", "editor-notices", "locks", "activity", "recent-drafts", "welcome", "dashboard-box"];

function CompareCase({ entries, start, two = false }: { entries: CompareEntry[]; start: number; two?: boolean }) {
  const [to, setTo] = useState(start);
  const [from, setFrom] = useState(start - 1);
  const [compareTwo, setCompareTwo] = useState(two);
  const [out, setOut] = useState("");
  const t = entries[to];
  return (
    <>
      <CompareView entries={entries} fromIndex={from} toIndex={to} compareTwo={compareTwo} nowMs={NOW}
        onCompareTwo={setCompareTwo} onChange={(f, x) => { setFrom(f); setTo(x); }}
        restore={{ label: t?.is_autosave ? "Restore This Autosave" : "Restore This Revision", disabled: Boolean(t?.is_current || t?.isPost), onClick: () => setOut(`restore ${t?.id}`) }} />
      {out && <p className="gallery-out">{out}</p>}
    </>
  );
}

export function GalleryRevisionsDashboard() {
  const [overlay, setOverlay] = useState<"" | "locked" | "taken" | "saving">("");
  const [closed, setClosed] = useState(false);
  const [out, setOut] = useState("");
  return (
    <>
      <Section id="revisions-box" title="Revisions box and Publish box line (08)">
        <Case label="Publish box line"><Postbox id="g-rev-line" title="Publish"><RevisionsLine count={4} latestId="82" /></Postbox></Case>
        <Case label="Revisions box (newest first, autosave marked)"><Postbox id="g-revisionsdiv" title="Revisions"><RevisionsBoxList items={REVS} nowMs={NOW} /></Postbox></Case>
        <Case label="Deleted author"><Postbox id="g-revisionsdiv2" title="Revisions"><RevisionsBoxList items={[rev(1, 400, "x", "y", { author_name: "" }), rev(2, 5, "x", "z")]} nowMs={NOW} /></Postbox></Case>
      </Section>

      <Section id="compare" title="Compare Revisions (08)">
        <Case label="Latest (autosave) against the current revision" wide><CompareCase entries={REVS} start={3} /></Case>
        <Case label="First revision: everything added" wide><CompareCase entries={REVS} start={0} /></Case>
        <Case label="Compare any two revisions" wide><CompareCase entries={REVS} start={2} two /></Case>
        <Case label="One revision plus the post as current; empty title; long text shown as source" wide>
          <CompareCase entries={[LONG, { ...LONG, id: "post-1", isPost: true, is_current: 1, post_title: "Now titled", post_content: `${LONG.post_content}\nOne more line.` }]} start={1} />
        </Case>
      </Section>

      <Section id="editor-notices" title="Editor notices and autosave status (08)">
        <Case label="Newer autosave"><Notice kind="warning">There is an autosave of this post that is more recent than the version below. <a href="#compare">View the autosave</a></Notice></Case>
        <Case label="Browser backup">
          <Notice kind="warning" onDismiss={() => setOut("backup dismissed")}>The backup of this post in your browser is different from the version below.{" "}
            <button type="button" className="linkbutton" onClick={() => setOut("backup restored")}>Restore the backup</button>
            <span className="help">This will replace the current editor content with the last backup version. You can use undo and redo in the editor to get the old content back or to return to the restored version.</span>
          </Notice>
        </Case>
        <Case label="Status line">
          <table id="post-status-info"><tbody><tr><td id="wp-word-count">Word count: <span className="word-count">12</span></td>
            <td className="autosave-info"><span className="autosave-message">Draft saved at 3:04:12 pm.</span> <span id="last-edit">Last edited by demo on December 8, 2026 at 2:54 am</span></td></tr></tbody></table>
        </Case>
        <Case label="Restored"><Notice kind="success">Post restored to revision from December 8, 2026 @ 02:53:25.</Notice></Case>
        {out && <p className="gallery-out">{out}</p>}
      </Section>

      <Section id="locks" title="Edit locks (08)">
        <Case label="Dialogs">
          <p>
            <button type="button" className="button" onClick={() => setOverlay("locked")}>Show “currently editing”</button>{" "}
            <button type="button" className="button" onClick={() => setOverlay("saving")}>Show “taken over” (saving)</button>{" "}
            <button type="button" className="button" onClick={() => setOverlay("taken")}>Show “taken over” (saved)</button>
          </p>
          {overlay === "locked" && <PostLockedDialog name="Maria Lopez" noun="post" backLabel="All Posts" onBack={() => setOverlay("")} onPreview={() => setOut("preview")} onTakeOver={() => setOverlay("")} />}
          {(overlay === "taken" || overlay === "saving") && <TakenOverDialog name="demo" saving={overlay === "saving"} backLabel="All Posts" onBack={() => setOverlay("")} />}
        </Case>
        <Case label="List row line"><table className="wp-list-table widefat"><tbody><tr className="wp-locked"><th className="check-column"><span className="locked-indicator">🔒</span></th>
          <td className="column-title"><strong><a href="#locks">Our new office is open</a></strong><LockedInfo name="Maria Lopez" /></td></tr></tbody></table></Case>
      </Section>

      <Section id="activity" title="Activity (10)">
        <Case label="All three sections" wide>
          <Postbox id="g-activity" title="Activity">
            <ActivityView future={FUTURE} recent={RECENT} comments={COMMENTS} counts={COUNTS} now="2026-12-08 10:00:00" timeFormat="g:i a" siteUrl="http://localhost:5173"
              undo={{}} onAction={(c, op) => setOut(`${op} ${c.id}`)} onReply={async () => null} />
          </Postbox>
        </Case>
        <Case label="Undo row; counts loading">
          <Postbox id="g-activity2" title="Activity">
            <ActivityView future={[]} recent={RECENT.slice(0, 1)} comments={COMMENTS.slice(0, 2)} counts={{ all: null, mine: null, pending: null, approved: null, spam: null, trash: null }}
              now="2026-12-08 10:00:00" timeFormat="g:i a" siteUrl="" undo={{ "48": "Comment by Jane Doe moved to the Trash." }}
              onAction={(c, op) => setOut(`${op} ${c.id}`)} onReply={async () => "Error: please type your comment text."} />
          </Postbox>
        </Case>
        <Case label="Empty"><Postbox id="g-activity3" title="Activity"><ActivityView future={[]} recent={[]} comments={[]} counts={COUNTS} now="2026-12-08 10:00:00" timeFormat="g:i a" siteUrl="" undo={{}} onAction={() => undefined} onReply={async () => null} /></Postbox></Case>
      </Section>

      <Section id="recent-drafts" title="Your Recent Drafts (10)">
        <Case label="More than three (View all drafts)"><div id="dashboard_quick_press"><RecentDrafts drafts={DRAFTS} /></div></Case>
        <Case label="Two"><div id="dashboard_quick_press"><RecentDrafts drafts={DRAFTS.slice(0, 2)} /></div></Case>
        <Case label="None (nothing shown)"><div id="dashboard_quick_press"><RecentDrafts drafts={[]} /></div></Case>
      </Section>

      <Section id="welcome" title="Welcome panel (10)">
        <Case label="Panel" wide><WelcomePanel siteTitle="Press demo" onDismiss={() => setOut("welcome dismissed")} /></Case>
      </Section>

      <Section id="dashboard-box" title="Dashboard box (10)">
        <Case label="Movable, collapsible">
          <DashboardBox id="g-box" title="At a Glance" closed={closed} onToggle={() => setClosed(!closed)} onUp={() => setOut("up")} onDown={() => setOut("down")}>
            <p>Box content.</p>
          </DashboardBox>
        </Case>
        <Case label="Top of the first column (no Move up)">
          <DashboardBox id="g-box2" title="Activity" closed={false} onToggle={() => undefined} onDown={() => setOut("down")}><p>Box content.</p></DashboardBox>
        </Case>
      </Section>
    </>
  );
}
