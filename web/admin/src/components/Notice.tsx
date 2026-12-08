import type { ReactNode } from "react";

export interface NoticeData { kind: "success" | "error" | "info" | "warning"; text: ReactNode }

export function Notice({ kind, children, onDismiss }: { kind: NoticeData["kind"]; children: ReactNode; onDismiss?: () => void }) {
  return (
    <div className={`notice notice-${kind} ${onDismiss ? "is-dismissible" : ""}`} role={kind === "error" ? "alert" : "status"}>
      <p>{children}</p>
      {onDismiss && (
        <button type="button" className="notice-dismiss" aria-label="Dismiss this notice." onClick={onDismiss}>×</button>
      )}
    </div>
  );
}
