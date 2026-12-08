// Per-environment settings of the admin app, read once from /config/settings.json
// (mounted at deploy time). siteUrl: the public site (chunk 07); empty until it exists, and the
// View links are then shown greyed out. Never the original WordPress.
import { useEffect, useState } from "react";

export interface AppSettings { siteUrl: string }

let cached: Promise<AppSettings> | null = null;

function load(): Promise<AppSettings> {
  cached ??= fetch("/config/settings.json")
    .then((r) => (r.ok ? r.json() : {}))
    .then((j: Partial<AppSettings>) => ({ siteUrl: (j.siteUrl ?? "").replace(/\/$/, "") }))
    .catch(() => ({ siteUrl: "" }));
  return cached;
}

export function useSettings(): AppSettings {
  const [s, setS] = useState<AppSettings>({ siteUrl: "" });
  useEffect(() => { void load().then(setS); }, []);
  return s;
}
