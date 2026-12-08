// A meta box: title bar with a collapse toggle, then its content.
import { useState, type ReactNode } from "react";

export function Postbox({ id, title, children, className }: { id: string; title: string; children: ReactNode; className?: string }) {
  const [closed, setClosed] = useState(false);
  return (
    <div id={id} className={`postbox ${closed ? "closed" : ""} ${className ?? ""}`}>
      <div className="postbox-header">
        <h2 className="hndle">{title}</h2>
        <button type="button" className="handlediv" aria-expanded={!closed} onClick={() => setClosed(!closed)}>
          <span className="screen-reader-text">Toggle panel: {title}</span>
          <span aria-hidden>{closed ? "▼" : "▲"}</span>
        </button>
      </div>
      {!closed && <div className="inside">{children}</div>}
    </div>
  );
}
