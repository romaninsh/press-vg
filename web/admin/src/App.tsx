import { useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router";
import { loadMe, type Me } from "./auth";
import { UserList } from "./pages/UserList";
import { UserEdit, UserNew } from "./pages/UserEdit";
import { UserDelete } from "./pages/UserDelete";
import {
  SettingsDiscussion, SettingsGeneral, SettingsMedia, SettingsPermalinks, SettingsPrivacy, SettingsReading, SettingsWriting,
} from "./pages/settings/SettingsScreens";
import { SignIn } from "./pages/SignIn";
import { Shell } from "./shell/Shell";
import { PostList } from "./pages/PostList";
import { PostEdit, PostNew } from "./pages/PostEdit";
import { PostPreview } from "./pages/PostPreview";
import { TermsScreen } from "./pages/TermsScreen";
import { TermEdit } from "./pages/TermEdit";
import { Dashboard } from "./pages/Dashboard";
import { Gallery } from "./pages/Gallery";
import { Placeholder } from "./pages/Placeholder";
import { CommentList } from "./pages/CommentList";
import { CommentEdit } from "./pages/CommentEdit";
import { MediaLibrary } from "./pages/MediaLibrary";
import { MediaNew } from "./pages/MediaNew";
import { MediaEdit } from "./pages/MediaEdit";
import { Revisions } from "./pages/Revisions";
import { Menus } from "./pages/Menus";
import { AppearanceIdentity, AppearanceStyles, AppearanceThemes } from "./pages/appearance/AppearanceScreens";

export function App() {
  const [me, setMe] = useState<Me | null>(loadMe);
  const { pathname } = useLocation();

  if (!me) return <SignIn onSignedIn={setMe} />;
  // The preview is a page of its own, without the admin shell.
  if (/^\/posts\/[^/]+\/preview$/.test(pathname)) {
    return <Routes><Route path="/posts/:id/preview" element={<PostPreview />} /></Routes>;
  }

  return (
    <Shell me={me} onSignedOut={() => setMe(null)}>
      <Routes>
        {/* WordPress lands on the Dashboard (chunk 10 built it out; 01's D15 ends here). */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/revisions/:id" element={<Revisions me={me} />} />
        <Route path="/dashboard" element={<Dashboard me={me} />} />
        <Route path="/posts" element={<PostList key="post" me={me} />} />
        <Route path="/posts/new" element={<PostNew key="post" />} />
        <Route path="/posts/:id/edit" element={<PostEdit key="post" me={me} />} />
        <Route path="/pages" element={<PostList key="page" me={me} postType="page" />} />
        <Route path="/pages/new" element={<PostNew key="page" postType="page" />} />
        <Route path="/pages/:id/edit" element={<PostEdit key="page" postType="page" me={me} />} />
        <Route path="/media" element={<MediaLibrary me={me} />} />
        <Route path="/media/new" element={<MediaNew />} />
        <Route path="/media/:id/edit" element={<MediaEdit />} />
        <Route path="/comments" element={<CommentList me={me} />} />
        <Route path="/comments/:id/edit" element={<CommentEdit />} />
        <Route path="/categories" element={<TermsScreen key="category" taxonomy="category" />} />
        <Route path="/categories/:id/edit" element={<TermEdit key="category" taxonomy="category" />} />
        <Route path="/tags" element={<TermsScreen key="post_tag" taxonomy="post_tag" />} />
        <Route path="/tags/:id/edit" element={<TermEdit key="post_tag" taxonomy="post_tag" />} />
        <Route path="/users" element={<UserList me={me} />} />
        <Route path="/users/new" element={<UserNew me={me} />} />
        <Route path="/users/delete" element={<UserDelete me={me} />} />
        <Route path="/users/:id" element={<UserEdit key="user" me={me} />} />
        <Route path="/profile" element={<UserEdit key="profile" me={me} self />} />
        <Route path="/settings" element={<Navigate to="/settings/general" replace />} />
        <Route path="/settings/general" element={<SettingsGeneral me={me} />} />
        <Route path="/settings/writing" element={<SettingsWriting me={me} />} />
        <Route path="/settings/reading" element={<SettingsReading me={me} />} />
        <Route path="/settings/discussion" element={<SettingsDiscussion me={me} />} />
        <Route path="/settings/media" element={<SettingsMedia me={me} />} />
        <Route path="/settings/permalinks" element={<SettingsPermalinks me={me} />} />
        <Route path="/settings/privacy" element={<SettingsPrivacy me={me} />} />
        <Route path="/appearance" element={<Navigate to="/appearance/themes" replace />} />
        <Route path="/appearance/themes" element={<AppearanceThemes me={me} />} />
        <Route path="/appearance/styles" element={<AppearanceStyles me={me} />} />
        <Route path="/appearance/identity" element={<AppearanceIdentity me={me} />} />
        <Route path="/menus" element={<Menus me={me} />} />
        <Route path="/menus/:id" element={<Menus me={me} />} />
        <Route path="/gallery" element={<Gallery />} />
        <Route path="*" element={<Placeholder title="Coming soon" />} />
      </Routes>
    </Shell>
  );
}
