// A post's body, with the password gate for protected posts (password-protected.md).
import { useEffect, useState, type ReactNode } from "react";
import { runAction, useDb } from "../db";
import { renderContent } from "../lib/content";
import type { AttachmentLite } from "../lib/media";
import { storedPassword, storePassword, unlockedCache, type Unlocked } from "../lib/postpass";
import type { PostView } from "../lib/view";
import { Html } from "../components/basics";
import { PasswordForm } from "../components/post";
import { useSite } from "../site";

/**
 * Tries the stored password once, then shows the form. `children(unlocked, password)` renders
 * the post once it is open (unprotected posts render at once with `null`).
 */
export function ProtectedGate({ post, children, whileLocked }: { post: PostView; children: (u: Unlocked | null, password: string | null) => ReactNode; whileLocked?: ReactNode }) {
  const db = useDb();
  const cached = unlockedCache.get(post.id);
  const [state, setState] = useState<{ u: Unlocked; pw: string } | null>(cached ? { u: cached.data, pw: cached.password } : null);
  const [trying, setTrying] = useState(post.protected && !cached && storedPassword() !== null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const unlock = async (pw: string, silent: boolean) => {
    const r = await runAction<Unlocked>(db, "site_post_unlock", { post_id: post.id, password: pw });
    if (r.ok) {
      unlockedCache.set(post.id, { password: pw, data: r.value });
      storePassword(pw);
      setState({ u: r.value, pw });
      setError(null);
    } else if (!silent) {
      setError(r.message);
    }
    return r.ok;
  };

  useEffect(() => {
    if (!post.protected || state) return;
    const pw = storedPassword();
    if (!pw) { setTrying(false); return; }
    let live = true;
    void unlock(pw, true).finally(() => { if (live) setTrying(false); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post.id, post.protected]);

  if (!post.protected) return <>{children(null, null)}</>;
  if (state) return <>{children(state.u, state.pw)}</>;
  if (trying) return <p className="site-loading">…</p>;
  return (
    <>
      <PasswordForm postId={post.id} busy={busy} error={error}
        onSubmit={async (pw) => { setBusy(true); await unlock(pw, false); setBusy(false); }} />
      {whileLocked}
    </>
  );
}

/** The body as WordPress's the_content shows it. */
export function PostBody({ post, link, teaser, page, attachments, children, content }: {
  post: PostView; link: string; teaser?: boolean; page?: number;
  attachments: Map<number, AttachmentLite>; children?: AttachmentLite[]; content?: string;
}) {
  const site = useSite();
  const html = renderContent(content ?? post.content, {
    postId: post.id, postLink: link, title: post.title, siteUrls: site.siteUrls, attachments, children, teaser, page,
  });
  return <Html className="entry-content" html={html} />;
}
