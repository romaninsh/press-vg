// /gallery: every chunk-01 component with sample data, in each state, before the screens use
// them. Nothing here talks to the API.
import { useState, type ReactNode } from "react";
import { CategoryChecklist } from "../components/CategoryChecklist";
import { CategoriesBox } from "../components/CategoriesBox";
import { TagsBox } from "../components/TagsBox";
import { DateFields } from "../components/DateFields";
import { PublishBox, type PublishState } from "../components/PublishBox";
import { RichEditor } from "../components/RichEditor";
import { ScreenOptions, type ScreenOptionsValue } from "../components/ScreenOptions";
import { Postbox } from "../components/Postbox";
import { Notice } from "../components/Notice";
import { Pagination } from "../components/Pagination";
import { BulkEditRow, QuickEditRow, type QuickEditPost } from "../components/QuickEdit";
import { AddTermForm, EditTermForm, TermTable, type TermRow } from "../components/Terms";
import { AtAGlance, QuickDraftForm } from "./Dashboard";
import { GalleryPagesComments } from "./GalleryPagesComments";
import { GalleryUsersSettings } from "./GalleryUsersSettings";
import { GalleryMedia, MEDIA_SECTIONS } from "./GalleryMedia";
import { GalleryRevisionsDashboard, REVISION_DASHBOARD_SECTIONS } from "./GalleryRevisionsDashboard";
import { APPEARANCE_SECTIONS, GalleryAppearance } from "./GalleryAppearance";
import type { DateParts } from "../lib/wp";

const CATS = [
  { id: "1", name: "Uncategorized", parent_id: 0, posts: 5, term_id: 1, slug: "uncategorized", description: "" },
  { id: "3", name: "News", parent_id: 0, posts: 6, term_id: 3, slug: "news", description: "Company news" },
  { id: "5", name: "Food", parent_id: 0, posts: 2, term_id: 5, slug: "food", description: "" },
  { id: "8", name: "Recipes", parent_id: 5, posts: 1, term_id: 8, slug: "recipes", description: "Things we cooked" },
  { id: "9", name: "Baking with a very long category name that wraps in narrow columns", parent_id: 8, posts: 0, term_id: 9, slug: "baking-long", description: "" },
];
const MANY_CATS = Array.from({ length: 40 }, (_, i) => ({ id: String(100 + i), name: `Category ${i + 1}`, parent_id: 0, posts: i }));
const TAGS = [
  { name: "city break", posts: 7 }, { name: "baking", posts: 2 }, { name: "lisbon", posts: 1 }, { name: "travel", posts: 12 }, { name: "food", posts: 4 },
];
const AUTHORS = [{ id: "1", label: "demo (demo)" }, { id: "2", label: "Maria Lopez (maria)" }];
const POST: QuickEditPost = {
  id: "11", post_title: "Our new office is open", post_name: "our-new-office-is-open", post_date: "2026-12-01 09:00:00",
  post_author: 1, post_password: "", post_status: "publish", comment_status: "open", ping_status: "closed", sticky: 1,
  category_ids: ",3,", tags: '[{"id":10,"name":"city break"}]',
};
const SAMPLE_HTML = "<p>We moved to a <strong>bigger</strong> place.</p><ul><li>More desks</li><li>A kitchen</li></ul>";
const BLOCK_HTML = "<!-- wp:paragraph -->\n<p>Written with the block editor.</p>\n<!-- /wp:paragraph -->";

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="gallery-section" id={id}>
      <h2>{title}</h2>
      <div className="gallery-cases">{children}</div>
    </section>
  );
}
function Case({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={`gallery-case ${wide ? "wide" : ""}`}>
      <h3>{label}</h3>
      {children}
    </div>
  );
}

function PublishCase({ stored, date, floating, initial }: { stored: string; date: string; floating: boolean; initial: Partial<PublishState> }) {
  const [v, setV] = useState<PublishState>({ status: stored === "auto-draft" ? "draft" : stored === "private" ? "publish" : stored, visibility: "public", password: "", sticky: false, date: null, ...initial });
  const [last, setLast] = useState("");
  return (
    <Postbox id={`submit-${stored}`} title="Publish">
      <PublishBox storedStatus={stored} storedDate={date} floating={floating} value={v} onChange={setV} nowLocal="2026-12-08 10:00:00"
        onSave={(i) => setLast(`saved: ${i}`)} onPreview={() => setLast("preview")} onTrash={() => setLast("trash")} />
      {last && <p className="gallery-out">{last}</p>}
    </Postbox>
  );
}

function ChecklistCase({ items, start, indeterminate }: { items: typeof CATS | typeof MANY_CATS; start: number[]; indeterminate?: number[] }) {
  const [checked, setChecked] = useState(new Set(start));
  return (
    <div className="categorydiv"><div className="tabs-panel">
      <CategoryChecklist items={items} checked={checked} indeterminate={indeterminate ? new Set(indeterminate) : undefined}
        onChange={(id, on) => { const n = new Set(checked); if (on) n.add(id); else n.delete(id); setChecked(n); }} />
    </div></div>
  );
}

function ScreenOptionsCase(props: { kind: "list" | "editor" | "terms"; error?: string }) {
  const [v, setV] = useState<ScreenOptionsValue>({ perPage: 20, hidden: props.kind === "editor" ? ["slugdiv", "authordiv"] : ["tags"], mode: "list", layout: 2 });
  const toggles = props.kind === "list"
    ? [{ id: "author", label: "Author" }, { id: "categories", label: "Categories" }, { id: "tags", label: "Tags" }, { id: "comments", label: "Comments" }, { id: "date", label: "Date" }]
    : props.kind === "terms" ? [{ id: "description", label: "Description" }, { id: "slug", label: "Slug" }, { id: "posts", label: "Count" }]
    : [{ id: "postimagediv", label: "Featured image" }, { id: "postexcerpt", label: "Excerpt" }, { id: "slugdiv", label: "Slug" }, { id: "authordiv", label: "Author" }];
  return (
    <div className="gallery-screen-options">
      <ScreenOptions defaultOpen togglesTitle={props.kind === "editor" ? "Screen elements" : "Columns"} toggles={toggles} value={v}
        perPage={props.kind !== "editor"} viewMode={props.kind === "list"} layout={props.kind === "editor"} error={props.error}
        onToggle={(hidden) => setV({ ...v, hidden })} onApply={(x) => setV({ ...v, perPage: x.perPage ?? v.perPage, mode: x.mode ?? v.mode })}
        onLayout={(layout) => setV({ ...v, layout })} />
      <p className="gallery-out">{JSON.stringify(v)}</p>
    </div>
  );
}

export function Gallery() {
  const [tags, setTags] = useState(["city break", "Lisbon"]);
  const [html, setHtml] = useState(SAMPLE_HTML);
  const [blockHtml, setBlockHtml] = useState(BLOCK_HTML);
  const [date, setDate] = useState<DateParts>({ year: "2027", month: "03", day: "05", hour: "09", minute: "30", second: "00" });
  const [cats, setCats] = useState(new Set([3]));
  const [page, setPage] = useState(2);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [quick, setQuick] = useState<string | null>(null);
  const termRows = [
    { term: CATS[0] as TermRow, depth: 0 }, { term: CATS[2] as TermRow, depth: 0 }, { term: CATS[3] as TermRow, depth: 1 },
    { term: CATS[4] as TermRow, depth: 2 }, { term: CATS[1] as TermRow, depth: 0 },
  ];
  const fail = async () => "A term with the name provided already exists with this parent.";
  const ok = async () => null;

  return (
    <div className="wrap gallery">
      <h1>Component gallery</h1>
      <p>Chunk 01 to 06 components with sample data. Nothing here is saved.</p>
      <nav className="gallery-toc">
        {["notices", "screen-options", "list", "quick-edit", "bulk-edit", "pagination", "publish", "editor", "categories", "tags", "date", "terms", "dashboard", "pages-list", "page-attributes", "page-quick-edit", "bubbles", "comment-rows", "comments-box", "parent-comment", "users-list", "user-form", "delete-users", "menus-per-role", "settings", ...MEDIA_SECTIONS, ...REVISION_DASHBOARD_SECTIONS, ...APPEARANCE_SECTIONS].map((s) => <a key={s} href={`#${s}`}>{s}</a>)}
      </nav>

      <Section id="notices" title="Notices">
        <Case label="success"><Notice kind="success" onDismiss={() => undefined}>1 post moved to the Trash. <button type="button" className="linkbutton">Undo</button></Notice></Case>
        <Case label="error"><Notice kind="error">Sorry, you are not allowed to edit this item.</Notice></Case>
        <Case label="info"><Notice kind="info">Post draft updated. <a href="#notices">Preview post</a></Notice></Case>
      </Section>

      <Section id="screen-options" title="Screen Options">
        <Case label="Posts list (open)" wide><ScreenOptionsCase kind="list" /></Case>
        <Case label="Editor" wide><ScreenOptionsCase kind="editor" /></Case>
        <Case label="Terms, refused value" wide><ScreenOptionsCase kind="terms" error="Enter a number from 1 to 999." /></Case>
      </Section>

      <Section id="quick-edit" title="Quick Edit (Posts list)">
        <Case label="published, sticky post" wide>
          <table className="wp-list-table widefat fixed striped posts"><tbody>
            <QuickEditRow post={POST} categories={CATS} authors={AUTHORS} colSpan={7} onCancel={() => undefined} onSubmit={ok} />
          </tbody></table>
        </Case>
        <Case label="draft, refused save" wide>
          <table className="wp-list-table widefat fixed striped posts"><tbody>
            <QuickEditRow post={{ ...POST, id: "12", post_status: "draft", sticky: 0, post_title: "" }} categories={CATS} authors={AUTHORS} colSpan={7}
              onCancel={() => undefined} onSubmit={async () => "Sorry, you are not allowed to edit this item."} />
          </tbody></table>
        </Case>
      </Section>

      <Section id="bulk-edit" title="Bulk Edit (Posts list)">
        <Case label="three posts; News on some (indeterminate)" wide>
          <table className="wp-list-table widefat fixed striped posts"><tbody>
            <BulkEditRow posts={[
              { id: "11", post_title: "Our new office is open", category_ids: ",3,5," },
              { id: "15", post_title: "Coming soon", category_ids: ",5," },
              { id: "16", post_title: "A post with a title long enough to wrap onto a second line in the list of chosen titles", category_ids: ",5,1," },
            ]} categories={CATS} authors={AUTHORS} colSpan={7} onRemove={() => undefined} onCancel={() => undefined} onSubmit={ok} />
          </tbody></table>
        </Case>
        <Case label="no posts left" wide>
          <table className="wp-list-table widefat fixed striped posts"><tbody>
            <BulkEditRow posts={[]} categories={CATS} authors={AUTHORS} colSpan={7} onRemove={() => undefined} onCancel={() => undefined} onSubmit={ok} />
          </tbody></table>
        </Case>
      </Section>

      <Section id="pagination" title="Pagination">
        <Case label="one page"><div className="tablenav"><Pagination total={7} perPage={20} page={1} where="top" setPage={setPage} /></div></Case>
        <Case label="many pages"><div className="tablenav"><Pagination total={245} perPage={20} page={page} where="top" setPage={setPage} /></div></Case>
        <Case label="loading"><div className="tablenav"><Pagination total={null} perPage={20} page={1} where="bottom" setPage={setPage} /></div></Case>
      </Section>

      <Section id="publish" title="Publish box">
        <Case label="new post (auto-draft)"><PublishCase stored="auto-draft" date="2026-12-08 10:00:00" floating initial={{}} /></Case>
        <Case label="draft with a future date chosen"><PublishCase stored="draft" date="2026-12-02 10:00:00" floating initial={{ date: "2027-03-05 09:30:00" }} /></Case>
        <Case label="pending review"><PublishCase stored="pending" date="2026-12-02 10:00:00" floating initial={{}} /></Case>
        <Case label="published, sticky"><PublishCase stored="publish" date="2026-12-01 09:00:00" floating={false} initial={{ sticky: true }} /></Case>
        <Case label="scheduled, password"><PublishCase stored="future" date="2027-03-05 09:30:00" floating={false} initial={{ visibility: "password", password: "secret" }} /></Case>
        <Case label="private"><PublishCase stored="private" date="2026-11-01 09:00:00" floating={false} initial={{ visibility: "private" }} /></Case>
      </Section>

      <Section id="editor" title="Content editor (Visual / Text)">
        <Case label="classic HTML" wide><RichEditor value={html} onChange={setHtml} /><pre className="gallery-out">{html}</pre></Case>
        <Case label="block editor post (Text tab first)" wide><RichEditor value={blockHtml} onChange={setBlockHtml} defaultTab="text" /></Case>
        <Case label="empty" wide><RichEditor value="" onChange={() => undefined} /></Case>
      </Section>

      <Section id="categories" title="Categories box and checklist">
        <Case label="tree, News ticked"><Postbox id="g-cat" title="Categories">
          <CategoriesBox items={CATS} checked={cats} onChange={setCats} onAdd={async (name) => (name === "News" ? { id: 3 } : { error: "A term with the name provided already exists with this parent." })} />
        </Postbox></Case>
        <Case label="indeterminate (Bulk Edit)"><ChecklistCase items={CATS} start={[5]} indeterminate={[3, 1]} /></Case>
        <Case label="many categories (scrolls)"><ChecklistCase items={MANY_CATS} start={[103]} /></Case>
        <Case label="none"><ChecklistCase items={[]} start={[]} /></Case>
      </Section>

      <Section id="tags" title="Tags box">
        <Case label="two tags, cloud"><Postbox id="g-tags" title="Tags"><TagsBox tags={tags} onChange={setTags} mostUsed={TAGS} /></Postbox></Case>
        <Case label="no tags in the site"><Postbox id="g-tags2" title="Tags"><TagsBox tags={[]} onChange={() => undefined} mostUsed={[]} /></Postbox></Case>
      </Section>

      <Section id="date" title="Date fields">
        <Case label="Mar 5, 2027 09:30"><DateFields value={date} onChange={setDate} /><p className="gallery-out">{JSON.stringify(date)}</p></Case>
      </Section>

      <Section id="terms" title="Categories and Tags screens">
        <Case label="Add Category form (refused)"><AddTermForm taxonomy="category" parents={CATS as TermRow[]} onSubmit={fail} /></Case>
        <Case label="Add Tag form"><AddTermForm taxonomy="post_tag" parents={[]} onSubmit={ok} /></Case>
        <Case label="category list (tree, default not deletable)" wide>
          <TermTable taxonomy="category" rows={termRows} hidden={[]} defaultTermId={1} selected={sel} onSelect={setSel}
            quickEditId={quick} onQuickEdit={setQuick} onQuickSave={async () => { setQuick(null); return null; }} onDelete={() => undefined}
            sort={null} onSort={() => undefined} viewUrl={() => null} />
        </Case>
        <Case label="tags list, Slug hidden, sorted by count" wide>
          <TermTable taxonomy="post_tag" rows={TAGS.map((t, i) => ({ term: { id: String(10 + i), term_id: 10 + i, name: t.name, slug: t.name.replace(/ /g, "-"), description: "", posts: t.posts }, depth: 0 }))}
            hidden={["slug"]} defaultTermId={null} selected={new Set()} onSelect={() => undefined} quickEditId={null} onQuickEdit={() => undefined}
            onQuickSave={ok} onDelete={() => undefined} sort={{ by: "posts", order: "desc" }} onSort={() => undefined} viewUrl={(t) => `https://example.org/?tag=${t.slug}`} />
        </Case>
        <Case label="empty, loading, error" wide>
          <TermTable taxonomy="post_tag" rows={[]} hidden={[]} defaultTermId={null} selected={new Set()} onSelect={() => undefined} quickEditId={null}
            onQuickEdit={() => undefined} onQuickSave={ok} onDelete={() => undefined} sort={null} onSort={() => undefined} viewUrl={() => null} />
          <TermTable taxonomy="post_tag" rows={[]} loading hidden={[]} defaultTermId={null} selected={new Set()} onSelect={() => undefined} quickEditId={null}
            onQuickEdit={() => undefined} onQuickSave={ok} onDelete={() => undefined} sort={null} onSort={() => undefined} viewUrl={() => null} />
          <TermTable taxonomy="post_tag" rows={[]} error="the read of `tags` failed" hidden={[]} defaultTermId={null} selected={new Set()} onSelect={() => undefined} quickEditId={null}
            onQuickEdit={() => undefined} onQuickSave={ok} onDelete={() => undefined} sort={null} onSort={() => undefined} viewUrl={() => null} />
        </Case>
        <Case label="Edit Category form" wide>
          <EditTermForm taxonomy="category" term={CATS[3] as TermRow} parents={CATS as TermRow[]} isDefault={false} onSubmit={ok} onDelete={() => undefined} />
        </Case>
      </Section>

      <Section id="dashboard" title="Dashboard widgets">
        <Case label="At a Glance"><Postbox id="g-glance" title="At a Glance"><AtAGlance g={{ published_posts: 25, published_pages: 1, approved_comments: 1, moderated_comments: 8, blog_public: "0" }} /></Postbox></Case>
        <Case label="At a Glance, loading"><Postbox id="g-glance2" title="At a Glance"><AtAGlance g={undefined} /></Postbox></Case>
        <Case label="Quick Draft (empty refused)"><Postbox id="g-qd" title="Quick Draft">
          <QuickDraftForm onSave={async (t, c) => (t.trim() || c.trim() ? null : "Cannot create a draft post with empty title and content.")} />
        </Postbox></Case>
      </Section>

      <GalleryPagesComments />
      <GalleryUsersSettings />
      <GalleryMedia />
      <GalleryRevisionsDashboard />
      <GalleryAppearance />
    </div>
  );
}
