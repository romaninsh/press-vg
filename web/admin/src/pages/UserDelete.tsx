// Delete Users (users.php?action=delete): the confirm list with "Delete all content" /
// "Attribute all content to"; one user_delete call per user, refusals collected.
// Spec: agents/chunks/05-users/notes/delete-users.md.
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { observer, useCollection } from "@vantage-ui/client/react";
import { useDb } from "../db";
import { can, type Me } from "../auth";
import { refresh, runAction } from "../lib/run";
import { Notice, type NoticeData } from "../components/Notice";
import { DeleteUsersView, type DeleteChoice, type UserItem } from "../components/Users";
import { CannotAccess } from "./CannotAccess";

export const UserDelete = observer(({ me }: { me: Me }) => {
  const db = useDb();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const ids = (params.get("ids") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const all = useCollection(db.users.where({}).sort("user_login", "asc")).items as unknown as UserItem[];
  const users = all.filter((u) => ids.includes(u.id));
  const others = all.filter((u) => !ids.includes(u.id));
  const [choices, setChoices] = useState<Record<string, DeleteChoice>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!can(me, "delete_users")) return <CannotAccess />;
  const meId = String(me.userId);

  async function confirm() {
    const todo = users.filter((u) => u.id !== meId);
    for (const u of todo) {
      if (u.has_content && !choices[u.id]?.content) { setError("Please select an option."); return; }
    }
    setBusy(true);
    let deleted = 0;
    const notices: NoticeData[] = [];
    for (const u of todo) {
      const c = choices[u.id];
      const args: Record<string, unknown> = { id: Number(u.id) };
      if (u.has_content && c) {
        args.content = c.content;
        if (c.content === "reassign") args.reassign_to = c.reassign_to ? Number(c.reassign_to) : 0;
      }
      const r = await runAction(db, "user_delete", args);
      if (r.ok) deleted += 1; else notices.push({ kind: "error", text: `${u.user_login}: ${r.message}` });
    }
    setBusy(false);
    await refresh(db);
    if (deleted > 0) notices.unshift({ kind: "success", text: deleted === 1 ? "User deleted." : `${deleted} users deleted.` });
    if (ids.includes(meId)) notices.push({ kind: "error", text: "You cannot delete the current user." });
    navigate("/users", { state: { notices } });
  }

  return (
    <div className="wrap">
      <h1>Delete Users</h1>
      {error && <Notice kind="error"><strong>Error:</strong> {error}</Notice>}
      {users.length === 0 ? <p>Loading…</p> : (
        <DeleteUsersView users={users} others={others} meId={meId} choices={choices}
          onChoice={(id, c) => setChoices({ ...choices, [id]: c })} onConfirm={() => void confirm()} busy={busy} />
      )}
    </div>
  );
});
