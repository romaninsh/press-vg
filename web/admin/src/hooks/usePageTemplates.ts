// The theme's page templates from the page_templates action (read once per session).
import { useEffect, useState } from "react";
import { useDb } from "../db";
import { runAction } from "../lib/run";
import { DEFAULT_TEMPLATES, type PageTemplate } from "../lib/wp";

let cached: PageTemplate[] | null = null;

export function usePageTemplates(enabled = true): PageTemplate[] {
  const db = useDb();
  const [list, setList] = useState<PageTemplate[]>(cached ?? DEFAULT_TEMPLATES);
  useEffect(() => {
    if (!enabled || cached) return;
    let live = true;
    void runAction<{ templates: PageTemplate[] }>(db, "page_templates").then((r) => {
      if (r.ok && Array.isArray(r.value.templates)) {
        cached = r.value.templates;
        if (live) setList(cached);
      }
    });
    return () => { live = false; };
  }, [db, enabled]);
  return list;
}
