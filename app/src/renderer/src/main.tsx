import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { App } from "./App";
import "../styles/index.css";

const root = document.getElementById("root");
if (!root) throw new Error("Root element not found");

function renderApp(container: HTMLElement): void {
  createRoot(container).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  );
}

if (window.api) {
  renderApp(root);
} else {
  // Inject mock API when running outside Electron (browser dev). Render only after it is in place:
  // the app reads window.api in effects that run once, on mount.
  import("./lib/mock-api").then(({ mockApi }) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).api = mockApi;
    console.log("[AgentGrid] Mock API injected — running in browser mode");
    renderApp(root);
  });
}
