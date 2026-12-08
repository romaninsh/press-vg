import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { createVantage } from "@vantage-ui/client";
import { VantageProvider } from "@vantage-ui/client/react";
import { schema, type Schema } from "./vantage.gen";
import { ConnectionGate } from "./ConnectionGate";
import { App } from "./App";
import { token } from "./auth";
import "./styles.css";
import "./media.css";
import "./revisions-dashboard.css";
import "./appearance.css";

const db = createVantage<Schema>({ schema, token });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <VantageProvider db={db} fallback={<ConnectionGate />}>
      <ConnectionGate>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </ConnectionGate>
    </VantageProvider>
  </StrictMode>,
);
