import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";
import { createVantage } from "@vantage-ui/client";
import { VantageProvider, useConnection } from "@vantage-ui/client/react";
import "@fontsource/manrope/300.css";
import "@fontsource/manrope/400.css";
import "@fontsource/manrope/600.css";
import "@fontsource/manrope/700.css";
import "@fontsource/fira-code/400.css";
// Fonts of Twenty Twenty-Five's style variations (chunk 11); files load only when a style uses them.
import "@fontsource/literata/400.css";
import "@fontsource/literata/600.css";
import "@fontsource/beiruti/400.css";
import "@fontsource/beiruti/600.css";
import "@fontsource/vollkorn/400.css";
import "@fontsource/vollkorn/600.css";
import "@fontsource/platypi/400.css";
import "@fontsource/platypi/600.css";
import "@fontsource/ysabeau-office/400.css";
import "@fontsource/ysabeau-office/600.css";
import "@fontsource/roboto-slab/400.css";
import "@fontsource/roboto-slab/600.css";
import "@fontsource/fira-sans/400.css";
import "@fontsource/fira-sans/600.css";
import { schema, type Schema } from "./vantage.gen";
import { LiveSiteProvider } from "./site";
import { Layout } from "./screens/Layout";
import { SiteRoutes } from "./screens/Router";
import { Gallery } from "./screens/Gallery";
import "./styles/tokens.css";
import "./styles/site.css";

const db = createVantage<Schema>({ schema });

function Gate({ children }: { children?: React.ReactNode }) {
  const { status, error } = useConnection();
  if (status === "protocol_mismatch") return <p role="alert" className="site-loading">This page is out of date. Reload it. ({error})</p>;
  if (status === "refused") return <p role="alert" className="site-loading">The site can't be reached right now. ({error})</p>;
  return <>{children ?? <p className="site-loading">Loading…</p>}</>;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/gallery" element={<Gallery />} />
        <Route path="*" element={
          <VantageProvider db={db} fallback={<Gate />}>
            <Gate>
              <LiveSiteProvider>
                <Layout><SiteRoutes /></Layout>
              </LiveSiteProvider>
            </Gate>
          </VantageProvider>
        } />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
