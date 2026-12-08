// The editor's Tags box: type names, "Add", the chosen tags with a remove button, and
// "Choose from the most used tags" (a cloud, larger the more posts).
import { useState } from "react";

export interface CloudTag { name: string; posts: number }

export function TagsBox({ tags, onChange, mostUsed }: { tags: string[]; onChange: (tags: string[]) => void; mostUsed: CloudTag[] }) {
  const [typed, setTyped] = useState("");
  const [cloud, setCloud] = useState(false);

  const add = (names: string) => {
    const next = [...tags];
    for (const n of names.split(",").map((s) => s.trim()).filter(Boolean)) {
      if (!next.some((t) => t.toLowerCase() === n.toLowerCase())) next.push(n);
    }
    onChange(next);
    setTyped("");
  };

  const counts = mostUsed.map((t) => t.posts);
  const min = Math.min(...counts, 0), max = Math.max(...counts, 1);
  const size = (n: number) => (max === min ? 14 : 8 + ((n - min) / (max - min)) * 14);

  return (
    <div className="tagsdiv">
      <div className="ajaxtag">
        <label className="screen-reader-text" htmlFor="new-tag-post_tag">Add New Tag</label>
        <input id="new-tag-post_tag" type="text" className="newtag" value={typed} autoComplete="off"
          onChange={(e) => setTyped(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(typed); } }} />{" "}
        <button type="button" className="button tagadd" onClick={() => add(typed)}>Add</button>
      </div>
      <p className="howto">Separate tags with commas</p>
      <ul className="tagchecklist" role="list">
        {tags.map((t) => (
          <li key={t}>
            <button type="button" className="ntdelbutton" onClick={() => onChange(tags.filter((x) => x !== t))}>
              <span aria-hidden>ⓧ</span><span className="screen-reader-text">Remove term: {t}</span>
            </button>{" "}{t}
          </li>
        ))}
      </ul>
      <p className="hide-if-no-js">
        <button type="button" className="linkbutton tagcloud-link" aria-expanded={cloud} onClick={() => setCloud(!cloud)}>
          Choose from the most used tags
        </button>
      </p>
      {cloud && (
        <p className="the-tagcloud">
          {mostUsed.length === 0 ? "No tags found!" : [...mostUsed].sort((a, b) => a.name.localeCompare(b.name)).map((t) => (
            <button key={t.name} type="button" className="linkbutton tag-cloud-link" style={{ fontSize: `${size(t.posts)}pt` }}
              onClick={() => add(t.name)} aria-label={`${t.name} (${t.posts} items)`}>{t.name}</button>
          ))}
        </p>
      )}
    </div>
  );
}
