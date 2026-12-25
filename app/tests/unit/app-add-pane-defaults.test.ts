import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// The unit tests have no DOM, so App runs as a plain function on a small stand-in for React's state.
const hooks = vi.hoisted(() => ({ slots: [] as any[], next: 0 }));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => {
    const n = hooks.next++;
    if (!(n in hooks.slots)) hooks.slots[n] = initial;
    const set = (value: any) => {
      hooks.slots[n] = typeof value === "function" ? value(hooks.slots[n]) : value;
    };
    return [hooks.slots[n], set];
  },
  useEffect: (run: () => void) => {
    const n = hooks.next++;
    if (n in hooks.slots) return;
    hooks.slots[n] = true;
    run();
  },
  useCallback: (fn: unknown) => fn,
  useMemo: (make: () => unknown) => make(),
}));

vi.mock("../../src/renderer/src/components/ErrorBoundary", () => ({ ErrorBoundary: () => null }));
vi.mock("../../src/renderer/src/components/GridView", () => ({ GridView: () => null }));
vi.mock("../../src/renderer/src/components/ControlBar", () => ({ ControlBar: () => null }));
vi.mock("../../src/renderer/src/components/StatusBar", () => ({ StatusBar: () => null }));
vi.mock("../../src/renderer/src/components/TabBar", () => ({ TabBar: () => null }));
vi.mock("../../src/renderer/src/components/WelcomeScreen", () => ({ WelcomeScreen: () => null }));
vi.mock("../../src/renderer/src/components/CommandPalette", () => ({ CommandPalette: () => null }));
vi.mock("../../src/renderer/src/components/Sidebar", () => ({ Sidebar: () => null }));
vi.mock("../../src/renderer/src/components/Settings", () => ({
  Settings: () => null,
  loadSettings: async () => ({ defaultAgent: "codex", defaultModel: "", defaultEffort: "high" }),
}));
vi.mock("../../src/renderer/src/components/AgentGraph", () => ({ AgentGraph: () => null }));
vi.mock("../../src/renderer/src/components/AgentTimeline", () => ({ AgentTimeline: () => null }));
vi.mock("../../src/renderer/src/components/GraphExport", () => ({ GraphExport: () => null }));
vi.mock("../../src/renderer/src/components/DashboardView", () => ({ DashboardView: () => null }));
vi.mock("../../src/renderer/src/components/CouncilPanel", () => ({ CouncilPanel: () => null }));
vi.mock("../../src/renderer/src/components/Onboarding", () => ({ Onboarding: () => null }));

import { App } from "../../src/renderer/src/App";
import { ControlBar } from "../../src/renderer/src/components/ControlBar";
import { WelcomeScreen } from "../../src/renderer/src/components/WelcomeScreen";

function find(node: any, type: unknown): any {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = find(child, type);
      if (found) return found;
    }
    return undefined;
  }
  if (!node || typeof node !== "object") return undefined;
  return node.type === type ? node : find(node.props?.children, type);
}

function render(): any {
  hooks.next = 0;
  return App();
}

describe("add pane", () => {
  const pane = {
    id: "p1",
    label: "Agent 1",
    status: "idle",
    agent: "codex",
    cwd: "/tmp",
    row: 0,
    col: 0,
    rowSpan: 1,
    colSpan: 1,
  };
  const add = vi.fn(async () => ({ ...pane, id: "p2" }));

  beforeEach(() => {
    hooks.slots = [];
    add.mockClear();
    vi.stubGlobal("window", {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      api: {
        onboarding: { getState: async () => ({ complete: true }) },
        app: { getInfo: async () => ({ homeDir: "/home/me" }) },
        preset: { load: async () => ({ rows: 1, cols: 1, panes: [pane] }) },
        pane: { add },
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("starts the default tool and effort from the settings", async () => {
    const welcome = render();
    await new Promise((resolve) => setTimeout(resolve, 0)); // onboarding state
    await find(welcome, WelcomeScreen).props.onLoadPreset("any");

    await find(render(), ControlBar).props.onAddPane();
    expect(add).toHaveBeenCalledWith("codex", "/home/me", undefined, "high");
    expect(find(render(), ControlBar).props.grid.panes).toHaveLength(2);
  });
});
