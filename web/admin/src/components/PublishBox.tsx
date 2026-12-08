// The editor's Publish box: Save Draft / Save as Pending, Preview, Status, Visibility, the
// date line with its fields, Move to Trash and the main button (Publish, Schedule, Update).
import { useState, type ReactNode } from "react";
import { DateFields } from "./DateFields";
import { boxDate, dateParts, partsToText, validParts, type DateParts } from "../lib/wp";

export type Visibility = "public" | "password" | "private";

export interface PublishState {
  status: string;          // the Status select: draft, pending, publish, future
  visibility: Visibility;
  password: string;
  sticky: boolean;
  /** A date the person chose (local), or null = unchanged / immediately. */
  date: string | null;
}

export interface PublishBoxProps {
  storedStatus: string;     // as saved: auto-draft, draft, pending, publish, future, private
  storedDate: string;       // post_date
  floating: boolean;        // post_date_gmt is the zero date (never dated)
  value: PublishState;
  onChange: (v: PublishState) => void;
  busy?: boolean;
  /** "now" as the site's local wall time, to tell Schedule from Publish. */
  nowLocal: string;
  onSave: (intent: "draft" | "pending" | "publish" | "update") => void;
  onPreview: () => void;
  onTrash?: () => void;
  /** Pages have no sticky flag (chunk 02). Default true. */
  canStick?: boolean;
  /** More sections under the date line (chunk 08: "Revisions: N Browse"). */
  extra?: ReactNode;
}

const STATUS_LABEL: Record<string, string> = {
  "auto-draft": "Draft", draft: "Draft", pending: "Pending Review", publish: "Published",
  future: "Scheduled", private: "Privately Published",
};

export function PublishBox(p: PublishBoxProps) {
  const { value: v, storedStatus } = p;
  const [editStatus, setEditStatus] = useState(false);
  const [editVis, setEditVis] = useState(false);
  const [editDate, setEditDate] = useState(false);
  const [statusDraft, setStatusDraft] = useState(v.status);
  const [visDraft, setVisDraft] = useState({ visibility: v.visibility, password: v.password, sticky: v.sticky });
  const [dateDraft, setDateDraft] = useState<DateParts>(dateParts(v.date ?? p.storedDate) ?? dateParts(p.nowLocal)!);
  const [dateError, setDateError] = useState(false);

  const published = ["publish", "future", "private"].includes(storedStatus);
  const shownDate = v.date ?? (p.floating && !published ? null : p.storedDate);
  const future = shownDate !== null && shownDate > p.nowLocal;
  const set = (patch: Partial<PublishState>) => p.onChange({ ...v, ...patch });

  const statusLabel = v.visibility === "private" ? STATUS_LABEL.private : STATUS_LABEL[v.status] ?? v.status;
  const visLabel = v.visibility === "private" ? "Private" : v.visibility === "password" ? "Password protected"
    : v.sticky ? "Public, Sticky" : "Public";

  let dateLine: ReactNode;
  if (storedStatus === "future" && v.date === null) dateLine = <>Scheduled for: <b>{boxDate(p.storedDate)}</b></>;
  else if (published && v.date === null) dateLine = <>Published on: <b>{boxDate(p.storedDate)}</b></>;
  else if (shownDate === null) dateLine = <>Publish <b>immediately</b></>;
  else if (future) dateLine = <>Schedule for: <b>{boxDate(shownDate)}</b></>;
  else dateLine = <>Publish on: <b>{boxDate(shownDate)}</b></>;

  const main = published ? "Update" : future ? "Schedule" : "Publish";
  const showSaveDraft = !published && (v.status === "draft" || v.status === "auto-draft");
  const showSavePending = !published && v.status === "pending";

  const statusOptions: [string, string][] = [];
  if (storedStatus === "publish" || storedStatus === "private") statusOptions.push(["publish", "Published"]);
  if (storedStatus === "future") statusOptions.push(["future", "Scheduled"]);
  statusOptions.push(["pending", "Pending Review"], ["draft", "Draft"]);

  return (
    <div className="submitbox" id="submitpost">
      <div id="minor-publishing">
        <div id="minor-publishing-actions">
          <div id="save-action">
            {showSaveDraft && <button type="button" className="button" disabled={p.busy} onClick={() => p.onSave("draft")}>Save Draft</button>}
            {showSavePending && <button type="button" className="button" disabled={p.busy} onClick={() => p.onSave("pending")}>Save as Pending</button>}
          </div>
          <div id="preview-action">
            <button type="button" className="button preview" onClick={p.onPreview}>{published ? "Preview Changes" : "Preview"}</button>
          </div>
          <div className="clear" />
        </div>

        <div id="misc-publishing-actions">
          <div className="misc-pub-section misc-pub-post-status">
            <span className="misc-icon" aria-hidden>📌</span> Status: <b id="post-status-display">{statusLabel}</b>{" "}
            {v.visibility !== "private" && !editStatus && (
              <button type="button" className="linkbutton edit-post-status" onClick={() => { setStatusDraft(v.status); setEditStatus(true); }}>
                Edit <span className="screen-reader-text">status</span>
              </button>
            )}
            {editStatus && (
              <div id="post-status-select">
                <label className="screen-reader-text" htmlFor="post_status">Set status</label>
                <select id="post_status" value={statusDraft} onChange={(e) => setStatusDraft(e.target.value)}>
                  {statusOptions.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>{" "}
                <button type="button" className="button" onClick={() => { set({ status: statusDraft }); setEditStatus(false); }}>OK</button>{" "}
                <button type="button" className="linkbutton cancel-post-status" onClick={() => setEditStatus(false)}>Cancel</button>
              </div>
            )}
          </div>

          <div className="misc-pub-section misc-pub-visibility">
            <span className="misc-icon" aria-hidden>👁</span> Visibility: <b id="post-visibility-display">{visLabel}</b>{" "}
            {!editVis && (
              <button type="button" className="linkbutton edit-visibility" onClick={() => { setVisDraft({ visibility: v.visibility, password: v.password, sticky: v.sticky }); setEditVis(true); }}>
                Edit <span className="screen-reader-text">visibility</span>
              </button>
            )}
            {editVis && (
              <fieldset id="post-visibility-select">
                <legend className="screen-reader-text">Post visibility</legend>
                <label><input type="radio" name="visibility" checked={visDraft.visibility === "public"} onChange={() => setVisDraft({ ...visDraft, visibility: "public" })} /> Public</label><br />
                {visDraft.visibility === "public" && p.canStick !== false && (
                  <span id="sticky-span">
                    <label><input type="checkbox" checked={visDraft.sticky} onChange={(e) => setVisDraft({ ...visDraft, sticky: e.target.checked })} /> Stick this post to the front page</label><br />
                  </span>
                )}
                <label><input type="radio" name="visibility" checked={visDraft.visibility === "password"} onChange={() => setVisDraft({ ...visDraft, visibility: "password" })} /> Password protected</label><br />
                {visDraft.visibility === "password" && (
                  <span id="password-span">
                    <label htmlFor="post_password">Password:</label>{" "}
                    <input type="text" id="post_password" value={visDraft.password} maxLength={255} onChange={(e) => setVisDraft({ ...visDraft, password: e.target.value })} /><br />
                  </span>
                )}
                <label><input type="radio" name="visibility" checked={visDraft.visibility === "private"} onChange={() => setVisDraft({ ...visDraft, visibility: "private" })} /> Private</label><br />
                <p>
                  <button type="button" className="button" onClick={() => {
                    const vis = visDraft.visibility;
                    set({
                      visibility: vis,
                      password: vis === "password" ? visDraft.password : "",
                      sticky: vis === "public" ? visDraft.sticky : false,
                    });
                    setEditVis(false);
                  }}>OK</button>{" "}
                  <button type="button" className="linkbutton cancel-post-visibility" onClick={() => setEditVis(false)}>Cancel</button>
                </p>
              </fieldset>
            )}
          </div>

          <div className="misc-pub-section curtime misc-pub-curtime">
            <span id="timestamp"><span className="misc-icon" aria-hidden>📅</span> {dateLine}</span>{" "}
            {!editDate && (
              <button type="button" className="linkbutton edit-timestamp" onClick={() => { setDateDraft(dateParts(shownDate ?? p.nowLocal) ?? dateParts(p.nowLocal)!); setDateError(false); setEditDate(true); }}>
                Edit <span className="screen-reader-text">date and time</span>
              </button>
            )}
            {editDate && (
              <fieldset id="timestampdiv">
                <legend className="screen-reader-text">Date and time</legend>
                <DateFields value={dateDraft} onChange={setDateDraft} />
                {dateError && <p className="form-invalid-text" role="alert">Invalid date.</p>}
                <p>
                  <button type="button" className="button" onClick={() => {
                    if (!validParts(dateDraft)) { setDateError(true); return; }
                    set({ date: partsToText({ ...dateDraft, second: "00" }) });
                    setEditDate(false);
                  }}>OK</button>{" "}
                  <button type="button" className="linkbutton cancel-timestamp" onClick={() => setEditDate(false)}>Cancel</button>
                </p>
              </fieldset>
            )}
          </div>
          {p.extra}
        </div>
        <div className="clear" />
      </div>

      <div id="major-publishing-actions">
        <div id="delete-action">
          {p.onTrash && <button type="button" className="linkbutton submitdelete deletion" onClick={p.onTrash}>Move to Trash</button>}
        </div>
        <div id="publishing-action">
          {p.busy && <span className="spinner is-active" aria-label="Saving" />}
          <button type="button" className="button button-primary button-large" id="publish" disabled={p.busy}
            onClick={() => p.onSave(published ? "update" : "publish")}>{main}</button>
        </div>
        <div className="clear" />
      </div>
    </div>
  );
}
