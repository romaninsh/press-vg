// /gallery: every component with sample data and in every state, before the screens use them.
import { useState } from "react";
import { thread } from "../lib/comments";
import { renderContent } from "../lib/content";
import type { AttachmentLite } from "../lib/media";
import { pageList } from "../lib/nav";
import { DEFAULT_SETTINGS, type CommentView, type PostView } from "../lib/view";
import { Avatar, Html, Pagination, PostDate, SearchForm } from "../components/basics";
import { SiteFooter, SiteHeader, type NavLink } from "../components/chrome";
import { CommentForm, CommentList } from "../components/comments";
import { FeaturedImage, MorePosts, PageLinks, PasswordForm, PostMeta, PostNavigation, PostSummary, PostTags, PostTitle } from "../components/post";
import { makeSite, SiteProvider } from "../site";
import { NotFoundScreen } from "./NotFound";

const settings = { ...DEFAULT_SETTINGS, blogname: "Field Notes", blogdescription: "Small stories from long walks" };
const pages: PostView[] = [
  { id: 2, type: "page", title: "About", name: "about", date: "2026-11-01 10:00:00", authorId: 1, authorName: "Ana", authorNicename: "ana", content: "", excerpt: "", protected: false, commentsOpen: false, commentCount: 0, sticky: false, thumbnailId: null, categories: [], tags: [], parent: 0, menuOrder: 0 },
  { id: 3, type: "page", title: "Team", name: "team", date: "2026-11-01 10:00:00", authorId: 1, authorName: "Ana", authorNicename: "ana", content: "", excerpt: "", protected: false, commentsOpen: false, commentCount: 0, sticky: false, thumbnailId: null, categories: [], tags: [], parent: 2, menuOrder: 0 },
  { id: 4, type: "page", title: "Contact", name: "contact", date: "2026-11-01 10:00:00", authorId: 1, authorName: "Ana", authorNicename: "ana", content: "", excerpt: "", protected: false, commentsOpen: false, commentCount: 0, sticky: false, thumbnailId: null, categories: [], tags: [], parent: 0, menuOrder: 1 },
];
const site = makeSite(settings, pages, [{ id: 4, slug: "travel", parent: 0, name: "Travel", taxonomy: "category" }], null);
const nav: NavLink[] = pageList(pages.map((p) => ({ id: p.id, title: p.title, parent: p.parent, menu_order: p.menuOrder ?? 0 })), site.ctx);

const sizes = 's:5:"sizes";a:1:{s:9:"thumbnail";a:5:{s:4:"file";s:25:"Test-03-photo-150x150.jpg";s:5:"width";i:150;s:6:"height";i:150;s:9:"mime-type";s:10:"image/jpeg";s:8:"filesize";i:1;}}';
const img: AttachmentLite = { id: 40, post_title: "Harbour", post_excerpt: "The harbour at dawn", post_mime_type: "image/jpeg", file: "2026/12/Test-03-photo.jpg", alt: "Boats in a harbour", width: 1600, height: 1200, sizes };
const atts = new Map<number, AttachmentLite>([[40, img], [41, { ...img, id: 41, post_excerpt: "" }]]);

const post = (over: Partial<PostView>): PostView => ({
  id: 10, type: "post", title: "A weekend in Lisbon", name: "a-weekend-in-lisbon", date: "2026-12-06 15:14:00", authorId: 3,
  authorName: "Tom Becker", authorNicename: "tom", content: "<p>Trams, tiles and custard tarts.</p>", excerpt: "", protected: false,
  commentsOpen: true, commentCount: 2, sticky: false, thumbnailId: null, categories: [], tags: [], parent: 0, ...over,
});

const LONG = "A very long title that goes on and on to see how the heading wraps across several lines in the reading column of the page";
const BODY = `It's a "quoted" text -- with dashes... and an apostrophe's turn.

Second paragraph
with a line break.

[caption id="attachment_40" align="alignnone" width="300"]<img class="size-medium wp-image-40" src="http://localhost:8080/wp-content/uploads/2026/12/Test-03-photo-300x225.jpg" width="300" height="225" /> The harbour at dawn[/caption]

[gallery ids="40,41" columns="2" link="file"]

[unknown_code]
<!--more-->
After the more tag.`;

const comments: CommentView[] = [
  { id: 1, postId: 10, parent: 0, author: "Jane Doe", authorUrl: "https://example.org", date: "2026-12-06 16:00:00", content: "Lovely! See http://example.com", type: "comment", byPostAuthor: false },
  { id: 2, postId: 10, parent: 1, author: "Tom Becker", authorUrl: "", date: "2026-12-06 17:00:00", content: "Thanks, Jane.", type: "comment", byPostAuthor: true },
  { id: 3, postId: 10, parent: 2, author: "Sam", authorUrl: "", date: "2026-12-06 18:00:00", content: "Me too.", type: "comment", byPostAuthor: false, held: true },
];

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return <section id={id} className="gallery-section"><h2 className="gallery-label">{title}</h2>{children}</section>;
}

export function Gallery() {
  const [reply, setReply] = useState<number | null>(null);
  const ctx = { postId: 78, postLink: "/?p=78", title: "Test 07 more and shortcodes", siteUrls: ["http://localhost:8080"], attachments: atts };
  const formProps = { onCancelReply: () => setReply(null), requireNameEmail: true, showCookiesOptIn: true, initial: null, busy: false, error: null, onSubmit: async () => true };
  return (
    <SiteProvider site={site}>
      <div className="site gallery-page">
        <h1 className="list-title">Components</h1>
        <Section id="header" title="Header (home, inner page, empty navigation)">
          <SiteHeader title={settings.blogname} isHome nav={nav} />
          <SiteHeader title="A site title that is rather long &amp; has an ampersand" isHome={false} nav={nav} />
          <SiteHeader title={settings.blogname} isHome={false} nav={[]} />
        </Section>
        <Section id="footer" title="Footer (with and without tagline)">
          <SiteFooter title={settings.blogname} tagline={settings.blogdescription} nav={nav} year={2026} />
          <SiteFooter title={settings.blogname} tagline="" nav={[]} year={2026} />
        </Section>
        <Section id="date-avatar" title="Post date, avatars"><PostDate date="2026-12-06 15:14:00" format="F j, Y" /> <PostDate date="2026-12-06 15:14:00" format="l, jS \o\f F Y, g:i a" href="#" />
          <p><Avatar name="Jane Doe" /> <Avatar name="Tom Becker" /> <Avatar name="Sam" /> <Avatar name="Émile Zola" /></p></Section>
        <Section id="pagination" title="Pagination (first, middle, last, one page)">
          <Pagination current={1} total={3} link={(n) => `#p${n}`} />
          <Pagination current={7} total={14} link={(n) => `#p${n}`} />
          <Pagination current={5} total={5} link={(n) => `#p${n}`} />
          <Pagination current={1} total={1} link={(n) => `#p${n}`} />
        </Section>
        <Section id="search" title="Search form"><SearchForm initial="lisbon" onSearch={() => {}} id="g-search" /></Section>
        <Section id="summary" title="Post summaries (image, sticky, protected, long title)">
          <PostSummary post={post({ sticky: true })} href="#" dateFormat="F j, Y" image={<FeaturedImage attachment={img} href="#" />}
            body={<Html className="entry-content" html={renderContent(BODY, { ...ctx, teaser: true })} />} />
          <PostSummary post={post({ id: 33, title: "Password protected notes", protected: true })} href="#" dateFormat="F j, Y"
            body={<PasswordForm postId={33} onSubmit={() => {}} />} />
          <PostSummary post={post({ id: 11, title: LONG })} href="#" dateFormat="F j, Y" body={<p>Short body.</p>} />
        </Section>
        <Section id="single" title="Single pieces">
          <PostTitle post={post({})} level={1} className="single-title" />
          <PostMeta author="Tom Becker" authorHref="#" categories={[{ name: "Travel", href: "#" }, { name: "Europe", href: "#" }]} />
          <Html className="entry-content" html={renderContent(BODY, ctx)} />
          <PageLinks current={2} total={3} link={(n) => `#page${n}`} />
          <PostTags tags={[{ name: "city break", href: "#t1" }, { name: "photos", href: "#t2" }]} />
          <PostNavigation previous={{ title: "Older post", href: "#" }} next={{ title: LONG, href: "#" }} />
          <PostNavigation previous={null} next={{ title: "Only a newer one", href: "#" }} />
        </Section>
        <Section id="password" title="Password form (wrong password)">
          <PasswordForm postId={34} error="That password is incorrect." onSubmit={() => {}} />
        </Section>
        <Section id="comments" title="Comments (threaded, held, reply form)">
          <CommentList nodes={thread(comments, true, 5)} dateFormat="F j, Y" timeFormat="g:i a" showAvatars maxDepth={5} canReply
            replyTo={reply} onReply={(id) => setReply(id)} form={<CommentForm {...formProps} replyToAuthor="Jane Doe" />} siteUrls={[]} />
          {reply === null && <CommentForm {...formProps} replyToAuthor={null} />}
        </Section>
        <Section id="comment-form-error" title="Comment form with an error">
          <CommentForm {...formProps} replyToAuthor={null} error="Please fill the required fields." />
        </Section>
        <Section id="more-posts" title="More posts"><MorePosts dateFormat="F j, Y" items={[1, 2, 3, 4].map((i) => ({ id: i, title: i === 2 ? LONG : `Post ${i}`, href: "#", date: "2026-11-0" + i + " 10:00:00" }))} /></Section>
        <Section id="not-found" title="404"><NotFoundScreen /></Section>
      </div>
    </SiteProvider>
  );
}
