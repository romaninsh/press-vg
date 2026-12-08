import { useVantage } from "@vantage-ui/client/react";
import type { Schema } from "./vantage.gen";

export const useDb = () => useVantage<Schema>();
export type Db = ReturnType<typeof useDb>;

export type Outcome<T> = { ok: true; value: T } | { ok: false; message: string };

/** Runs one of the site's two actions and waits for its end. */
export async function runAction<T>(db: Db, name: "site_comment_submit" | "site_post_unlock", args: object): Promise<Outcome<T>> {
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
