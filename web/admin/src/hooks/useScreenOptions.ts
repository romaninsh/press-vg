// Screen Options of the signed-in person for one screen, through screen_options_get / _save.
import { useCallback, useEffect, useState } from "react";
import { useDb } from "../db";
import { runAction } from "../lib/run";
import type { ScreenOptionsValue } from "../components/ScreenOptions";

export type ScreenKey = "edit-post" | "edit-page" | "edit-comments" | "edit-category" | "edit-post_tag" | "post" | "page" | "users" | "upload";

interface Raw { per_page: number; hidden: string; mode: string; layout: number }

const DEFAULTS: Record<ScreenKey, ScreenOptionsValue> = {
  "edit-post": { perPage: 20, hidden: [], mode: "list", layout: 0 },
  "edit-page": { perPage: 20, hidden: [], mode: "", layout: 0 },
  "edit-comments": { perPage: 20, hidden: [], mode: "", layout: 0 },
  users: { perPage: 20, hidden: [], mode: "", layout: 0 },
  upload: { perPage: 20, hidden: [], mode: "grid", layout: 0 },
  page: { perPage: 0, hidden: ["slugdiv", "commentstatusdiv", "commentsdiv", "authordiv", "revisionsdiv"], mode: "", layout: 2 },
  "edit-category": { perPage: 20, hidden: [], mode: "", layout: 0 },
  "edit-post_tag": { perPage: 20, hidden: [], mode: "", layout: 0 },
  post: { perPage: 0, hidden: ["slugdiv", "postexcerpt", "commentstatusdiv", "commentsdiv", "authordiv", "revisionsdiv"], mode: "", layout: 2 },
};

export function useScreenOptions(screen: ScreenKey) {
  const db = useDb();
  const [value, setValue] = useState<ScreenOptionsValue>(DEFAULTS[screen]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void runAction<Raw>(db, "screen_options_get", { screen }).then((r) => {
      if (!live) return;
      if (r.ok) {
        setValue({
          perPage: r.value.per_page,
          hidden: r.value.hidden ? r.value.hidden.split(",").filter(Boolean) : [],
          mode: r.value.mode,
          layout: r.value.layout,
        });
      }
      setLoaded(true);
    });
    return () => { live = false; };
  }, [db, screen]);

  const save = useCallback(async (changes: { perPage?: number; hidden?: string[]; mode?: string; layout?: number }) => {
    setError(null);
    const args: Record<string, unknown> = { screen };
    if (changes.perPage !== undefined) args.per_page = changes.perPage;
    if (changes.hidden !== undefined) args.hidden = changes.hidden.join(",");
    if (changes.mode !== undefined) args.mode = changes.mode;
    if (changes.layout !== undefined) args.layout = changes.layout;
    const before = value;
    setValue((v) => ({
      perPage: changes.perPage ?? v.perPage,
      hidden: changes.hidden ?? v.hidden,
      mode: changes.mode ?? v.mode,
      layout: changes.layout ?? v.layout,
    }));
    const r = await runAction(db, "screen_options_save", args);
    if (!r.ok) { setError(r.message); setValue(before); }
  }, [db, screen, value]);

  return { value, loaded, error, save };
}
