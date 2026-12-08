// The editor's edit lock (chunk 08, notes/post-lock.md): take it on open, renew it every 30 s,
// release it on leaving. Someone else holding it -> "blocked" (the take-over dialog); someone
// taking it from us while we edit -> "lost" (the taken-over dialog).
import { useCallback, useEffect, useRef, useState } from "react";
import { useDb } from "../db";
import { runAction } from "../lib/run";

export type LockState =
  | { kind: "pending" }
  | { kind: "mine" }
  | { kind: "blocked"; by: number; name: string }
  | { kind: "lost"; by: number; name: string };

interface TakeResult { locked_by: number; name: string }

export const LOCK_RENEW_MS = 30_000;

export function useEditLock(postId: number | null, enabled: boolean, onLost?: (name: string) => void) {
  const db = useDb();
  const [state, setState] = useState<LockState>({ kind: "pending" });
  const stateRef = useRef(state);
  stateRef.current = state;
  const onLostRef = useRef(onLost);
  onLostRef.current = onLost;

  const take = useCallback(async (takeOver: boolean) => {
    if (postId === null) return;
    const r = await runAction<TakeResult>(db, "post_lock_take", { post_id: postId, take_over: takeOver });
    if (!r.ok) return;
    if (r.value.locked_by > 0) {
      if (stateRef.current.kind === "mine") {
        setState({ kind: "lost", by: r.value.locked_by, name: r.value.name });
        onLostRef.current?.(r.value.name);
      } else if (stateRef.current.kind !== "lost") {
        setState({ kind: "blocked", by: r.value.locked_by, name: r.value.name });
      }
    } else {
      setState({ kind: "mine" });
    }
  }, [db, postId]);

  // Take on open; release on leaving the screen or the tab.
  useEffect(() => {
    if (!enabled || postId === null) return;
    void take(false);
    const release = () => {
      if (stateRef.current.kind === "mine") void runAction(db, "post_lock_release", { post_id: postId });
    };
    window.addEventListener("pagehide", release);
    return () => { window.removeEventListener("pagehide", release); release(); };
  }, [db, enabled, postId, take]);

  // Renew while it is ours.
  useEffect(() => {
    if (!enabled || state.kind !== "mine") return;
    const t = setInterval(() => void take(false), LOCK_RENEW_MS);
    return () => clearInterval(t);
  }, [enabled, state.kind, take]);

  return { state, takeOver: () => take(true) };
}
