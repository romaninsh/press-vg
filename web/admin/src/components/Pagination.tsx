// The list's "N items  « ‹ [1] of 3 › »" block.
import { useEffect, useState } from "react";

export function Pagination({ total, perPage, page, setPage, where }: {
  total: number | null; perPage: number; page: number; setPage: (p: number) => void; where: "top" | "bottom";
}) {
  const pages = Math.max(1, Math.ceil((total ?? 0) / perPage));
  const [typed, setTyped] = useState(String(page));
  useEffect(() => setTyped(String(page)), [page]);
  const items = total === null ? "…" : `${total} ${total === 1 ? "item" : "items"}`;
  if (pages <= 1) return <div className="tablenav-pages one-page"><span className="displaying-num">{items}</span></div>;
  const btn = (label: string, to: number, disabled: boolean, title: string) =>
    disabled
      ? <span className="tablenav-pages-navspan button disabled" aria-hidden>{label}</span>
      : <button type="button" className="button" title={title} aria-label={title} onClick={() => setPage(to)}>{label}</button>;
  return (
    <div className="tablenav-pages">
      <span className="displaying-num">{items}</span>
      <span className="pagination-links">
        {btn("«", 1, page <= 1, "First page")}{" "}
        {btn("‹", page - 1, page <= 1, "Previous page")}{" "}
        <span className="paging-input">
          {where === "top" ? (
            <input className="current-page" size={1} aria-label="Current Page" value={typed}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  setPage(Math.min(pages, Math.max(1, Number(typed) || 1)));
                }
              }} />
          ) : <span>{page}</span>}
          <span className="tablenav-paging-text"> of <span className="total-pages">{pages}</span></span>
        </span>{" "}
        {btn("›", page + 1, page >= pages, "Next page")}{" "}
        {btn("»", pages, page >= pages, "Last page")}
      </span>
    </div>
  );
}
