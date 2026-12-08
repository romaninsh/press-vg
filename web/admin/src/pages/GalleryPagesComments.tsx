// /gallery sections for chunks 02 (Pages) and 04 (Comments): every component with sample
// data in each state. Nothing here talks to the API.
import { useState, type ReactNode } from "react";
import { Postbox } from "../components/Postbox";
import { PageAttributesBox, type PageAttributesValue } from "../components/PageAttributes";
import { BulkEditRow, QuickEditRow } from "../components/QuickEdit";
import { CommentBubble, PendingCount } from "../components/CommentBubble";
import { CommentQuickEditRow, CommentRow, ReplyRow, type CommentItem } from "../components/CommentRows";
import { CommentsBoxView } from "../components/CommentsBox";
import { PostRow, pageTitles, type ListRow } from "./PostList";
import { parentCommentChoices } from "./CommentEdit";
import { DEFAULT_TEMPLATES, type PageOption } from "../lib/wp";

const PAGES: PageOption[] = [
  { id: "2", post_title: "Sample Page", depth: 0, tree_key: "a" },
  { id: "34", post_title: "About", depth: 0, tree_key: "b" },
  { id: "36", post_title: "History", depth: 1, tree_key: "b/a" },
  { id: "35", post_title: "Our team", depth: 1, tree_key: "b/b" },
  { id: "40", post_title: "Leadership with a long name that needs more room than the box has", depth: 2, tree_key: "b/b/a" },
  { id: "37", post_title: "Contact", depth: 0, tree_key: "c" },
];
const AUTHORS = [{ id: "1", label: "demo (demo)" }, { id: "2", label: "Maria Lopez (maria)" }];

const row = (r: Partial<ListRow> & { id: string }): ListRow => ({
  post_status: "publish", post_author: 1, author_name: "demo", post_date: "2026-12-08 02:37:03", post_modified: "2026-12-08 02:37:03",
  comment_count: 0, pending_comments: 0, post_parent: 0, depth: 0, page_state: "", post_password: "", has_password: 0, ...r,
});

const TREE: ListRow[] = [
  row({ id: "38", post_title: "Careers (draft)", post_status: "draft" }),
  row({ id: "3", post_title: "Privacy Policy", post_status: "draft", page_state: "privacy" }),
  row({ id: "2", post_title: "Sample Page", page_state: "front", comment_count: 3, pending_comments: 1 }),
  row({ id: "34", post_title: "About", page_state: "posts" }),
  row({ id: "36", post_title: "History", post_parent: 34, parent_title: "About", depth: 1 }),
  row({ id: "35", post_title: "Our team", post_parent: 34, parent_title: "About", depth: 1, has_password: 1, comment_count: 12 }),
  row({ id: "58", post_title: "Test 02: Child", post_parent: 57, parent_title: "Test 02: Parent", depth: 1, author_name: "" }),
  row({ id: "37", post_title: "Contact", post_status: "future", post_date: "2027-01-05 09:00:00" }),
];

const C = (c: Partial<CommentItem> & { id: string }): CommentItem => ({
  comment_post_ID: 67, comment_author: "Jane Doe", comment_author_email: "jane@example.org", comment_author_url: "",
  comment_author_IP: "", comment_date: "2026-12-08 02:37:00", comment_content: "Lovely post!", comment_approved: "1",
  comment_type: "comment", comment_parent: 0, parent_author: "", post_title: "Test 04: Post with comments", post_status: "publish",
  post_comment_count: 3, post_pending: 1, ...c,
});

const COMMENTS: CommentItem[] = [
  C({ id: "41", comment_author: "Test 04 Bob", comment_approved: "0", comment_content: "Waiting for a moderator.", comment_author_IP: "203.0.113.5", comment_author_url: "https://www.bob.example.com/blog/" }),
  C({ id: "42", comment_author: "Pierre M.", comment_parent: 41, parent_author: "Test 04 Bob", comment_content: "A reply with <b>bold</b>, a <a href=\"https://example.org\">link</a> and <script>alert(1)</script> removed." }),
  C({ id: "43", comment_author: "Pinger", comment_type: "pingback", comment_author_url: "http://pinger.example.com/a-very-long-path/that-is-cut-down-in-the-author-column/to-fit" }),
  C({ id: "44", comment_author: "Kenji", comment_content: "A long comment. ".repeat(40) }),
];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section className="gallery-section" id={id}><h2>{title}</h2><div className="gallery-cases">{children}</div></section>;
}
function Case({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return <div className={`gallery-case ${wide ? "wide" : ""}`}><h3>{label}</h3>{children}</div>;
}

function PageRows({ rows, mode }: { rows: ListRow[]; mode: "tree" | "search" | "flat" }) {
  const titles = pageTitles(rows, mode);
  return (
    <table className="wp-list-table widefat fixed striped posts pages"><tbody>
      {rows.map((p) => (
        <PostRow key={p.id} p={p} postType="page" view="all" hidden={new Set()} extended={false} checked={false} busy={false}
          onCheck={() => undefined} onAction={() => undefined} onQuickEdit={() => undefined} viewUrl={null} title={titles.get(p.id)} />
      ))}
    </tbody></table>
  );
}

function AttributesCase({ editedId, start }: { editedId: string; start: PageAttributesValue }) {
  const [v, setV] = useState(start);
  return (
    <Postbox id={`pa-${editedId}`} title="Page Attributes">
      <PageAttributesBox pages={PAGES} templates={DEFAULT_TEMPLATES} editedId={editedId} value={v} onChange={setV} />
      <p className="gallery-out">{JSON.stringify(v)}</p>
    </Postbox>
  );
}

function CommentTable({ children }: { children: ReactNode }) {
  return <table className="wp-list-table widefat fixed striped comments"><tbody>{children}</tbody></table>;
}

export function GalleryPagesComments() {
  const [last, setLast] = useState("");
  const out = (s: string) => setLast(s);
  const ok = async () => null;
  return (
    <>
      <Section id="pages-list" title="Pages list rows (chunk 02)">
        <Case label="tree order: states, page labels, orphan with Parent Page, no author" wide><PageRows rows={TREE} mode="tree" /></Case>
        <Case label="page 2 starts inside a subtree (parent hint on the first row)" wide><PageRows rows={TREE.slice(5)} mode="tree" /></Case>
        <Case label="sorted by title: flat, no dashes" wide><PageRows rows={TREE.slice(3, 6)} mode="flat" /></Case>
      </Section>

      <Section id="page-attributes" title="Page Attributes box (chunk 02)">
        <Case label="About: its sub-pages not offered"><AttributesCase editedId="34" start={{ parent: 0, order: "1", template: "default" }} /></Case>
        <Case label="History under About, Page No Title"><AttributesCase editedId="36" start={{ parent: 34, order: "0", template: "page-no-title" }} /></Case>
        <Case label="parent not published (shown by id)"><AttributesCase editedId="99" start={{ parent: 57, order: "0", template: "default" }} /></Case>
      </Section>

      <Section id="page-quick-edit" title="Quick Edit and Bulk Edit for pages (chunk 02)">
        <Case label="Quick Edit: History" wide>
          <table className="wp-list-table widefat fixed striped posts"><tbody>
            <QuickEditRow post={{ id: "36", post_title: "History", post_name: "history", post_date: "2026-12-08 02:37:03", post_author: 1, post_password: "",
              post_status: "publish", comment_status: "closed", ping_status: "closed", sticky: 0, post_parent: 34, menu_order: 0, page_template: "default" }}
              categories={[]} authors={AUTHORS} colSpan={5} page={{ pages: PAGES, templates: DEFAULT_TEMPLATES }}
              onCancel={() => undefined} onSubmit={async (a) => { out(JSON.stringify(a)); return null; }} />
          </tbody></table>
        </Case>
        <Case label="Quick Edit refused (loop)" wide>
          <table className="wp-list-table widefat fixed striped posts"><tbody>
            <QuickEditRow post={{ id: "34", post_title: "About", post_name: "about", post_date: "2026-12-08 02:37:03", post_author: 1, post_password: "",
              post_status: "publish", comment_status: "open", ping_status: "closed", sticky: 0, post_parent: 0, menu_order: 1, page_template: "default" }}
              categories={[]} authors={AUTHORS} colSpan={5} page={{ pages: PAGES, templates: DEFAULT_TEMPLATES }}
              onCancel={() => undefined} onSubmit={async () => "A page can't be a sub-page of itself or of one of its sub-pages."} />
          </tbody></table>
        </Case>
        <Case label="Bulk Edit: three pages" wide>
          <table className="wp-list-table widefat fixed striped posts"><tbody>
            <BulkEditRow posts={[{ id: "34", post_title: "About" }, { id: "35", post_title: "Our team" }, { id: "37", post_title: "Contact" }]}
              categories={[]} authors={AUTHORS} colSpan={5} page={{ pages: PAGES, templates: DEFAULT_TEMPLATES }}
              onRemove={() => undefined} onCancel={() => undefined} onSubmit={async (a) => { out(JSON.stringify(a)); return null; }} />
          </tbody></table>
        </Case>
        {last && <Case label="last submitted" wide><p className="gallery-out">{last}</p></Case>}
      </Section>

      <Section id="bubbles" title="Comment bubbles (chunk 04)">
        <Case label="none"><CommentBubble postId={1} approved={0} pending={0} /></Case>
        <Case label="approved only"><CommentBubble postId={1} approved={12} pending={0} /></Case>
        <Case label="approved and pending"><CommentBubble postId={1} approved={3} pending={2} /></Case>
        <Case label="pending only"><CommentBubble postId={1} approved={0} pending={1} /></Case>
        <Case label="trashed post (no links)"><CommentBubble postId={1} approved={4} pending={1} linked={false} /></Case>
        <Case label="menu bubble"><span className="wp-menu-name" style={{ background: "#1d2327", color: "#fff", padding: 6 }}>Comments <PendingCount count={8} /></span></Case>
        <Case label="menu bubble at 0 (hidden)"><span>Comments<PendingCount count={0} /></span></Case>
      </Section>

      <Section id="comment-rows" title="Comments list rows (chunk 04)">
        <Case label="pending, reply, pingback, long text" wide>
          <CommentTable>
            {COMMENTS.map((c) => <CommentRow key={c.id} c={c} colSpan={5} onAction={(op) => out(`${op} ${c.id}`)} onReply={() => out(`reply ${c.id}`)} onQuickEdit={() => out(`edit ${c.id}`)} onSearchIp={(ip) => out(`search ${ip}`)} />)}
          </CommentTable>
        </Case>
        <Case label="spam and trash rows; undo line" wide>
          <CommentTable>
            <CommentRow c={C({ id: "50", comment_author: "Spammer", comment_approved: "spam", comment_content: "cheap pills" })} colSpan={5} onAction={(op) => out(op)} onReply={() => undefined} onQuickEdit={() => undefined} />
            <CommentRow c={C({ id: "51", comment_author: "Old one", comment_approved: "trash" })} colSpan={5} onAction={(op) => out(op)} onReply={() => undefined} onQuickEdit={() => undefined} />
            <CommentRow c={C({ id: "52" })} colSpan={5} onAction={() => undefined} onReply={() => undefined} onQuickEdit={() => undefined}
              undo={{ text: "Comment by Jane Doe moved to the Trash.", onUndo: () => out("undo") }} />
          </CommentTable>
        </Case>
        <Case label="Reply (Approve and Reply), refused" wide>
          <CommentTable>
            <ReplyRow heading="Reply to Comment" button="Approve and Reply" colSpan={5} onCancel={() => undefined}
              onSubmit={async (t) => (t.trim() ? null : "Please type your comment text.")} />
          </CommentTable>
        </Case>
        <Case label="Quick Edit" wide>
          <CommentTable>
            <CommentQuickEditRow c={COMMENTS[1]!} colSpan={5} onCancel={() => undefined}
              onSubmit={async (a) => (a.content.trim() ? null : "Please type your comment text.")} />
          </CommentTable>
        </Case>
      </Section>

      <Section id="comments-box" title="Editor Comments box (chunk 04)">
        <Case label="with comments, more than shown" wide><Postbox id="g-cb" title="Comments">
          <CommentsBoxView comments={COMMENTS.slice(0, 2)} total={4} postId="67" canComment onAction={(op, id) => out(`${op} ${id}`)} onReply={ok} onQuickEdit={ok} />
        </Postbox></Case>
        <Case label="no comments"><Postbox id="g-cb2" title="Comments">
          <CommentsBoxView comments={[]} total={0} postId="67" canComment onAction={() => undefined} onReply={ok} onQuickEdit={ok} />
        </Postbox></Case>
        <Case label="draft (no Add Comment), error"><Postbox id="g-cb3" title="Comments">
          <CommentsBoxView comments={[]} total={0} postId="67" canComment={false} error="You cannot reply to a comment on a draft post." onAction={() => undefined} onReply={ok} onQuickEdit={ok} />
        </Postbox></Case>
      </Section>

      <Section id="parent-comment" title="Edit Comment: Parent comment choices (chunk 04)">
        <Case label="editing Bob's (41): its reply 42 not offered; pending allowed">
          <select>{parentCommentChoices(COMMENTS, "41", false).map((c) => <option key={c.id}>{c.label}</option>)}</select>
        </Case>
        <Case label="editing an approved one: pending 41 not offered">
          <select>{parentCommentChoices(COMMENTS, "44", true).map((c) => <option key={c.id}>{c.label}</option>)}</select>
        </Case>
      </Section>
    </>
  );
}
