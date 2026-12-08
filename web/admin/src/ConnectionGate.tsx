import { useEffect, type ReactNode } from "react";
import { useConnection } from "@vantage-ui/client/react";
import { loadMe, saveMe } from "./auth";

export function ConnectionGate({ children }: { children?: ReactNode }) {
  const { status, error } = useConnection();
  const stale = status === "refused" && loadMe() !== null;

  // A stored token the server no longer knows (signed out, expired, server restarted):
  // forget it and continue anonymously, which shows the sign-in screen.
  useEffect(() => {
    if (stale) {
      saveMe(null);
      window.location.reload();
    }
  }, [stale]);

  if (stale) return <p className="press-loading">Signing out…</p>;
  if (status === "refused") return <p role="alert" className="press-loading">Connection refused: {error}</p>;
  if (status === "protocol_mismatch") return <p role="alert" className="press-loading">This page is out of date. Reload it. ({error})</p>;
  return children ?? <p className="press-loading">Connecting…</p>;
}
