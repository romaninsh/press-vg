// The editor's lock dialogs (chunk 08, notes/post-lock.md) and the lists' lock line.
import { Avatar } from "./Users";

export function PostLockedDialog({ name, noun, backLabel, onBack, onPreview, onTakeOver }: {
  name: string; noun: "post" | "page"; backLabel: string; onBack: () => void; onPreview: () => void; onTakeOver: () => void;
}) {
  return (
    <div className="notification-dialog-wrap" role="dialog" aria-modal="true" aria-labelledby="post-lock-message">
      <div className="notification-dialog-background" />
      <div className="notification-dialog">
        <div className="post-locked-message">
          <div className="post-locked-avatar"><Avatar name={name} size={64} /></div>
          <p className="currently-editing" id="post-lock-message">
            {name} is currently editing this {noun}. Do you want to take over?
          </p>
          <p>
            <button type="button" className="button" onClick={onBack}>Go back</button>{" "}
            <span className="screen-reader-text">{backLabel}</span>
            <button type="button" className="button" onClick={onPreview}>Preview</button>{" "}
            <button type="button" className="button button-primary wp-tab-last" onClick={onTakeOver}>Take over</button>
          </p>
        </div>
      </div>
    </div>
  );
}

export function TakenOverDialog({ name, saving, backLabel, onBack }: {
  name: string; saving: boolean; backLabel: string; onBack: () => void;
}) {
  return (
    <div className="notification-dialog-wrap" role="dialog" aria-modal="true" aria-labelledby="post-taken-message">
      <div className="notification-dialog-background" />
      <div className="notification-dialog">
        <div className="post-locked-message">
          <div className="post-locked-avatar"><Avatar name={name} size={64} /></div>
          <p className="currently-editing" id="post-taken-message">{name} has taken over and is currently editing.</p>
          <p className="locked-saving">{saving ? "Saving revision…" : "Your latest changes were saved as a revision."}</p>
          <p><button type="button" className="button button-primary" onClick={onBack}>{backLabel}</button></p>
        </div>
      </div>
    </div>
  );
}

/** "<avatar> Maria Lopez is currently editing" under a list row's title. */
export function LockedInfo({ name }: { name: string }) {
  return (
    <div className="locked-info">
      <span className="locked-avatar"><Avatar name={name} size={18} /></span>{" "}
      <span className="locked-text">{name} is currently editing</span>
    </div>
  );
}
