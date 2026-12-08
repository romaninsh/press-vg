// Runs a project action and waits for its end: { ok, value } or { ok: false, message }.
import type { useDb } from "../db";

export type Db = ReturnType<typeof useDb>;
type Name = keyof Db["run"];

export type Outcome<T> = { ok: true; value: T } | { ok: false; message: string };

export async function runAction<T = Record<string, unknown>>(db: Db, name: Name, args: object = {}): Promise<Outcome<T>> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handle = (db.run as any)[name];
  try {
    const outcome = await handle.start(args).done;
    if (outcome.ok) return { ok: true, value: outcome.value as T };
    return { ok: false, message: outcome.error?.message ?? "Something went wrong." };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : String(e) };
  }
}

/** Query tables are re-read when the connection comes back; refresh after a write. */
export async function refresh(db: Db) {
  try { await db.reconnect(); } catch { /* the gate shows the state */ }
}
