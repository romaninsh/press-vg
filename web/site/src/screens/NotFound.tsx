import { useNavigate } from "react-router";
import { SearchForm } from "../components/basics";
import { linkTo } from "../lib/permalinks";
import { useSite } from "../site";
import { useDocTitle } from "./hooks";

/** The 404 screen, in our own words (questions A7). The SPA answers HTTP 200 (A8). */
export function NotFoundScreen() {
  const site = useSite();
  const navigate = useNavigate();
  useDocTitle("Page not found");
  return (
    <div className="not-found">
      <h1 className="list-title">Page not found</h1>
      <p>Nothing lives at this address. Try a search instead.</p>
      <SearchForm id="search-404" onSearch={(t) => navigate(linkTo({ kind: "search", term: t }, site.ctx))} />
    </div>
  );
}
