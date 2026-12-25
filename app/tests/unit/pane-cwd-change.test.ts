import { describe, it, expect, vi, afterEach } from "vitest";

// The unit tests have no DOM, so App, GridView and TerminalPane run in turn as plain functions on a small
// stand-in for React's state. Effects run for App only: the others need a real terminal.
const hooks = vi.hoisted(() => ({ slots: [] as any[], next: 0, runEffects: false }));
vi.mock("react", async (importOriginal) => {
  const slot = (initial: any) => {
    const n = hooks.next++;
    if (!(n in hooks.slots)) hooks.slots[n] = typeof initial === "function" ? initial() : initial;
    return n;
  };
  return {
    ...(await importOriginal<typeof import("react")>()),
    useState: (initial: unknown) => {
      const n = slot(initial);
      const set = (value: any) => {
        hooks.slots[n] = typeof value === "function" ? value(hooks.slots[n]) : value;
      };
      return [hooks.slots[n], set];
    },
    useRef: (initial: unknown) => hooks.slots[slot({ current: initial })],
    useEffect: (run: () => void) => {
      const n = hooks.next++;
      if (!hooks.runEffects || n in hooks.slots) return;
      hooks.slots[n] = true;
      run();
    },
    useCallback: (fn: unknown) => fn,
    useMemo: (make: () => unknown) => make(),
  };
});

vi.mock("../../src/renderer/src/components/ErrorBoundary", () => ({ ErrorBoundary: () => null }));
vi.mock("../../src/renderer/src/components/ControlBar", () => ({ ControlBar: () => null }));
vi.mock("../../src/renderer/src/components/StatusBar", () => ({ StatusBar: () => null }));
vi.mock("../../src/renderer/src/components/TabBar", () => ({ TabBar: () => null }));
vi.mock("../../src/renderer/src/components/WelcomeScreen", () => ({ WelcomeScreen: () => null }));
vi.mock("../../src/renderer/src/components/CommandPalette", () => ({ CommandPalette: () => null }));
vi.mock("../../src/renderer/src/components/Sidebar", () => ({ Sidebar: () => null }));
vi.mock("../../src/renderer/src/components/Settings", () => ({
  Settings: () => null,
  loadSettings: async () => ({}),
}));
vi.mock("../../src/renderer/src/components/AgentGraph", () => ({ AgentGraph: () => null }));
vi.mock("../../src/renderer/src/components/AgentTimeline", () => ({ AgentTimeline: () => null }));
vi.mock("../../src/renderer/src/components/GraphExport", () => ({ GraphExport: () => null }));
vi.mock("../../src/renderer/src/components/DashboardView", () => ({ DashboardView: () => null }));
vi.mock("../../src/renderer/src/components/CouncilPanel", () => ({ CouncilPanel: () => null }));
vi.mock("../../src/renderer/src/components/Onboarding", () => ({ Onboarding: () => null }));
vi.mock("../../src/renderer/src/components/PaneSettings", () => ({ PaneSettings: () => null }));
vi.mock("../../src/renderer/src/components/TerminalSearch", () => ({ TerminalSearch: () => null }));
vi.mock("@xterm/xterm", () => ({ Terminal: class {} }));
vi.mock("@xterm/addon-fit", () => ({ FitAddon: class {} }));
vi.mock("@xterm/addon-search", () => ({ SearchAddon: class {} }));
vi.mock("@xterm/addon-serialize", () => ({ SerializeAddon: class {} }));
vi.mock("@xterm/addon-web-links", () => ({ WebLinksAddon: class {} }));
vi.mock("@xterm/addon-webgl", () => ({ WebglAddon: class {} }));
vi.mock("@xterm/addon-unicode11", () => ({ Unicode11Addon: class {} }));
vi.mock("@xterm/addon-image", () => ({ ImageAddon: class {} }));

import { App } from "../../src/renderer/src/App";
import { CommandPalette } from "../../src/renderer/src/components/CommandPalette";
import { GridView } from "../../src/renderer/src/components/GridView";
import { PaneSettings } from "../../src/renderer/src/components/PaneSettings";
import { TerminalPane } from "../../src/renderer/src/components/TerminalPane";

function find(node: any, match: (el: any) => boolean): any {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = find(child, match);
      if (found) return found;
    }
    return undefined;
  }
  if (!node || typeof node !== "object") return undefined;
  return match(node) ? node : find(node.props?.children, match);
}

const ofType = (type: unknown) => (el: any) => el.type === type;

function renderApp(): any {
  hooks.next = 0;
  hooks.runEffects = true;
  const tree = App();
  hooks.runEffects = false;
  return tree;
}

/** The only pane, drawn through App and GridView */
function renderPane(): any {
  const gridView = find(renderApp(), ofType(GridView));
  const pane = find(GridView(gridView.props), ofType(TerminalPane));
  return TerminalPane(pane.props);
}

describe("changing a pane's working directory in its settings", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows the new folder and starts a split of that pane in it", async () => {
    const pane = {
      id: "a",
      label: "Agent 1",
      status: "idle",
      agent: "claude",
      cwd: "/tmp",
      row: 0,
      col: 0,
      rowSpan: 1,
      colSpan: 1,
    };
    const add = vi.fn(async (_agent: string, cwd: string) => ({ ...pane, id: "b", cwd }));
    const setCwd = vi.fn(async () => true);
    vi.stubGlobal("window", {
      addEventListener: () => {},
      removeEventListener: () => {},
      api: {
        onboarding: { getState: async () => ({ complete: true }) },
        session: { restore: async () => ({ rows: 1, cols: 1, panes: [pane] }) },
        pane: { add, setCwd },
      },
    });
    const welcome = renderApp();
    await new Promise((resolve) => setTimeout(resolve, 0)); // onboarding state
    await find(welcome, ofType(CommandPalette))
      .props.commands.find((c: { id: string }) => c.id === "restore")
      .action();

    const gear = find(renderPane(), (el) => String(el.props?.title ?? "").startsWith("Status:"));
    gear.props.onClick({ stopPropagation: () => {} });
    find(renderPane(), ofType(PaneSettings)).props.onChangeCwd("/work/new");

    expect(setCwd).toHaveBeenCalledWith("a", "/work/new");
    expect(find(renderPane(), ofType(PaneSettings)).props.cwd).toBe("/work/new");
    await find(renderApp(), ofType(GridView)).props.onPaneSplit("a", "vertical");
    expect(add).toHaveBeenCalledWith("claude", "/work/new");
  });
});
